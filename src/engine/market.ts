import type { World, Company } from "./model";
import { age, months, plusDays, plusMonths, validDate } from "./calendar";

import type { Talent, Recruitment } from "./recruitment";
import { draw, estimate, traits } from "./audition";
import { appeal } from "./intakeSelection";
import { companySizes } from "./companySize";
import { talentLooks } from "./physique";
import { agenda, invite, seats, type Lead } from "./intake";

export const marketChannel = "自由練習生市場";
export const exits = [
  "公司解約／淘汰",
  "出道企劃取消",
  "自願離開",
  "合約到期未續約",
  "公司停業",
] as const;
type Reason = (typeof exits)[number];
type Period = {
  company: Company["id"];
  start: string;
  end: string;
  reason: Reason;
};
type Listing = {
  contracts?: World["contracts"][keyof World["contracts"]][];
  history: Period[];
  state: "公開" | "暫退" | "退出" | "簽約";
  since: string;
  estimates: Lead["estimates"];
  drive: number;
  health: number;
  quality?: number;
  femaleHeight?: number;
};
export type Market = {
  entries: Record<string, Listing>;
  serial: number;
  last?: string;
  auto?: { gender: "不限" | "男" | "女"; minimum: number };
};
export const experience = (l: Pick<Listing, "history">) =>
  l.history.reduce((n, p) => n + months(p.start, p.end), 0);
export function formalMonths(
  w: World,
  id: string,
  start: string,
  end = w.gameDate,
) {
  const prior = w.recruitment?.market?.entries[id];
  return (
    months(start, end) +
    (prior
      ? experience({ history: prior.history.filter((p) => p.end <= start) })
      : 0)
  );
}
export const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));
const tier = (w: World, c: Company) =>
  c.id === w.playerCompanyId
    ? [0, 0, 0, 1, 3][w.settings.mode]
    : Math.max(0, companySizes.indexOf(c.profile?.size ?? ""));
export function listing(w: World, t: Talent, history: Period[]): Listing {
  const int = draw(w, t.id + "/履歷/" + history.length);
  const estimates: Lead["estimates"] = {};
  for (const [i, v] of [...t.skills.slice(0, 4), t.skills[5]].entries())
    estimates[i] = estimate(v, 60, int(0, 10000) / 10000);
  return {
    history,
    state: "公開",
    since: history.at(-1)!.end,
    estimates,
    drive: int(45, 100),
    health: int(55, 100),
    femaleHeight: t.identity.gender === "女" ? int(152, 174) : undefined,
  };
}
export function checkMarket(w: World, linked: Set<string>) {
  const r = w.recruitment!,
    m = r.market;
  if (!m) return;
  if (
    !Number.isSafeInteger(m.serial) ||
    m.serial < 0 ||
    (m.last && (!validDate(m.last) || m.last > w.gameDate)) ||
    (m.auto &&
      (!["男", "女", "不限"].includes(m.auto.gender) ||
        !Number.isInteger(m.auto.minimum) ||
        m.auto.minimum < 0 ||
        m.auto.minimum > 100))
  )
    throw Error("市場狀態異常");
  const active = new Set(
    Object.values(w.contracts)
      .filter((c) => c.status === "active")
      .map((c) => c.personId as string),
  );
  for (const [id, l] of Object.entries(m.entries)) {
    const t = r.candidates[id];
    const person = w.people[id as keyof World["people"]];
    if (
      person &&
      (!person.roles.includes("trainee") || person.birthDate !== t?.birth)
    )
      throw Error("自由市場身分異常");
    if (
      !t ||
      t.id !== id ||
      !t.trainedOn ||
      t.trainedOn > l.history[0]?.start ||
      !l.history.length ||
      l.since !== l.history.at(-1)?.end ||
      active.has(id) !== (l.state === "簽約") ||
      [l.drive, l.health].some(
        (n) => !Number.isFinite(n) || n < 0 || n > 100,
      ) ||
      !["公開", "暫退", "退出", "簽約"].includes(l.state) ||
      l.history.some(
        (p, i) =>
          !validDate(p.start) ||
          !validDate(p.end) ||
          !w.companies[p.company] ||
          p.start < w.companies[p.company].foundedOn ||
          p.end > w.gameDate ||
          p.start >= p.end ||
          age(t.birth, p.start) < 12 ||
          (p.reason === exits[3] && p.end !== plusMonths(p.start, 36)) ||
          !exits.includes(p.reason) ||
          (i && p.start < l.history[i - 1].end),
      ) ||
      [0, 1, 2, 3, 4].some((i) => {
        const a = l.estimates[i];
        return (
          !a ||
          a.length !== 2 ||
          a[0] > a[1] ||
          a.some((n) => !Number.isInteger(n) || n < 0 || n > 100)
        );
      })
    )
      throw Error("自由市場履歷無效");
    linked.add(id);
  }
}
export const midpoint = ([a, b]: number[]) => (a + b) / 2;
export const strengthEstimate = (ranges: Lead["estimates"]) =>
  [0, 1, 2, 3].reduce((s, i) => s + midpoint(ranges[i]) / 4, 0);
