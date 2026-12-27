import type { Company, World } from "./model";
import { rules, unit } from "../data/balance";
import { founders, liquidity as L, type Traits } from "../data/balance/npc";
import { policies } from "../data/content/business";
import { rank, type Grade } from "../data/content/core";
import { companySize, companySizes } from "./companySize";
import { contractIndex, monthlyCost } from "./finance";
import { plusDays, plusMonths, validDate, weekday } from "./calendar";
import { random } from "./random";

type CID = Company["id"];
type Contract = World["contracts"][keyof World["contracts"]];
type Assessment = ReturnType<typeof assess>;
type Goal = "維持現金緩衝" | "盤點培育資源" | "檢視製作條件" | "評估業務容量";
type Plan = {
  id: string;
  companyId: CID;
  type: "營運資源評估";
  created: string;
  goal: Goal;
  priority: number;
  start: string;
  end: string;
  required: { reserve: number };
  related: string[];
  prerequisites: string[];
  status: "待評估" | "暫停" | "已評估";
  milestones: { name: string; date: string | null }[];
  reviewed: string;
  reason: string;
};
type State = {
  funding: { date: string; amount: number };
  traits: Traits;
  tier: "full" | "standard" | "low";
  current: Assessment;
  trend: { stability: number; talentDepth: number; capacity: number };
  strategy: Goal;
  annualGoal: Goal;
  plan: Plan;
  last: {
    week: string;
    month: string;
    quarter: string;
    year: string;
    event?: string;
  };
  nextReview: string;
};
export type Management = Record<CID, State>;
const bound = (x: number) => Math.max(0, Math.min(100, Math.round(x)));
const slot = (id: CID) => Number(id.slice(8)) % 7;
const nextDate = (id: CID, date: string) =>
  plusDays(date, (slot(id) - weekday(date) + 7) % 7 || 7);

