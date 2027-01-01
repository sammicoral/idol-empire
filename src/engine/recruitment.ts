import {
  marketDay,
  retireTrainees,
  checkMarket,
  marketChannel,
  rankOffers,
  listing,
  clamp,
  exits,
  resolveExit,
  type Market,
} from "./market";
import { companySizes } from "./companySize";
import { processIntake, talentById, closeRivals, seats } from "./intake";
import { refreshBodies, talentLooks } from "./physique";
import {
  draw,
  reveal,
  trialDays,
  assignable,
  daily,
  distribute,
  screen,
  progress,
  reportView,
  insight,
  type Process,
} from "./audition";
import { age, months, plusDays, plusMonths, validDate } from "./calendar";
import { financeDraft, postOperation } from "./finance";
import { identityFactory, type Draw } from "./identity";
import { talentSkills } from "./talentSkills";
import type { World } from "./model";
import { random } from "./random";
import { initialClock } from "./time";

export const sizes = {
  小型: {
    fee: 5000000,
    annual: 3,
    min: 5,
    max: 10,
    evaluation: trialDays.小型,
  },
  中型: {
    fee: 20000000,
    annual: 2,
    min: 12,
    max: 20,
    evaluation: trialDays.中型,
  },
  大型: {
    fee: 60000000,
    annual: 1,
    min: 25,
    max: 40,
    evaluation: trialDays.大型,
  },
};
export const regions = ["國內", "海外"] as const,
  genders = ["不限", "男", "女"] as const,
  focuses = ["不限", "Vocal", "Dance", "Rap", "創作", "均衡"] as const;
export type Options = {
  size: keyof typeof sizes;
  region: (typeof regions)[number];
  gender: (typeof genders)[number];
  focus: (typeof focuses)[number];
};
type CompanyId = World["playerCompanyId"];
export type Audition = Options & {
  source?: import("./intake").Channel;
  id: string;
  companyId: CompanyId;
  name: string;
  start: string;
  due: string;
  fee: number;
  process?: Process;
  legacy?: boolean;
  candidateIds?: string[];
};
export type Talent = Omit<ReturnType<typeof talent>, "id"> & {
  id: import("./model").Person["id"];
  trainedOn?: string;
};
export type Recruitment = {
  market?: Market;
  supervisor?: number;
  supervisorId?: keyof World["people"];
  month: string;
  pool: Talent[];
  candidates: Record<string, Talent>;
  events: Audition[];
  state: number;
  serial: number;
};