export function cooldown(w: World, l: Lead) {
  const p = w.recruitment!.events.find((e) => e.id === l.event)?.process,
    a = p?.entries[l.talent];
  if (a?.lost || a?.offer?.reply === "接受") return undefined;
  return p?.closed
    ? plusDays(p.closed, !a?.pass ? 90 : a.offer?.reply === "拒絕" ? 60 : 30)
    : l.coolUntil;
}
export function availableMarket(
  w: World,
  id: string,
  company = w.playerCompanyId,
) {
  const r = w.recruitment!,
    l = r.market?.entries[id],
    t = r.candidates[id];
  return (
    l?.state === "公開" &&
    age(t.birth, w.gameDate) >= 12 &&
    age(t.birth, w.gameDate) < 20 &&
    !isTaken(w, id) &&
    !seats(w, id).has(company) &&
    !w.intake!.reports.some(
      (x) =>
        x.company === company &&
        x.talent === id &&
        (cooldown(w, x) ?? "") > w.gameDate,
    )
  );
}
export function contact(
  w: World,
  id: string,
  company = w.playerCompanyId,
  auto = false,
) {
  if (
    !Object.hasOwn(w.recruitment!.market!.entries, id) ||
    !availableMarket(w, id, company)
  )
    throw Error("邀約資格已變更");
  const r = w.recruitment!,
    t = r.candidates[id],
    m = r.market!,
    l = m.entries[id],
    c = w.companies[company];
  const { score } = appeal(w, company);
  const chance = Math.min(
    97,
    44 +
      l.drive * 0.32 +
      t.support * 3 +
      tier(w, c) * 2 +
      score * 0.1 -
      (l.history.at(-1)?.company === company ? 12 : 0),
  );
  const lead: Lead = {
    id: "lead-market-" + ++m.serial,
    company,
    talent: t.id,
    source: marketChannel,
    date: w.gameDate,
    until: plusDays(w.gameDate, 6),
    method: marketChannel,
    estimates: structuredClone(l.estimates),
    description: "",
    motives: [],
    chance,
    status: "待處理",
  };
  invite(w, lead, auto);
  w.intake!.reports.push(lead);
}