// The same contract list and rates drive settlement and this forward estimate.
function assess(w: World, c: Company, list: Contract[]) {
  const active = list.filter(
    (x) =>
      x.startOn <= w.gameDate &&
      (!x.endOn || x.endOn >= w.gameDate) &&
      !w.people[x.personId].archived &&
      !w.people[x.personId].retired,
  );
  const artists = new Set<string>(),
    acts = new Map<string, Grade>();
  let staff = 0,
    trainees = 0;
  for (const x of active) {
    if (x.kind === "staff") staff++;
    else if (x.kind === "trainee") trainees++;
    else {
      const group =
        x.groupId && x.kind !== "solo" ? w.groups[x.groupId] : undefined;
      if (group?.brand?.disbandedOn) continue;
      artists.add(x.personId);
      const grade =
        group?.brand?.grade ?? w.people[x.personId].profile?.soloGrade;
      if (grade) acts.set(group?.id ?? x.personId, grade);
    }
  }
  const monthly = monthlyCost(w, c, list);
  const a = w.finance?.accounts[c.id];
  const unpaid = (a?.obligations ?? a?.rows ?? []).reduce(
    (n, x) => n + (x.status === "未付款" ? x.amount : 0),
    0,
  );
  const facilities = c.operations?.facilities ?? [];
  const admin =
    c.operations?.departments?.reduce((n, x) => n + x.count, 0) ?? 0;
  const talent = { artists: artists.size, trainees };
  const resources = staff + admin + facilities.length;
  return {
    finance: {
      monthly,
      unpaid,
      runway:
        Math.max(0, (c.cashKRW ?? 0) - (c.debtKRW ?? 0) - unpaid) / monthly,
    },
    market: acts.size
      ? {
          ratedActs: acts.size,
          topActs: [...acts.values()].filter((g) => rank(g) >= rank("S"))
            .length,
        }
      : null,
    reputation: null,
    talent,
    production: {
      studios: facilities.filter((f) => f.kind === "錄音室").length,
      ability: c.profile?.strategy?.[0] ?? null,
    },
    organization: { staff, admin, facilities: facilities.length },
    commercial: c.profile?.strategy?.[3] ?? null,
    trust: null,
    // Resource depth, independent of short-term liquidity.
    capacity: resources + artists.size + trainees,
  };
}
function initialResources(w: World, c: Company, a: Assessment) {
  const i = Number(c.id.slice(8)) - 1;
  const { int } = random(
    Math.imul(w.worldSeed ^ Math.imul(i + 1, 0x85ebca6b), 0x9e3779b1),
  );
  const profile = c.profile;
  const [lo, hi] =
    L.bands[companySizes.indexOf(companySize(profile?.size))] ?? L.unclassified;
  const years = Math.min(
    30,
    Math.max(
      0,
      Number(w.gameDate.slice(0, 4)) - Number(c.foundedOn.slice(0, 4)),
    ),
  );
  const history = profile?.history.length ?? 0;
  const resources =
    years * L.yearBonus +
    history * L.historyBonus +
    (profile?.listed ? L.listedBonus : 0) +
    a.talent.artists * L.artistBonus +
    a.talent.trainees * L.traineeBonus;
  // Shift the draw toward the upper end without moving either endpoint.
  // One draw here keeps the liquidity exception and trait streams unchanged.
  const u = int(0, 0xffffffff) / 2 ** 32;
  const bias = resources / (L.biasScale + resources);
  const position = u + bias * u * (1 - u);
  const base = lo + Math.floor(position * (hi - lo + 1));
  // Reuse the unweighted draw so exceptions never consume a trait draw.
  const liquid =
    int(1, 100) <= L.thinChance
      ? lo * (L.thinMinRatio + u * (L.thinMaxRatio - L.thinMinRatio))
      : base;
  const cash = Math.max(1, Math.round(liquid)) * unit;
  const focus = profile?.focus ?? "";
  const group = policies[i]?.group ?? 50;
  const creative = /創作|音樂|實驗|製作|藝術/.test(focus);
  const vary = (n: number) => bound(n + int(-17, 17));
  const traits: Traits = Object.hasOwn(founders, c.name)
    ? [...founders[c.name]]
    : [
        vary(/穩健|保守/.test(focus) ? 30 : 55 - years / 4),
        vary(30 + group * 0.35 + history),
        vary(50 + years / 2 + (creative ? 12 : 0)),
        vary(35 + (100 - group) * 0.25 + (creative ? 24 : 0)),
        vary(/商業|廣告|海外|市場/.test(focus) ? 78 : 40 + group * 0.2),
        vary(/培育|長期/.test(focus) ? 78 : 55),
      ];
  return { cash, traits };
}
// Infer only an already funded ledger's original balance. Unknown cash starts today.
function basis(w: World, c: Company, cash: number) {
  const a = w.finance?.accounts[c.id];
  if (c.cashKRW === null || !a)
    return { date: w.gameDate, amount: c.cashKRW ?? cash };
  const start = a.archive?.months[0];
  if (start?.opening != null)
    return { date: w.finance!.start, amount: start.opening };
  const opening = a.rows.reduce(
    (n, x) => (x.due ? n : n + (x.direction === "支出" ? x.amount : -x.amount)),
    c.cashKRW,
  );
  // A legacy null archive cannot supply a historical opening. Keep it unknown.
  const date = start
    ? (a.rows.find((x) => !x.due)?.date ?? w.gameDate)
    : w.finance!.start;
  return { date, amount: opening };
}
function reserve(t: Traits) {
  const [risk, expansion, quality, , , care] = t;
  return Math.round(
    6 + (100 - risk) * 0.1 + quality * 0.04 + care * 0.05 - expansion * 0.04,
  );
}
function choose(a: Assessment, t: Traits, depth: number): Goal {
  const [risk, expansion, quality, creation, commerce, care] = t;
  if (a.finance.runway < reserve(t) || a.finance.unpaid) return "維持現金緩衝";
  const candidates: [Goal, number][] = [
    ["維持現金緩衝", 100 - risk],
    [
      "評估業務容量",
      expansion +
        commerce +
        Math.min(20, depth / 2) -
        Math.max(0, 24 - a.finance.runway),
    ],
  ];
  if (a.talent.trainees)
    candidates.push([
      "盤點培育資源",
      care * 2 + Math.min(35, a.talent.trainees),
    ]);
  if (a.talent.artists)
    candidates.push([
      "檢視製作條件",
      quality + creation + (a.production.studios ? 0 : 10),
    ]);
  return candidates.sort((x, y) => y[1] - x[1])[0][0];
}
function makePlan(
  c: Company,
  d: string,
  goal: Goal,
  a: Assessment,
  t: Traits,
): Plan {
  return {
    id: c.id + ":review:" + d,
    companyId: c.id,
    type: "營運資源評估",
    created: d,
    goal,
    priority: goal === "維持現金緩衝" ? 100 : Math.max(t[1], t[2], t[5]),
    start: d,
    end: plusMonths(d, 3),
    required: { reserve: reserve(t) * a.finance.monthly },
    related: (c.operations?.facilities ?? []).map((f) => f.id),
    prerequisites: ["有效成本估算", "核對現金緩衝"],
    status: "待評估",
    milestones: [
      { name: "盤點成本", date: d },
      { name: "季度檢視", date: null },
    ],
    reviewed: d,
    reason: "建立營運基準",
  };
}
const quarter = (d: string) =>
  d.slice(0, 4) + "Q" + Math.ceil(Number(d.slice(5, 7)) / 3);