function pick(int: Draw, weights: number[]) {
  let x = int(
    1,
    weights.reduce((a, b) => a + b, 0),
  );
  return weights.findIndex((n) => (x -= n) <= 0);
}
function potential(int: Draw) {
  const i = pick(int, [10, 50, 140, 240, 260, 200, 28, 24, 19, 14, 10, 5]);
  return i >= 6
    ? 89 + i
    : int([0, 40, 60, 70, 80, 90][i], [39, 59, 69, 79, 89, 94][i]);
}
// Compatibility for pre-recruitment profiles. Keep all existing potential
// values and derive only missing traits on an independent, stable stream.
export function ownedInsight(w: World, p: import("./model").Person) {
  const t = w.recruitment?.candidates[p.id];
  if (t) return reveal(t);
  return reveal(storedGifts(w, p));
}
function storedGifts(w: World, p: import("./model").Person) {
  const int = draw(w, p.id + "/洞察");
  const potentials = [0, 1, 2, 3, 5].map(
    (i) => p.profile?.potentialBySkill?.[i] ?? potential(int),
  );
  const peak = Math.max(...potentials);
  return {
    potentials,
    creationPotential: p.profile?.creation == null ? null : potential(int),
    coreGift: peak >= 90 && int(1, 100) <= 20 ? potentials.indexOf(peak) : null,
    languageGift: int(1, 100) <= 15,
  };
}
function talent(
  int: Draw,
  names: ReturnType<typeof identityFactory>,
  date: string,
  serial: number,
  months: number,
  marketAge?: number,
) {
  const origin = pick(int, [70, 8, 6, 5, 4, 3, 4]);
  const domestic = int(1, 100) <= (origin === 0 ? 68 : 10);
  const years =
    marketAge ??
    12 +
      pick(
        int,
        domestic ? [8, 12, 20, 23, 20, 11, 6] : [4, 7, 14, 19, 29, 17, 10],
      );
  const birth = plusDays(plusMonths(date, -years * 12), -int(0, 364));
  const { legal, identity } = names(
    origin,
    int(0, 1) ? "男" : "女",
    Number(birth.slice(0, 4)),
    undefined,
    false,
  );
  const residence = domestic
    ? "韓國"
    : identity.nationality === "韓國"
      ? ["美國", "加拿大", "澳洲", "日本"][int(0, 3)]
      : identity.nationality;
  const skills = talentSkills(int, years);
  const creation =
    int(1, 100) <= 30
      ? 50 + Math.floor(36 * (1 - Math.sqrt(int(1, 1000000) / 1000000)))
      : null;
  // Vocal, dance, rap, performance, charm. Appearance has no training ceiling.
  const potentials = Array.from({ length: 5 }, () => potential(int));
  const peak = Math.max(...potentials);
  const wealth = pick(int, [7, 15, 45, 26, 7]);
  const support = pick(
    int,
    [
      [10, 20, 30, 30, 10],
      [7, 15, 28, 35, 15],
      [5, 10, 25, 40, 20],
      [3, 7, 20, 40, 30],
      [2, 3, 15, 40, 40],
    ][wealth],
  );
  const stamina = pick(int, [10, 40, 35, 15]);
  return {
    id: `talent-${serial}` as const,
    legal,
    identity,
    residence,
    birth,
    skills,
    creation,
    potentials,
    creationPotential: creation === null ? null : potential(int),
    coreGift: peak >= 90 && int(1, 100) <= 20 ? potentials.indexOf(peak) : null,
    languageGift: int(1, 100) <= 15,
    wealth,
    support,
    stamina: int(60 + 10 * stamina, stamina === 3 ? 100 : 69 + 10 * stamina),
    until: plusMonths(date.slice(0, 7) + "-01", months),
  };
}
// Only pair newly drawn values within one intake and one skill. Never
// move a core gift below its qualifying grade or consume the identity RNG.
export function pairPotential(batch: Talent[]) {
  for (const [i, slot] of [0, 1, 2, 3, 5, null].entries()) {
    const value = (t: Talent) => (slot === null ? t.creation! : t.skills[slot]);
    const get = (t: Talent) =>
      slot === null ? t.creationPotential! : t.potentials[i];
    function set(t: Talent, v: number) {
      if (slot === null) t.creationPotential = v;
      else t.potentials[i] = v;
    }
    const group = batch.filter((t) => value(t) != null);
    for (const t of group
      .filter((t) => value(t) > get(t))
      .sort((a, b) => value(b) - value(a))) {
      const old = get(t);
      const donor = group.find(
        (d) =>
          get(d) >= value(t) &&
          value(d) <= old &&
          (d.coreGift !== i || old >= 90),
      );
      if (donor) {
        set(t, get(donor));
        set(donor, old);
      } else {
        // No compatible swap. Only the untrained starting skill can move.
        if (slot === null) t.creation = old;
        else t.skills[slot] = old;
      }
    }
  }
}
// Monthly cohorts have their own seeded stream. Selection never triggers replenishment.
function arrivals(r: Recruitment, date: string, first = false) {
  const rng = random(r.state),
    names = identityFactory(rng.int(1, 0x7fffffff));
  const pool = r.pool.filter((t) => t.until > date && age(t.birth, date) <= 18);
  const start = pool.length;
  let serial = r.serial;
  for (let i = 0; i < (first ? 576 : 24); i++)
    pool.push(
      talent(
        rng.int,
        names,
        date,
        ++serial,
        first ? 1 + Math.floor(i / 24) : 24,
      ),
    );
  // A qualified, untrained creator must be able to start at 50. Condition
  // only on eligibility, never on the rolled skill or on later training.
  const eligible = random(rng.state() ^ 0x239).int;
  const newcomers = pool.slice(start);
  for (const t of newcomers) {
    if (t.creationPotential === null || t.creationPotential >= 50) continue;
    // Original potential distribution conditional on >=50 (half of 40–59).
    const i = pick(eligible, [25, 140, 240, 260, 200, 28, 24, 19, 14, 10, 5]);
    t.creationPotential =
      i >= 5
        ? 90 + i
        : eligible([50, 60, 70, 80, 90][i], [59, 69, 79, 89, 94][i]);
  }
  pairPotential(newcomers);
  return { ...r, serial, month: date.slice(0, 7), pool, state: rng.state() };
}
export function initializeRecruitment(w: World) {
  return arrivals(
    {
      month: "",
      pool: [],
      events: [],
      candidates: {},
      serial: 0,
      state: (w.worldSeed ^ 0x21a011) >>> 0,
    },
    w.gameDate,
    true,
  );
}
const quarter = (d: string) => Math.ceil(Number(d.slice(5, 7)) / 3);
function eligible(t: Talent, o: Options, date: string) {
  const years = age(t.birth, date);
  return (
    years >= 12 &&
    years <= 18 &&
    t.until > date &&
    (t.residence === "韓國") === (o.region === "國內") &&
    (o.gender === "不限" || t.identity.gender === o.gender)
  );
}
function available(r: Recruitment, w: World, company = w.playerCompanyId) {
  const reserved = new Set(
    r.events.flatMap((e) =>
      e.companyId === company && e.process && !e.process.closed
        ? e.candidateIds!
        : [],
    ),
  );
  return [
    ...r.pool.filter((t) => !reserved.has(t.id)),
    ...Object.values(r.candidates).filter(
      (t) =>
        !reserved.has(t.id) &&
        !Object.hasOwn(w.people, t.id) &&
        t.until > w.gameDate,
    ),
  ];
}
const applicantRanges = {
  小型: [25, 50],
  中型: [60, 120],
  大型: [150, 250],
} as const;

export function sampleApplicants(
  w: World,
  e: Audition,
  eligiblePool: Talent[],
) {
  const [min, max] = applicantRanges[e.size];
  const int = draw(w, e.id + "/" + e.region + "/有效報名");
  const count = int(min, max);
  const own = Object.values(w.contracts).filter(
    (c) => c.companyId === e.companyId && c.status === "active",
  );
  const artists = own.filter(
    (c) => c.kind === "artist" || c.kind === "solo",
  ).length;
  const staff = own.filter((c) => c.kind === "staff").length;
  const appeal = Math.min(60, artists * 3) + Math.min(60, staff * 4);
  // Exponential race: one independent key per eligible person, no replacement.
  const ranked = eligiblePool.map((t) => {
    const u = draw(w, e.id + t.id + "/主動報名")(0, 10000) / 10000;
    const weight = 20 + appeal + 80 * (1 - (1 - u) ** 2.4);
    return {
      id: t.id,
      key: -Math.log(int(1, 1000000000) / 1000000001) / weight,
    };
  });
  return new Set(
    ranked
      .sort((a, b) => a.key - b.key)
      .slice(0, count)
      .map((x) => x.id),
  );
}