export function protectedTrial(w: World, id: string) {
  return w.recruitment!.events.some(
    (e) =>
      e.source === marketChannel &&
      e.companyId === w.playerCompanyId &&
      e.candidateIds?.[0] === id &&
      e.process?.days &&
      w.gameDate <= plusDays(e.process.days[0].date, 8) &&
      !e.process.closed,
  );
}
export function resolveExit(w: World, t: Talent, l: Listing, reason: Reason) {
  const [enter, pause] = [
    [65, 25],
    [80, 15],
    [35, 40],
    [60, 25],
    [85, 10],
  ][exits.indexOf(reason)];
  const score =
    (l.drive - 70) / 6 +
    (l.health - 75) / 8 +
    (t.support - 2) * 2 +
    (16 - age(t.birth, w.gameDate)) * 2 +
    (traits(w, t).team ? 2 : -2);
  const n = draw(w, t.id + l.since + "去向")(1, 100);
  return age(t.birth, w.gameDate) >= 20
    ? "退出"
    : n <= enter + score
      ? "公開"
      : n <= enter + pause + score * 0.5
        ? "暫退"
        : "退出";
}
// Also used on load for legacy active contracts past the birthday.
// Keep the person and original signing evidence. No termination payment.
export function retireTrainees(w: World) {
  let contracts = w.contracts;
  for (const c of Object.values(w.contracts)) {
    if (c.status !== "active" || c.kind !== "trainee") continue;
    const p = w.people[c.personId];
    if (p.debutOn) continue;
    const endOn = plusMonths(p.birthDate, 240);
    if (endOn > w.gameDate) continue;
    if (contracts === w.contracts) contracts = { ...contracts };
    contracts[c.id] = { ...c, status: "ended", endOn };
  }
  return contracts;
}
export function marketDay(w: World) {
  const r = w.recruitment!,
    today = w.gameDate;
  if (!r.market || r.market.last === today) return;
  const m = (r.market = {
    ...r.market,
    last: today,
    entries: { ...r.market.entries },
  });
  for (const [id, old] of Object.entries(m.entries)) {
    const t = r.candidates[id];
    if (old.state === "退出") continue;
    const years = age(t.birth, today);
    if (years >= 20) {
      m.entries[id] = { ...old, state: "退出" };
      for (const l of w.intake!.reports.filter(
        (l) => l.talent === id && l.source === marketChannel,
      )) {
        const ev = r.events.find((e) => e.id === l.event);
        if (ev?.process && !ev.process.closed) {
          const e = structuredClone(ev),
            p = e.process!;
          p.entries[id].lost = today;
          p.closed = today;
          delete p.active;
          r.events = r.events.map((x) => (x === ev ? e : x));
          for (const a of w.clock!.agenda)
            if (a.id.startsWith(e.id + ":") && !a.outcome) a.outcome = "已完成";
        } else if (l.status === "待回覆" || l.status === "待安排")
          l.status = "已失效";
        else continue;
        if (l.company === w.playerCompanyId)
          agenda(
            w,
            marketChannel,
            l.id,
            t.legal + " 已滿 20 歲，退出自由市場",
            3,
          );
      }
      continue;
    }
    if (old.state === "簽約" || !today.endsWith("-01") || seats(w, id).size)
      continue;
    const int = draw(w, id + today + "流動"),
      l = (m.entries[id] = { ...old });
    const failures = r.events.filter(
      (e) =>
        e.source === marketChannel && e.process?.entries[id]?.pass === false,
    ).length;
    l.drive = clamp(l.drive + int(-3, 2));
    l.health = clamp(l.health + int(-4, 4));
    const risk =
      months(l.since, today) * 0.22 +
      Math.max(0, years - 16) +
      failures +
      (100 - l.drive) / 20;
    if (l.state === "暫退") {
      if (int(1, 100) < (l.drive + l.health) / 10 + t.support * 2)
        l.state = "公開";
    } else if (int(1, 100) <= risk)
      l.state = int(1, 100) < 30 ? "退出" : "暫退";
  }
}
export function marketWeek(w: World) {
  const r = w.recruitment!,
    m = r.market;
  if (!m) return;
  const pool = Object.keys(m.entries).filter(
    (id) => m.entries[id].state === "公開",
  );
  if (!pool.length) return;
  const auto = m.auto;
  if (auto && r.supervisor !== undefined)
    for (const id of pool) {
      const t = r.candidates[id];
      if (
        (auto.gender === "不限" || auto.gender === t.identity.gender) &&
        strengthEstimate(m.entries[id].estimates) >= auto.minimum &&
        availableMarket(w, id)
      )
        contact(w, id, w.playerCompanyId, true);
    }
  const staff = new Map<string, number>();
  for (const c of Object.values(w.contracts))
    if (c.kind === "staff" && c.status === "active")
      staff.set(c.companyId, (staff.get(c.companyId) ?? 0) + 1);
  const counts = new Map<string, number>();
  for (const c of Object.values(w.contracts))
    if (c.kind === "trainee" && c.status === "active")
      counts.set(c.companyId, (counts.get(c.companyId) ?? 0) + 1);
  for (const c of Object.values(w.companies)) {
    if (c.id === w.playerCompanyId || (c.cashKRW ?? 0) <= 1e9) continue;
    const int = draw(w, c.id + w.gameDate + "市場"),
      capacity =
        5 +
        (staff.get(c.id) ?? 0) +
        2 * (c.operations?.facilities?.length ?? 0);
    const need = 1 - (counts.get(c.id) ?? 0) / capacity;
    if (int(1, 10000) > need * 550) continue;
    const preference = c.name.startsWith("S&K")
      ? [5, 0]
      : c.name.startsWith("VANTA")
        ? [2, 4, 3, 6]
        : c.name.startsWith("SOLIS")
          ? [1, 4]
          : c.name.startsWith("AURA")
            ? [3, 1, 6]
            : [draw(w, c.id + "偏好")(0, 5)];
    let best = "",
      top = -Infinity;
    for (const id of pool) {
      if (!availableMarket(w, id, c.id) || seats(w, id).size >= 3) continue;
      const l = m.entries[id],
        t = r.candidates[id];
      const estimates = [0, 1, 2, 3, 4].map((j) => midpoint(l.estimates[j]));
      estimates.push(
        talentLooks(w, t).actual,
        t.creation == null
          ? 40
          : midpoint(estimate(t.creation, undefined, int(0, 100) / 100)),
      );
      const teamFit = c.name.startsWith("SOLIS")
        ? (traits(w, t).team ? 5 : -5) + int(-5, 5)
        : 0;
      const score =
        teamFit +
        strengthEstimate(l.estimates) +
        preference.reduce((a, i) => a + estimates[i] / preference.length, 0) +
        int(-20, 20);
      if (score > top) {
        best = id;
        top = score;
      }
    }
    if (best) contact(w, best, c.id, true);
  }
}