const periods = (d: string) => ({
  week: d,
  month: d.slice(0, 7),
  quarter: quarter(d),
  year: d.slice(0, 4),
});
export function initializeNPC(w: World) {
  if (w.npc) return;
  const index = contractIndex(w),
    d = w.gameDate;
  const states: Management = {};
  for (const c of Object.values(w.companies)) {
    if (c.id === w.playerCompanyId) continue;
    const list = index.get(c.id) ?? [];
    const { traits, cash } = initialResources(w, c, assess(w, c, list));
    const funding = basis(w, c, cash);
    c.cashKRW ??= cash;
    const current = assess(w, c, list),
      goal = choose(current, traits, current.capacity);
    states[c.id] = {
      traits,
      funding,
      tier: "standard",
      current,
      trend: {
        stability: Math.min(36, current.finance.runway),
        talentDepth: current.talent.artists + current.talent.trainees,
        capacity: current.capacity,
      },
      annualGoal: goal,
      strategy: goal,
      plan: makePlan(c, d, goal, current, traits),
      last: periods(d),
      nextReview: nextDate(c.id, d),
    };
  }
  w.npc = states;
}
// Salary migration is not a management review. Preserve decisions and past periods.
export function syncPayroll(
  w: World,
  previous: World["contracts"],
  newBaseline: boolean,
) {
  if (!w.npc) return;
  const index = contractIndex(w);
  const npc = { ...w.npc };
  for (const [id, list] of index) {
    const s = npc[id];
    if (!s || !list.some((c) => previous[c.id]?.salaryKRW !== c.salaryKRW))
      continue;
    const { finance } = assess(w, w.companies[id], list);
    npc[id] = {
      ...s,
      current: { ...s.current, finance },
      trend:
        newBaseline || w.gameDate === rules.start
          ? { ...s.trend, stability: Math.min(36, finance.runway) }
          : s.trend,
      plan: {
        ...s.plan,
        required: { reserve: reserve(s.traits) * finance.monthly },
      },
    };
  }
  w.npc = npc;
}
// Reviews only affect internal intentions. No project execution commands exist yet.
function review(
  w: World,
  c: Company,
  s: State,
  list: Contract[],
  event = false,
) {
  const d = w.gameDate;
  if (event ? s.last.event === d : d < s.nextReview) return;
  const a = assess(w, c, list),
    now = periods(d),
    trend = s.trend;
  const monthly = s.last.month !== now.month,
    quarterly = s.last.quarter !== now.quarter,
    annual = s.last.year !== now.year;
  if (monthly) {
    trend.stability =
      (5 * trend.stability + Math.min(36, a.finance.runway)) / 6;
    trend.talentDepth =
      (5 * trend.talentDepth + a.talent.artists + a.talent.trainees) / 6;
  }
  if (quarterly) trend.capacity = (7 * trend.capacity + a.capacity) / 8;
  const proposal = choose(a, s.traits, trend.capacity);
  if (annual)
    s.annualGoal =
      a.talent.trainees &&
      trend.talentDepth > a.talent.artists + a.talent.trainees &&
      s.traits[5] > 60
        ? "盤點培育資源"
        : proposal;
  if (quarterly || event)
    s.strategy =
      trend.stability < reserve(s.traits) ? "維持現金緩衝" : proposal;

  const p = s.plan,
    pressure = a.finance.unpaid > 0 || a.finance.runway < reserve(s.traits);
  if (p.status === "已評估") {
    s.plan = makePlan(
      c,
      d,
      pressure ? "維持現金緩衝" : s.strategy,
      a,
      s.traits,
    );
  } else {
    p.reviewed = d;
    p.required.reserve = reserve(s.traits) * a.finance.monthly;
    if (pressure && p.goal !== "維持現金緩衝") {
      p.status = "暫停";
      p.reason = "現金緩衝不足，優先檢視固定支出";
      p.priority = 100;
      if (monthly) {
        p.goal = "維持現金緩衝";
        p.status = "待評估";
        p.reason = "月度盤點後調整目標";
      }
    } else if (d >= p.end) {
      p.status = "已評估";
      p.milestones[1].date = d;
      p.reason = "季度資源檢視完成";
    } else {
      p.status = "待評估";
      p.reason = monthly ? "更新成本與人力需求" : "維持現有安排";
    }
  }
  if (s.plan.goal === s.annualGoal)
    s.plan.priority = Math.max(85, s.plan.priority);
  s.current = a;
  if (event) s.last.event = d;
  if (d >= s.nextReview) {
    s.last.week = d;
    s.nextReview = nextDate(c.id, d);
  }
  if (monthly) s.last.month = now.month;
  if (quarterly) s.last.quarter = now.quarter;
  if (annual) s.last.year = now.year;
}
export function npcSchedule(w: World) {
  const index = contractIndex(w);
  const buckets = Array.from({ length: 7 }, () => [] as Company[]);
  for (const c of Object.values(w.companies))
    if (w.npc?.[c.id]) buckets[slot(c.id)].push(c);
  return (eventCompany?: CID) => {
    if (eventCompany) {
      const state = w.npc?.[eventCompany];
      if (state)
        review(
          w,
          w.companies[eventCompany],
          state,
          index.get(eventCompany) ?? [],
          true,
        );
      return;
    }
    for (const c of buckets[weekday(w.gameDate)])
      review(w, c, w.npc![c.id], index.get(c.id) ?? []);
  };
}
export function validateNPC(w: World) {
  if (w.npc === undefined) return;
  if (
    !w.npc ||
    Object.keys(w.npc).length !== Object.keys(w.companies).length - 1
  )
    throw Error("公司經營資料不完整");
  for (const c of Object.values(w.companies)) {
    if (c.id === w.playerCompanyId) continue;
    const s = w.npc[c.id];
    if (
      !s ||
      !validDate(s.funding.date) ||
      s.funding.date > w.gameDate ||
      !Number.isSafeInteger(s.funding.amount) ||
      s.funding.amount < 0 ||
      c.cashKRW === null ||
      !Number.isSafeInteger(c.cashKRW) ||
      c.cashKRW < 0 ||
      (!w.finance && c.cashKRW !== s.funding.amount) ||
      s.traits.length !== 6 ||
      s.traits.some((n) => !Number.isInteger(n) || n < 0 || n > 100) ||
      s.plan.companyId !== c.id ||
      s.plan.id !== c.id + ":review:" + s.plan.created ||
      !validDate(s.plan.created) ||
      !validDate(s.plan.reviewed) ||
      !validDate(s.plan.end) ||
      s.plan.created > s.plan.reviewed ||
      s.plan.reviewed > w.gameDate ||
      s.plan.end < s.plan.start ||
      !["暫停", "已評估", "待評估"].includes(s.plan.status) ||
      s.plan.milestones.length !== 2 ||
      !Number.isSafeInteger(s.plan.required.reserve) ||
      s.plan.required.reserve < 0 ||
      !validDate(s.last.week) ||
      s.nextReview !== nextDate(c.id, s.last.week) ||
      !validDate(s.nextReview) ||
      s.last.week > w.gameDate ||
      !Number.isFinite(s.current.finance.runway) ||
      !Object.values(s.trend).every(Number.isFinite)
    )
      throw Error("公司經營資料異常");
  }
}