export function quote(w: World, o: Options, companyId = w.playerCompanyId) {
  if (
    !Object.hasOwn(sizes, o.size) ||
    !regions.includes(o.region) ||
    !genders.includes(o.gender) ||
    !focuses.includes(o.focus)
  )
    throw Error("選秀條件無效");
  const rule = sizes[o.size],
    start = w.gameDate,
    due = plusDays(start, 7),
    year = start.slice(0, 4),
    q = quarter(start),
    c = w.companies[companyId];
  const events = (w.recruitment?.events ?? []).filter(
    (e) => e.companyId === companyId && !e.source,
  );
  const used = events.filter(
    (e) => e.start.startsWith(year) && e.size === o.size,
  );
  const remaining = rule.annual - used.length;
  const seasonal =
    o.size !== "大型" && used.some((e) => quarter(e.start) === q);
  const fee = rule.fee * (o.region === "海外" ? 1.5 : 1);
  const name = [
    year,
    c.name,
    ...(o.size === "大型" ? [] : ["Q" + q]),
    o.region + o.size + "選秀",
  ].join(" ");
  const error = w.clock?.target
    ? "請先完成時間推進"
    : events.some((e) => !e.candidateIds || (e.process && !e.process.closed))
      ? "已有進行中的公開選秀"
      : remaining <= 0
        ? "今年額度已用完"
        : seasonal
          ? "本季已舉辦此規模選秀"
          : (c.cashKRW ?? 0) < fee
            ? "可用資金不足"
            : w.recruitment &&
                !available(w.recruitment, w).some((t) => eligible(t, o, due))
              ? "目前符合條件的人才不足"
              : "";
  return { name, fee, due, remaining, seasonal, error };
}
export function launch(
  w: World,
  o: Options,
  companyId = w.playerCompanyId,
): World {
  const r = w.recruitment ?? initializeRecruitment(w);
  const { name, fee, due, error } = quote(
    { ...w, recruitment: r },
    o,
    companyId,
  );
  if (error) throw Error(error);
  const id = "audition:" + companyId + ":" + w.gameDate;
  const event: Audition = {
    size: o.size,
    gender: o.gender,
    region: o.region,
    focus: o.focus,
    companyId,
    id,
    name,
    fee,
    due,
    start: w.gameDate,
  };
  const clock = structuredClone(w.clock ?? initialClock(w.gameDate));
  clock.agenda.push(
    {
      companyId,
      id,
      date: w.gameDate,
      end: plusDays(due, -1),
      title: name,
      kind: "招募",
      level: 4,
      source: "系統",
    },
    {
      companyId,
      id: id + ":report",
      date: due,
      title: name + " · 查看候選人報告",
      kind: "招募",
      level: 2,

      source: "系統",
    },
  );
  const next = {
    ...w,
    companies: { ...w.companies, [companyId]: { ...w.companies[companyId] } },
    finance: financeDraft(w),
    clock,
    recruitment: { ...r, events: [...r.events, event] },
  };
  postOperation(
    next,
    companyId,
    id,
    { category: "專案支出", item: "公開選秀", amount: fee, refs: [id] },
    name,
  );
  return next;
}
// Screening only sees present skills and the live observation.
function fit(w: World, t: Talent, f: Options["focus"], roll: number) {
  const core = t.skills.slice(0, 4);
  const mean = core.reduce((a, b) => a + b) / 4;
  const looks = talentLooks(w, t).actual,
    charm = t.skills[5];
  if (f === "不限" || f === "均衡") {
    const feature =
      f === "不限"
        ? Math.max(...core, t.creation ?? 0)
        : (mean + Math.min(...core)) / 2;
    return (
      0.35 * mean + 0.25 * feature + 0.2 * looks + 0.15 * charm + 0.05 * roll
    );
  }
  const i = ["Vocal", "Dance", "Rap"].indexOf(f);
  const other = core.filter((_, j) => i !== j);
  const target = i < 0 ? (t.creation ?? 0) : core[i];
  return (
    0.5 * target +
    (0.2 * other.reduce((a, b) => a + b)) / other.length +
    0.15 * looks +
    0.1 * charm +
    0.05 * roll
  );
}
// Replace containers on day transitions so earlier settlement snapshots stay immutable.
export function recruitmentDay(w: World) {
  let r = w.recruitment;
  if (!r) return;
  const date = w.gameDate;
  if (date.endsWith("-01") && date.slice(0, 7) !== r.month) {
    const keep = new Set(w.intake?.reports.map((l) => l.talent));
    const old = r.pool;
    r = arrivals(r, date);
    const active = new Set(r.pool.map((t) => t.id));
    r.candidates = {
      ...r.candidates,
      ...Object.fromEntries(
        old
          .filter((t) => keep.has(t.id) && !active.has(t.id))
          .map((t) => [t.id, t]),
      ),
    };
    w.recruitment = r;
    refreshBodies(w, true);
  }
  for (const e of r.events) {
    if (e.due !== date || e.candidateIds) continue;
    const rng = random(r.state),
      rule = sizes[e.size];
    const candidates: Recruitment["candidates"] = { ...r.candidates };
    const pool = available(r, w, e.companyId).filter(
      (t) =>
        eligible(t, e, date) &&
        !seats(w, t.id).has(e.companyId) &&
        seats(w, t.id).size < 3,
    );
    const applicants = sampleApplicants(w, e, pool);
    // Preserve the screening noise and roster-size draw of existing seeds.
    const chosen = pool
      .map((t) => ({ t, noise: rng.int(0, 100) }))
      .filter(({ t }) => applicants.has(t.id))
      .map(({ t, noise }) => ({ t, score: fit(w, t, e.focus, noise) }))
      .sort(
        (a, b) =>
          (e.focus === "創作"
            ? Number(b.t.creation !== null) - Number(a.t.creation !== null)
            : 0) || b.score - a.score,
      )
      .slice(0, rng.int(rule.min, rule.max));
    if (!chosen.length) throw Error("選秀人才不足");
    const candidateIds: string[] = chosen.map(({ t }) => {
      candidates[t.id] ??= {
        ...t,
        support: rng.int(1, 100) <= [75, 70, 65, 55, 45][t.wealth] ? 3 : 4,
      };
      return t.id;
    });
    const event: Audition = { ...e, candidateIds };
    event.process = screen(w, { ...r, candidates }, event);
    r = {
      ...r,
      state: rng.state(),
      candidates,
      pool: r.pool.filter((t) => !candidates[t.id]),
      events: r.events.map((a) => (a.id === e.id ? event : a)),
    };
  }
  if (w.intake) w.intake = structuredClone(w.intake);
  w.recruitment = r = { ...r };
  w.contracts = retireTrainees(w);
  marketDay(w);
  for (const e of rankOffers(w, r.events)) {
    if (
      !e.process?.end ||
      e.process.closed ||
      (!e.process.days && e.process.end > date)
    )
      continue;
    const draft = structuredClone(e);
    w.recruitment = {
      ...w.recruitment!,
      events: w.recruitment!.events.map((x) => (x === e ? draft : x)),
    };
    progress(w, draft);
  }
  closeRivals(w);
  processIntake(w);
}
export function upgradeReports(w: World) {
  const r = w.recruitment!;
  if (
    !r.events.some(
      (e) =>
        !e.legacy &&
        !e.process &&
        (e.candidateIds ||
          w.clock?.agenda.find((a) => a.id === e.id + ":report")?.actions),
    )
  )
    return w;
  const clock = structuredClone(w.clock!);
  const events = r.events.map((e, i) => {
    if (e.process || e.legacy) return e;
    const task = clock.agenda.find((a) => a.id === e.id + ":report")!;
    if (
      task.response ||
      task.outcome === "已完成" ||
      (e.candidateIds &&
        r.events.slice(i + 1).some((x) => x.companyId === e.companyId))
    ) {
      task.outcome = "已完成";
      return { ...e, legacy: true };
    }
    delete task.actions;
    return e.candidateIds ? { ...e, process: screen(w, r, e) } : e;
  });
  return { ...w, clock, recruitment: { ...r, events } };
}
export function recruitmentView(w: World) {
  const r = w.recruitment;
  const unlocked = insight(w);
  return {
    preview: (o: Options) => quote(w, o),
    events:
      r?.events
        .filter((e) => e.companyId === w.playerCompanyId)
        .map((e) => ({
          id: e.id,
          source: e.source,
          daysDate: e.source ? e.process?.days?.[0]?.date : undefined,
          legacy: e.legacy,
          closedOn: e.process?.closed,
          closed: e.legacy || !!e.process?.closed,
          repliesOn:
            !w.clock?.pending && e.process?.repliesOn === w.gameDate
              ? e.process.repliesOn
              : undefined,
          assignable: e.process ? assignable(e.process, w.gameDate) : [],
          popup: w.clock?.pending ? undefined : e.process?.popup,
          active: e.process?.active,
          daily: daily(e.process, w.gameDate),
          scheduled: !!e.process?.days,
          remainingPersonal: e.process?.days?.some((d) =>
            d.personal.some((id) => e.process!.entries[id].pass === undefined),
          ),
          completed: Object.values(e.process?.entries ?? {}).filter(
            (a) => a.pass !== undefined,
          ).length,
          manager: e.process?.manager !== undefined,
          end: e.process?.end,
          result: e.process?.result,
          deadline: e.process?.deadline,
          allowance: e.process?.allowance,
          name: e.name,
          gender: e.gender,
          focus: e.focus,
          start: e.start,
          due: e.due,
          fee: e.fee,
          candidates: e.candidateIds?.map((id) => {
            const t = r.candidates[id];
            return {
              id,
              ...reportView(e, t, unlocked),
              name: t.legal,
              gender: t.identity.gender,
              nationality: t.identity.nationality,
              native: t.identity.native,
              background: t.identity.background,
              residence: t.residence,
              birth: t.birth,
              age: age(t.birth, e.due),
              appearance: talentLooks(w, t).actual,
              appearanceText: talentLooks(w, t).text,
              physique: talentLooks(w, t).detail,
            };
          }),
        }))
        .reverse() ?? [],
  };
}
export function validateRecruitment(w: World) {
  const r = w.recruitment;
  if (!r) {
    if (
      Object.values(w.contracts).some(
        (c) => c.terms || c.personId.startsWith("talent-"),
      ) ||
      w.clock?.agenda.some((a) => a.id.startsWith("audition:"))
    )
      throw Error("缺少招募紀錄");
    return;
  }
  const fail = () => {
    throw Error("招募資料異常");
  };
  if (
    !validDate(r.month + "-01") ||
    !Number.isSafeInteger(r.state) ||
    r.state < 0 ||
    r.state > 0xffffffff ||
    !Number.isSafeInteger(r.serial) ||
    !Array.isArray(r.pool) ||
    !Array.isArray(r.events)
  )
    fail();
  const ids = new Set<string>(),
    linked = new Set<string>(),
    events = new Set<string>();
  for (const t of [...r.pool, ...Object.values(r.candidates)]) {
    if (
      (t.trainedOn !== undefined &&
        (!validDate(t.trainedOn) ||
          t.trainedOn < t.birth ||
          t.trainedOn > w.gameDate)) ||
      typeof t.languageGift !== "boolean" ||
      (t.coreGift !== null &&
        (!Number.isInteger(t.coreGift) ||
          t.coreGift < 0 ||
          t.coreGift >= 5 ||
          t.potentials[t.coreGift] < 90)) ||
      (t.creation === null) !== (t.creationPotential === null) ||
      !Number.isInteger(t.stamina) ||
      t.stamina < 60 ||
      t.stamina > 100 ||
      !Array.isArray(t.skills) ||
      !Array.isArray(t.potentials) ||
      !Number.isInteger(t.wealth) ||
      t.wealth < 0 ||
      t.wealth > 4 ||
      !Number.isInteger(t.support) ||
      t.support < 0 ||
      t.support > 4 ||
      (!(/^talent-[1-9]\d*$/.test(t.id) && Number(t.id.slice(7)) <= r.serial) &&
        !(
          t.id.startsWith("person-") &&
          r.market?.entries[t.id] &&
          w.people[t.id]?.roles.includes("trainee")
        )) ||
      ids.has(t.id) ||
      !validDate(t.birth) ||
      !validDate(t.until) ||
      !t.legal ||
      !t.residence ||
      !t.identity.nationality ||
      !["男", "女"].includes(t.identity.gender) ||
      t.skills.length !== 6 ||
      t.potentials.length !== 5 ||
      [
        ...t.skills,
        ...t.potentials,
        t.creation ?? 0,
        t.creationPotential ?? 0,
      ].some((n) => !Number.isInteger(n) || n < 0 || n > 100)
    )
      fail();
    ids.add(t.id);
  }
  const lastDue = new Map<CompanyId, string>();
  const totals = new Map<string, number>();
  const seasons = new Set<string>();
  for (const e of r.events) {
    if (e.source) {
      const lead = w.intake?.reports.find((l) => l.event === e.id);
      if (
        !lead ||
        lead.status !== "已安排" ||
        lead.source !== e.source ||
        (e.source === marketChannel && !r.market?.entries[lead.talent]) ||
        lead.company !== e.companyId ||
        !w.companies[e.companyId] ||
        events.has(e.id) ||
        e.id !== "direct:" + e.companyId + ":" + lead.id ||
        e.fee !== 0 ||
        e.candidateIds?.length !== 1 ||
        e.candidateIds[0] !== lead.talent ||
        !r.candidates[lead.talent] ||
        !e.process?.days ||
        !e.process.end ||
        e.process.end > plusDays(e.due, 8) ||
        !w.clock?.agenda.some((a) => a.id === e.id + ":report")
      )
        fail();
      events.add(e.id);
      linked.add(e.candidateIds![0]);
      continue;
    }
    const rule = sizes[e.size];
    if (
      !Object.hasOwn(sizes, e.size) ||
      !w.companies[e.companyId] ||
      !validDate(e.start) ||
      e.start > w.gameDate ||
      e.due !== plusDays(e.start, 7) ||
      events.has(e.id) ||
      e.id !== "audition:" + e.companyId + ":" + e.start ||
      !regions.includes(e.region) ||
      !focuses.includes(e.focus) ||
      !genders.includes(e.gender) ||
      e.fee !== rule.fee * (e.region === "海外" ? 1.5 : 1) ||
      !w.clock?.agenda.some(
        (a) =>
          a.id === e.id &&
          a.companyId === e.companyId &&
          a.date === e.start &&
          a.end === plusDays(e.due, -1),
      ) ||
      !w.clock?.agenda.some(
        (a) =>
          a.id === e.id + ":report" &&
          a.date === e.due &&
          a.companyId === e.companyId &&
          a.level === 2,
      )
    )
      fail();
    const annual = [e.companyId, e.start.slice(0, 4), e.size].join(":");
    const season = annual + ":" + quarter(e.start);
    const count = (totals.get(annual) ?? 0) + 1;
    if (
      count > rule.annual ||
      (e.size !== "大型" && seasons.has(season)) ||
      (lastDue.get(e.companyId) ?? "") > e.start
    )
      fail();
    totals.set(annual, count);
    seasons.add(season);
    lastDue.set(
      e.companyId,
      e.process ? (e.process.closed ?? "9999-12-31") : e.due,
    );
    const ledger = w.finance?.accounts[e.companyId];
    const key = "operation:" + e.id;
    if (
      !ledger?.rows.some(
        (x) =>
          x.settlement === key &&
          x.date === e.start &&
          x.amount === e.fee &&
          x.status === "已支付" &&
          x.item === "公開選秀",
      ) &&
      !ledger?.archive?.operationKeys.includes(key)
    )
      fail();
    events.add(e.id);
    if (e.due <= w.gameDate !== !!e.candidateIds) fail();
    if (!e.candidateIds) continue;
    if (
      !Array.isArray(e.candidateIds) ||
      !e.candidateIds.length ||
      e.candidateIds.length > rule.max
    )
      fail();
    for (const id of e.candidateIds) {
      const t = r.candidates[id];
      if (
        !t ||
        id !== t.id ||
        e.candidateIds.indexOf(id) !== e.candidateIds.lastIndexOf(id) ||
        !eligible(t, e, e.due)
      )
        fail();
      linked.add(id);
    }
  }
  if (
    r.supervisor !== undefined &&
    (!Number.isFinite(r.supervisor) || r.supervisor < 0 || r.supervisor > 100)
  )
    fail();
  const signed = new Set<string>();
  for (const c of Object.values(w.contracts)) {
    if (!c.terms && !c.personId.startsWith("talent-")) continue;
    const e = r.events.find((x) => x.id === c.terms?.source),
      offer = e?.process?.entries[c.personId]?.offer;
    const person = w.people[c.personId],
      talent = r.candidates[c.personId];
    if (
      !person ||
      !talent ||
      person.birthDate !== talent.birth ||
      person.trainingStartOn !== c.startOn ||
      !person.roles.includes("trainee") ||
      !c.terms ||
      !c.terms.dorm ||
      c.terms.dating ||
      c.terms.guaranteed ||
      c.kind !== "trainee" ||
      c.companyId !== e?.companyId ||
      offer?.reply !== "接受" ||
      c.startOn !== (offer.decisionOn ?? offer.due) ||
      c.terms.allowance !== e?.process?.allowance ||
      signed.has(c.personId)
    )
      fail();
    signed.add(c.personId);
  }
  for (const e of r.events) {
    const p = e.process;
    if (!p) continue;
    const single = e.source && p.entries?.[e.candidateIds![0]];
    const immediate =
      single &&
      single.personal &&
      p.result &&
      p.result === single.decided &&
      p.days?.[0]?.date === p.result;
    if (
      (p.repliesOn !== undefined &&
        (!validDate(p.repliesOn) ||
          p.repliesOn > w.gameDate ||
          !Object.values(p.entries).some(
            (a) => a.offer?.reply && a.offer.due === p.repliesOn,
          ))) ||
      e.legacy ||
      (p.manager !== undefined &&
        (!Number.isFinite(p.manager) || p.manager < 0 || p.manager > 100)) ||
      (p.accompany && p.manager === undefined) ||
      (p.end &&
        (!validDate(p.end) ||
          p.end <
            plusDays(
              e.due,
              e.source ? (immediate ? 1 : 2) : sizes[e.size].evaluation,
            ) ||
          (!p.closed && !!p.result !== p.end <= w.gameDate))) ||
      (p.allowance !== undefined &&
        ![0, 500000, 1000000].includes(p.allowance)) ||
      (p.remindedOn !== undefined &&
        (p.remindedOn !== p.deadline || p.remindedOn > w.gameDate)) ||
      (p.closed && (!validDate(p.closed) || p.closed > w.gameDate)) ||
      (p.active && !p.end) ||
      (p.reviewDue !== undefined &&
        (p.reviewDue !== true || !p.result || !!p.popup)) ||
      (p.popup && p.popup !== (p.result ? "試鏡結果" : "初步篩選報告")) ||
      !!p.closed !==
        !!(
          (p.result || Object.values(p.entries).some((a) => a.lost)) &&
          Object.values(p.entries).every(
            (a) => a.lost || a.pass === false || a.waived || a.offer?.reply,
          )
        )
    )
      fail();
    if (
      !e.candidateIds ||
      Object.keys(p.entries).length !== e.candidateIds.length ||
      (p.active &&
        (!e.candidateIds.includes(p.active) ||
          p.entries[p.active].pass !== undefined)) ||
      (p.result &&
        (!p.end || p.result !== p.end || p.deadline !== plusDays(p.result, 6)))
    )
      fail();
    if (p.days) {
      const n = e.source ? 1 : trialDays[e.size];
      if (!p.end || !Array.isArray(p.days) || p.days.length !== n) fail();
      const expected = distribute(
        e.candidateIds!,
        n,
        plusDays(p.end!, immediate ? 0 : -n),
        [],
      );
      for (const [i, d] of p.days.entries()) {
        if (
          d.date !== expected[i].date ||
          JSON.stringify(d.ids) !== JSON.stringify(expected[i].ids) ||
          !Array.isArray(d.personal) ||
          new Set(d.personal).size !== d.personal.length ||
          d.personal.some((id) => !d.ids.includes(id)) ||
          d.ids.some((id) =>
            p.entries[id].lost
              ? false
              : d.date < w.gameDate
                ? p.entries[id].decided !== d.date
                : p.entries[id].decided !== undefined &&
                  p.entries[id].decided !== d.date,
          )
        )
          fail();
      }
      if (p.active && p.active !== daily(p, w.gameDate)?.next) fail();
    }
    for (const id of e.candidateIds!) {
      const a = p.entries[id],
        o = a?.offer;
      if (
        !a ||
        (a.lost &&
          ((!signed.has(id) &&
            !(
              e.source === marketChannel &&
              r.market?.entries[id]?.state === "退出"
            )) ||
            !validDate(a.lost) ||
            a.lost > w.gameDate)) ||
        a.portrait !== "portrait:" + id ||
        !a.log ||
        (a.slip !== undefined && ![0, 1, 2, 5].includes(a.slip)) ||
        (a.lowest !== undefined &&
          (!a.lowest ||
            typeof a.lowest !== "object" ||
            Object.entries(a.lowest).some(
              ([i, v]) =>
                !/^[0-5]$/.test(i) || !Number.isInteger(v) || v < 0 || v > 100,
            ))) ||
        (a.prepared !== undefined && ![0, 1, 2].includes(a.prepared)) ||
        (a.publicCurve !== undefined && a.publicCurve !== true) ||
        (o?.message !== undefined &&
          (!o.reply || typeof o.message !== "string")) ||
        (o?.reason !== undefined &&
          (o.reply !== "拒絕" || typeof o.reason !== "string")) ||
        !Array.isArray(a.grades) ||
        [a.overall, ...Object.values(a.estimates)].some(
          (pair) =>
            !Array.isArray(pair) ||
            pair.length !== 2 ||
            pair[0] < 0 ||
            pair[1] > 100 ||
            pair[0] > pair[1] ||
            !pair.every(Number.isInteger),
        ) ||
        (a.pass !== undefined &&
          (!p.end ||
            typeof a.pass !== "boolean" ||
            typeof a.personal !== "boolean" ||
            !a.decided ||
            !validDate(a.decided) ||
            a.decided > w.gameDate)) ||
        (a.personal && a.pass === undefined) ||
        (a.pass &&
          p.result &&
          (!a.interest ||
            a.interest.length !== 3 ||
            a.interest.some((x) => !Number.isFinite(x) || x < 0 || x > 100))) ||
        (o &&
          (p.allowance === undefined ||
            (o.reply && o.reply !== "接受" && o.reply !== "拒絕"))) ||
        (p.result && !a.lost && a.pass === undefined) ||
        (p.closed && !a.lost && a.pass && !a.waived && !o?.reply) ||
        (o &&
          (!a.pass ||
            a.waived ||
            !p.result ||
            !validDate(o.sent) ||
            o.sent > w.gameDate ||
            o.sent < p.result ||
            !w.clock!.agenda.some(
              (x) => x.id === e.id + ":answers:" + o.due && x.date === o.due,
            ) ||
            o.sent > p.deadline! ||
            o.id !== e.id + ":offer:" + id ||
            o.due !== plusDays(o.sent, 1) ||
            (o.decisionOn !== undefined &&
              (!o.reply ||
                e.source !== marketChannel ||
                e.companyId === w.playerCompanyId ||
                !validDate(o.decisionOn) ||
                o.decisionOn <= o.due ||
                o.decisionOn > w.gameDate ||
                o.decisionOn > plusDays(o.due, 16))) ||
            (!a.lost &&
              !!o.reply !==
                (o.due <= w.gameDate &&
                  !(
                    o.deferred &&
                    !o.reply &&
                    e.source === marketChannel &&
                    e.companyId !== w.playerCompanyId &&
                    w.gameDate < plusDays(o.due, 16)
                  ))) ||
            (o.reply === "接受" && !signed.has(id))))
      )
        fail();
    }
  }
  const scoutRegions = new Set<string>(),
    staff = new Set<string>(),
    leads = new Set<string>();
  for (const s of w.intake?.scouts ?? []) {
    const region = s.company + "/" + s.region;
    if (
      !["國內", "海外"].includes(s.region) ||
      scoutRegions.has(region) ||
      staff.has(s.person) ||
      !Number.isInteger(s.ability) ||
      s.ability < 0 ||
      s.ability > 100 ||
      !Object.values(w.contracts).some(
        (c) =>
          c.kind === "staff" &&
          c.status === "active" &&
          c.personId === s.person &&
          c.companyId === s.company,
      )
    )
      fail();
    staff.add(s.person);
    scoutRegions.add(region);
  }
  for (const b of Object.values(w.bodies ?? {})) {
    if (b.kind === "height") {
      if (
        !Number.isFinite(b.adult) ||
        b.adult <= 0 ||
        b.adult > 199 ||
        ![0, 1, 2].includes(b.curve)
      )
        fail();
    } else if (
      b.kind !== "figure" ||
      !Number.isFinite(b.index) ||
      b.index < 0 ||
      b.index > 100 ||
      !validDate(b.month + "-01") ||
      [b.category, b.build, b.stability, b.pending ?? 0].some(
        (i) => !Number.isInteger(i) || i < 0 || i > 4,
      )
    )
      fail();
  }
  for (const l of w.intake?.reports ?? []) {
    if (
      leads.has(l.id) ||
      !Number.isFinite(l.chance) ||
      l.chance < 0 ||
      l.chance > 100 ||
      ![
        "待處理",
        "待回覆",
        "待安排",
        "已安排",
        "已到期",
        "已放棄",
        "拒絕試鏡",
        "另簽他社",
        "已失效",
      ].includes(l.status) ||
      (l.status === "已安排") !== !!l.event ||
      (l.status === "待回覆" && l.reply !== plusDays(w.gameDate, 1)) ||
      (l.status === "待安排" && l.reply !== w.gameDate)
    )
      fail();
    leads.add(l.id);
    if (
      !w.companies[l.company] ||
      !validDate(l.date) ||
      !["星探發掘", "自主報名", marketChannel].includes(l.source) ||
      l.until !== plusDays(l.date, l.source === "自主報名" ? 13 : 6) ||
      !talentById(w, l.talent) ||
      (l.source === marketChannel && !r.market?.entries[l.talent]) ||
      (l.event && !events.has(l.event))
    )
      fail();
    if (r.candidates[l.talent]) linked.add(l.talent);
  }
  checkMarket(w, linked);
  if (linked.size !== Object.keys(r.candidates).length) fail();
}