export function isTaken(w: World, id: string) {
  return (
    !!w.people[id as keyof World["people"]] &&
    (!w.recruitment?.market?.entries[id] ||
      w.recruitment.market.entries[id].state === "簽約" ||
      w.recruitment.market.entries[id].state === "退出")
  );
}
export function markSigned(
  w: World,
  e: import("./recruitment").Audition,
  t: Talent,
) {
  const r = w.recruitment!,
    m = r.market,
    l = m?.entries[t.id];
  if (!m || !l) return;
  if (e.source !== marketChannel || l.state !== "公開")
    throw Error("市場資格已變更");
  const prior = w.people[t.id];
  if (prior) {
    const c = Object.values(w.contracts).find((c) => c.personId === t.id)!;
    if (c.status !== "ended") throw Error("合約仍有效");
    w.contracts = { ...w.contracts };
    delete w.contracts[c.id];
  }
  r.market = {
    ...m,
    entries: { ...m.entries, [t.id]: { ...l, state: "簽約" } },
  };
  return prior;
}
// A weighted race between offers due together, before the ordinary acceptance roll.
export function rankOffers(w: World, events: Recruitment["events"]) {
  const scores = new Map<string, number>();
  for (const e of events) {
    if (e.source !== marketChannel || e.process?.closed) continue;
    const id = e.candidateIds![0],
      a = e.process!.entries[id];
    if (!a.offer || a.offer.due > w.gameDate || a.offer.reply || a.lost)
      continue;
    const interest = a.interest![e.process!.allowance! / 500000];
    scores.set(
      e.id,
      -Math.log(draw(w, e.id + id + "/選擇")(1, 100000) / 100001) /
        Math.exp(interest / 25),
    );
  }
  if (scores.size < 2) return events;
  const queue = events
    .filter((e) => scores.has(e.id))
    .sort((a, b) => scores.get(a.id)! - scores.get(b.id)!);
  return events.map((e) => (scores.has(e.id) ? queue.shift()! : e));
}