// Allocate probability mass, never a head count. Young ages consume only
// feasible bands. Older ages share the remaining distribution.
const ageWeights = [1, 3, 6, 10, 17, 24, 25, 14];
const tenureBands = [
  [1, 5],
  [6, 11],
  [12, 23],
  [24, 35],
  [36, 47],
  [48, 59],
  [60, 72],
];
const tenureShares = [5, 10, 25, 25, 22, 9, 4];
const tenureWeights = (() => {
  const remaining = [...tenureShares];
  return ageWeights.map((mass, i) => {
    const feasible = remaining.map((n, j) =>
      tenureBands[j][0] <= (i + 1) * 12 - 1 ? n : 0,
    );
    const total = feasible.reduce((s, x) => s + x, 0);
    return feasible.map((x, j) => {
      const fraction = x / total;
      remaining[j] -= mass * fraction;
      return Math.round(fraction * 1e6);
    });
  });
})();
// Consume full-efficiency training points, integrating the linear efficiency
// curve exactly across each band. No potential or gift is rerolled.
export function trainedSkill(raw: number, potential: number) {
  let budget = raw - potential;
  if (budget <= 0) return clamp(raw);
  let extra = 0,
    rate = 0.3;
  for (const [end, next] of [
    [3, 0.2],
    [5, 0.1],
    [10, 0.03],
    [15, 0.01],
  ]) {
    const slope = (next - rate) / (end - extra);
    const cost = Math.log(next / rate) / slope;
    if (budget <= cost)
      return clamp(
        potential + extra + (rate * Math.expm1(slope * budget)) / slope,
      );
    budget -= cost;
    extra = end;
    rate = next;
  }
  return clamp(potential + extra + budget * rate);
}

// Initial histories only. There are no closed companies in the opening world.
const initialExits = {
  released: 35,
  cancelled: 15,
  voluntary: 15,
  expired: 30,
  closed: 5,
};
const beforeExpiry = [
  initialExits.released,
  initialExits.cancelled,
  initialExits.voluntary,
];
const shortWeight = beforeExpiry.reduce((a, b) => a + b, 0);
const eligibleShare = tenureShares.reduce(
  (sum, share, i) => sum + (tenureBands[i][0] >= 36 ? share : 0),
  0,
);
function earlyExit(int: Draw, duration: number) {
  // Keep the existing one percentage point per month tilt around 21 months.
  const cancel = initialExits.cancelled * 100 + shortWeight * (duration - 21);
  const other = shortWeight * 100 - cancel;
  const released = Math.round(
    (other * initialExits.released) /
      (initialExits.released + initialExits.voluntary),
  );
  return exits[pick(int, [released, cancel, other - released])];
}
// Separate seed stream: never consume ordinary pool draws.
export function openMarket(w: World) {
  const old = w.recruitment!;
  if (old.market) return;
  const market: Market = { entries: {}, serial: 0 };
  const r = (w.recruitment = {
    ...old,
    candidates: { ...old.candidates },
    market,
  });
  const int = draw(w, "自由市場/" + w.gameDate),
    names = identityFactory(int(1, 2147483647));
  const firms = Object.values(w.companies).filter(
    (c) => c.id !== w.playerCompanyId,
  );
  const count = int(30, 50);
  for (let i = 0; i < count; i++) {
    const years = 12 + pick(int, ageWeights);
    const t: Talent = talent(int, names, w.gameDate, ++r.serial, 0, years);
    const end = plusMonths(w.gameDate.slice(0, 7) + "-01", -int(0, 2));
    const band = pick(int, tenureWeights[years - 12]);
    const [min, high] = tenureBands[band];
    // Move only the new recruit's birthday within their sampled age if needed.
    const latestBirth = plusMonths(end, -144 - min);
    if (t.birth > latestBirth) t.birth = latestBirth;
    const max = months(plusMonths(t.birth, 144), end);
    // P(expiry | eligible) = (30 / 95) / (35 / 100).
    const complete =
      min >= 36 &&
      int(1, eligibleShare * (100 - initialExits.closed)) <=
        initialExits.expired * 100;
    const duration =
      complete && band === 4 ? 36 : int(min, Math.min(max, high));
    const split = complete
      ? duration - 36
      : duration > 36
        ? duration - int(20, 35)
        : duration >= 12 && int(1, 100) <= 10
          ? int(4, duration - 4)
          : 0;
    const gap =
      split && max > duration ? int(1, Math.min(5, max - duration)) : 0;
    const history: Market["entries"][string]["history"] = [];
    // A completed three-year term is possible only after 36 full months.
    function period(until: string, n: number) {
      if (n > 36) {
        period(until, 36);
        period(plusMonths(until, -36), n - 36);
        return;
      }
      const start = plusMonths(until, -n);
      const valid = firms.filter(
        (c) => c.foundedOn <= start && !history.some((p) => p.company === c.id),
      );
      const company = valid[int(0, valid.length - 1)].id;
      const reason =
        n === 36 && complete && history.length === 0
          ? exits[3]
          : history.length
            ? exits[pick(int, beforeExpiry)]
            : earlyExit(int, duration);
      history.unshift({ company, start, end: until, reason });
    }
    period(end, duration - split);
    if (split) period(plusMonths(history[0].start, -gap), split);
    t.trainedOn = history[0].start;
    // A light selection bias on entry, independent of hours trained.
    const select = draw(w, t.id + "/入選");
    if (
      history.some(
        (p) => w.companies[p.company].profile?.size === "娛樂龍頭公司",
      ) &&
      select(1, 100) <= 20
    ) {
      const j = select(0, 4);
      t.potentials[j] = Math.max(t.potentials[j], potential(select));
      if (t.coreGift === null && t.potentials[j] >= 90 && select(1, 100) <= 20)
        t.coreGift = j;
    }
    const quality = pick(int, [5, 30, 43, 19, 3]);
    const last = history.at(-1)!;
    const cancelled = last.reason === exits[1];
    const scale =
      history.reduce(
        (sum, h) =>
          sum +
          months(h.start, h.end) *
            Math.max(
              0,
              companySizes.indexOf(w.companies[h.company].profile?.size ?? ""),
            ),
        0,
      ) / duration;
    // Convert cohort targets into pre-attenuation training budgets. Longer
    // careers spend a larger share of practice above individual thresholds.
    const target = [54, 62, 70, 76, 81, 84, 86][band];
    const practice = [1, 2, 4, 8, 13, 19, 24][band];
    const reason = [-3, 6, 0, 1, 0][exits.indexOf(last.reason)];
    const base =
      target +
      practice +
      [-17, -6, 0, 9, 16][quality] +
      int(-8, 8) +
      (scale - 1) +
      (reason * select(50, 150)) / 100;
    const center = t.skills.slice(0, 4).reduce((s, x) => s + x / 4, 0);
    const focus = cancelled ? select(0, 3) : -1;
    for (let j = 0; j < 4; j++) {
      const emphasis = cancelled
        ? (j === focus ? 5 : -2) + (j === 3 ? 1 : 0)
        : 0;
      t.skills[j] = trainedSkill(
        base + (t.skills[j] - center) * 0.9 + int(-6, 6) + emphasis,
        t.potentials[j],
      );
    }
    t.skills[5] = trainedSkill(t.skills[5], t.potentials[4]);
    if (t.creation !== null)
      t.creation = Math.max(50, trainedSkill(t.creation, t.creationPotential!));
    r.candidates[t.id] = t;
    market.entries[t.id] = { ...listing(w, t, history), quality };
  }
  refreshBodies(w);
}

function formerTalent(
  w: World,
  p: import("./model").Person,
  start: string,
): Talent {
  if (!p.identity || !p.profile) throw Error("缺少履歷");
  return {
    id: p.id,
    birth: p.birthDate,
    legal: p.legalName,
    identity: p.identity,
    residence: "未記錄",
    skills: p.profile.skills,
    creation: p.profile.creation ?? null,
    ...storedGifts(w, p),
    wealth: 2,
    support: 2,
    stamina: 80,
    trainedOn: start,
    until: w.gameDate,
  };
}
// Called only by a confirmed departure. Keep the actual person and closed contract.
export function releaseTrainee(
  w: World,
  contractId: string,
  reason: (typeof exits)[number],
) {
  const c = w.contracts[contractId as keyof World["contracts"]];
  if (
    !c ||
    c.kind !== "trainee" ||
    c.status !== "active" ||
    c.startOn >= w.gameDate ||
    (reason === exits[3] && c.endOn !== w.gameDate)
  )
    throw Error("無有效離社紀錄");
  if (reason === "公司停業") throw Error("尚無已停業公司");
  const p = w.people[c.personId],
    r = w.recruitment!,
    prior = r.market!.entries[p.id],
    profile = p.profile!;
  const t = r.candidates[p.id] ?? formerTalent(w, p, c.startOn);
  const current: Talent = {
    ...t,
    legal: p.legalName,
    skills: [...profile.skills],
    creation: profile.creation ?? null,
    trainedOn: t.trainedOn ?? c.startOn,
    until: w.gameDate,
  };
  const l = listing(w, current, [
    ...(prior?.history ?? []),
    { company: c.companyId, start: c.startOn, end: w.gameDate, reason },
  ]);
  l.contracts = [
    ...(prior?.contracts ?? []),
    { ...c, status: "ended", endOn: w.gameDate },
  ];
  if (prior) {
    l.drive = prior.drive;
    l.health = prior.health;
  }
  l.state = resolveExit(w, current, l, reason);
  w.contracts = {
    ...w.contracts,
    [c.id]: { ...c, status: "ended", endOn: w.gameDate },
  };
  w.recruitment = {
    ...r,
    candidates: { ...r.candidates, [p.id]: current },
    market: { ...r.market!, entries: { ...r.market!.entries, [p.id]: l } },
  };
}
