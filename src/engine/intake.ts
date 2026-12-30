import type { World, Person } from "./model";
import type { Options, Talent, Audition } from "./recruitment";
import {
  screen,
  distribute,
  updateDays,
  draw,
  estimate,
  command,
} from "./audition";
import { age, plusDays, weekday } from "./calendar";
import { talentLooks } from "./physique";

import {
  marketChannel,
  marketWeek,
  contact,
  cooldown,
  isTaken,
} from "./market";
export type Channel = typeof marketChannel | "星探發掘" | "自主報名";
type Company = World["playerCompanyId"];
export type Lead = {
  id: string;
  company: Company;
  source: Channel;
  talent: Talent["id"];
  date: string;
  until: string;
  method: string;
  estimates: Record<number, [number, number]>;
  description: string;
  residence?: string;
  discovery?: {
    id: string;
    name: string;
    region: Scout["region"];
    place: string;
  };
  works?: Partial<Record<number, string>>;
  reaction?: string;
  refusal?: string;
  motives: string[];
  chance: number;
  status:
    | "待處理"
    | "待回覆"
    | "待安排"
    | "已安排"
    | "已到期"
    | "已放棄"
    | "拒絕試鏡"
    | "另簽他社"
    | "已失效";
  auto?: boolean;
  reply?: string;
  coolUntil?: string;
  event?: string;
};
export type Scout = {
  person: Person["id"];
  ability: number;
  region: Options["region"];
  gender: Options["gender"];
  paused: boolean;
  company: Company;
};
export type Intake = {
  reports: Lead[];
  scouts: Scout[];
  last?: string;
  auto?: { gender: Options["gender"]; focus: Options["focus"] };
  alerts: { title: string; page: string; count: number }[];
  serial: number;
};
export type Input =
  | { op: "market"; ids: string[] }
  | { op: "marketAuto"; value: import("./market").Market["auto"] }
  | { op: "invite" | "drop"; ids: string[] }
  | {
      op: "schedule";
      id: string;
      days?: number;
      personal: boolean;
      accompany?: boolean;
    }
  | { op: "seen" }
  | { op: "auto"; value: Intake["auto"] }
  | {
      op: "hire" | "fire" | "assign";
      id: string;
      region?: Options["region"];
      gender?: Options["gender"];
      paused?: boolean;
    };
export const newIntake = (): Intake => ({
  reports: [],
  scouts: [],
  alerts: [],
  serial: 0,
});
export const talentById = (w: World, id: string) =>
  w.recruitment!.candidates[id] ?? w.recruitment!.pool.find((t) => t.id === id);
export function lockLead(w: World) {
  return w.intake?.reports.find(
    (l) => l.company === w.playerCompanyId && l.status === "待安排",
  );
}
export function notify(
  w: World,
  source: Channel,
  title: string,
  page: string = source,
) {
  const list = w.intake!.alerts;
  const item = list.find((a) => a.title === title);
  if (item) item.count++;
  else list.push({ title, page, count: 1 });
}
export function agenda(
  w: World,
  source: Channel,
  key: string,
  title: string,
  level: 2 | 3 | 4,
  deadline?: string,
) {
  const id = "intake:" + source + ":" + key;
  if (!w.clock!.agenda.some((a) => a.id === id))
    w.clock!.agenda.push({
      id,
      title,
      level,
      deadline,
      date: w.gameDate,
      companyId: w.playerCompanyId,
      kind: "招募",
      source: "系統",
    });
}
const live = (l: Lead) =>
  l.status === "待處理" || l.status === "待回覆" || l.status === "待安排";
export function seats(w: World, id: string) {
  const companies = new Set(
    w
      .recruitment!.events.filter(
        (e) => !e.process?.closed && e.candidateIds?.includes(id) && !e.legacy,
      )
      .map((e) => e.companyId),
  );
  for (const l of w.intake?.reports ?? [])
    if (l.talent === id && (l.status === "待安排" || l.status === "待回覆"))
      companies.add(l.company);
  return companies;
}
export function canInvite(w: World, l: Lead) {
  const taken = seats(w, l.talent);
  return (
    l.status === "待處理" &&
    l.until >= w.gameDate &&
    !isTaken(w, l.talent) &&
    (taken.size < 3 ||
      (l.source === marketChannel && l.company === w.playerCompanyId)) &&
    !taken.has(l.company)
  );
}
export function invite(w: World, l: Lead, auto = false) {
  if (!canInvite(w, l)) throw Error("邀請資格已變更");
  l.status = "待回覆";
  l.reply = plusDays(w.gameDate, 1);
  l.auto = auto;
}
function arrange(
  w: World,
  l: Lead,
  days: number,
  personal: boolean,
  accompany = false,
) {
  if (
    l.status !== "待安排" ||
    !Number.isInteger(days) ||
    days < 1 ||
    days > 7 ||
    isTaken(w, l.talent)
  )
    throw Error("試鏡安排無效");
  const r = w.recruitment!,
    t = talentById(w, l.talent)!;
  const id = "direct:" + l.company + ":" + l.id;
  const date = plusDays(w.gameDate, days);
  const e: Audition = {
    id,
    source: l.source,
    companyId: l.company,
    name: l.source + " · " + t.legal,
    start: l.date,
    due: w.gameDate,
    fee: 0,
    size: "小型",
    region: t.residence === "韓國" ? "國內" : "海外",
    gender: t.identity.gender,
    focus: "不限",
    candidateIds: [t.id],
  };
  r.candidates = { ...r.candidates, [t.id]: t };
  r.pool = r.pool.filter((x) => x.id !== t.id);
  const p = (e.process = screen(w, r, e));
  delete p.popup;
  if (l.company !== w.playerCompanyId) {
    if (l.source === marketChannel) {
      const supervisor = Object.values(w.contracts).find(
        (c) => c.companyId === l.company && c.trainer && c.status === "active",
      );
      p.manager = supervisor
        ? w.people[supervisor.personId].profile?.skills[0]
        : undefined;
    } else delete p.manager;
    delete p.managerId;
  }
  if (accompany && personal && p.manager !== undefined) p.accompany = true;
  p.days = distribute([t.id], 1, date, personal ? [t.id] : []);
  p.end = plusDays(date, 1);
  p.entries[t.id].estimates = structuredClone(l.estimates);
  if (l.estimates[4]) p.entries[t.id].reviewBounds = { 4: l.estimates[4] };
  w.clock!.agenda.push({
    id: id + ":report",
    date: w.gameDate,
    companyId: l.company,
    kind: "招募",
    level: 2,
    title: e.name,
  });
  updateDays(w, e);
  r.events = [...r.events, e];
  l.status = "已安排";
  l.event = id;
  if (l.company === w.playerCompanyId)
    agenda(
      w,
      l.source,
      "scheduled:" + l.id,
      t.legal +
        "的試鏡已安排 · " +
        date.replaceAll("-", ".") +
        " " +
        (personal ? "親自" : "部門") +
        "試鏡 · " +
        (personal ? date : p.end).replaceAll("-", ".") +
        " 公布結果",
      l.auto ? 3 : 4,
    );
}
function finishTasks(w: World) {
  for (const a of w.clock!.agenda) {
    if (!a.id.startsWith("intake:") || a.level !== 2 || a.outcome) continue;
    const [, source, kind, date, lead] = a.id.split(":");
    if (
      !w.intake!.reports.some(
        (l) =>
          l.company === w.playerCompanyId &&
          l.source === source &&
          (kind === "batch"
            ? l.date === date && l.status === "待處理"
            : (!lead || l.id === lead) &&
              l.reply === date &&
              l.status === "待安排"),
      )
    )
      a.outcome = "已完成";
  }
}
export function intakeCommand(w: World, input: Input) {
  if (
    !w.intake ||
    w.clock?.pending ||
    w.clock?.target ||
    w.recruitment?.events.some((e) => e.process?.active)
  )
    throw Error("目前無法處理");
  const state = structuredClone(w.intake);
  const next = {
    ...w,
    clock: structuredClone(w.clock!),
    recruitment: { ...w.recruitment! },
    intake: state,
  };
  const owned = state.reports.filter((l) => l.company === w.playerCompanyId);
  if (input.op === "market" || input.op === "marketAuto") {
    const market = next.recruitment.market;
    if (!market) throw Error("市場尚未初始化");
    next.recruitment.market = { ...market };
    if (input.op === "marketAuto") {
      if (
        input.value &&
        (next.recruitment.supervisor === undefined ||
          !Number.isInteger(input.value.minimum) ||
          input.value.minimum < 0 ||
          input.value.minimum > 100)
      )
        throw Error("請確認主管及篩選條件");
      next.recruitment.market.auto = input.value;
    } else for (const id of input.ids) contact(next, id);
  } else if (input.op === "seen") state.alerts.shift();
  else if (input.op === "auto") {
    if (input.value && w.recruitment?.supervisor === undefined)
      throw Error("需要培育部門主管");
    state.auto = input.value;
  } else if (input.op === "schedule") {
    const l = owned.find((l) => l.id === input.id);
    if (!l) throw Error("無此報告");
    arrange(
      next,
      l,
      input.days ?? (input.personal ? 0 : draw(w, l.id + "/day")(1, 7)),
      input.personal,
      input.accompany,
    );
  } else if ("ids" in input) {
    for (const id of input.ids) {
      const l = owned.find((l) => l.id === id);
      if (!l || l.status !== "待處理") throw Error("報告已結束");
      if (input.op === "invite") invite(next, l);
      else {
        l.status = "已放棄";
        l.coolUntil = plusDays(w.gameDate, 90);
      }
    }
  } else manageScout(next, input);
  finishTasks(next);
  return next;
}
export function processIntake(w: World, opening = false) {
  if (!w.intake || !w.recruitment) return;
  w.intake = structuredClone(w.intake);
  w.recruitment = {
    ...w.recruitment,
    market: w.recruitment.market ? { ...w.recruitment.market } : undefined,
  };
  const date = w.gameDate,
    s = w.intake,
    r = w.recruitment;
  const byEvent = new Map(r.events.map((e) => [e.id, e]));
  for (const l of s.reports) {
    const own = l.company === w.playerCompanyId;
    const e = l.event ? byEvent.get(l.event) : undefined;
    if (e?.process?.closed && !l.coolUntil) {
      const a = e.process.entries[l.talent];
      if (a.offer?.reply !== "接受")
        l.coolUntil =
          l.source === marketChannel
            ? cooldown(w, l)
            : plusDays(e.process.closed, a.waived ? 90 : 180);
    }
    if (!live(l)) continue;
    if (isTaken(w, l.talent)) {
      l.status = "另簽他社";
      if (own)
        agenda(
          w,
          l.source,
          l.id,
          talentById(w, l.talent)!.legal +
            (l.source === marketChannel
              ? " 已與其他公司簽約，招募結束"
              : " 已簽約，招募結束"),
          3,
        );
    } else if (l.status === "待處理" && date > l.until) {
      l.status = "已到期";
      l.coolUntil = plusDays(date, 90);
    } else if (l.status === "待回覆" && l.reply === date) {
      if (
        (l.source === marketChannel && seats(w, l.talent).size > 3) ||
        draw(w, l.id + "/accept")(1, 10000) > l.chance * 100
      ) {
        l.status = "拒絕試鏡";
        const t = talentById(w, l.talent)!;
        const replies =
          l.source === marketChannel
            ? [
                "謝謝邀請，我想再考慮一下接下來的方向。",
                "這次先不參加試鏡，謝謝你們聯絡我。",
              ]
            : draw(w, t.id + "/idol")(0, 100) < 35
              ? [
                  "我還沒想過要當偶像，這次先不去了。",
                  "想過之後，覺得舞台可能不是我想走的路。",
                ]
              : t.support < 2
                ? [
                    "家裡還有些顧慮，暫時沒辦法參加。",
                    "和家人談過了，現在不太方便去試鏡。",
                  ]
                : l.chance < 55
                  ? [
                      "我還沒準備好參加正式試鏡，謝謝你們。",
                      "我想多練一段時間，這次就先婉拒了。",
                    ]
                  : [
                      "很謝謝你們邀請，我考慮後決定先不參加。",
                      "抱歉，這次沒辦法赴約，謝謝你們願意給我機會。",
                    ];
        l.refusal = replies[draw(w, l.id + "/reply")(0, 1)];
        l.coolUntil = plusDays(date, l.source === marketChannel ? 30 : 180);
        if (own)
          agenda(
            w,
            l.source,
            l.id,
            t.legal + "婉拒了試鏡邀約 · " + l.refusal,
            3,
          );
      } else {
        l.status = "待安排";
        if (l.auto) arrange(w, l, draw(w, l.id + "/day")(1, 7), false);
        else if (own) {
          agenda(
            w,
            l.source,
            "arrange:" + date + ":" + l.id,
            talentById(w, l.talent)!.legal +
              "接受了試鏡邀約，請於今日安排日期及執行方式",
            2,
            date,
          );
          notify(w, l.source, "試鏡邀請已接受");
        }
      }
    }
  }
  const ending = new Map<string, number>();
  for (const l of s.reports)
    if (
      l.company === w.playerCompanyId &&
      l.source === "自主報名" &&
      l.status === "待處理" &&
      l.until === date
    )
      ending.set(l.date, (ending.get(l.date) ?? 0) + 1);
  for (const [batch, count] of ending)
    agenda(
      w,
      "自主報名",
      "ending:" + batch,
      `自主報名將於今日到期，尚有 ${count} 位報名者未處理。`,
      3,
    );
  if (weekday(date) === 0 && s.last !== date) {
    s.last = date;
    receive(w, opening);
    if (!opening) marketWeek(w);
  }
  finishTasks(w);
}
import { manageScout } from "./scouts";
import { receive } from "./intakeSelection";

import { correctPayroll, initialScouts } from "./scouts";
export function initializeIntake(w: World) {
  if (w.intake) return;
  w.intake = newIntake();
  initialScouts(w);
  w.contracts = correctPayroll(w).contracts;
}
// Resolve competing processes on the same draft, before exposing results.
export function closeRivals(w: World) {
  const r = w.recruitment!;
  for (const original of r.events) {
    if (!original.process || original.process.closed) continue;
    const lost = Object.keys(original.process.entries).filter(
      (id) =>
        isTaken(w, id) &&
        !original.process!.entries[id].lost &&
        original.process!.entries[id].offer?.reply !== "接受" &&
        !original.process!.entries[id].waived &&
        original.process!.entries[id].pass !== false,
    );
    if (!lost.length) continue;
    const e = structuredClone(original),
      p = e.process!;
    for (const id of lost) {
      const a = p.entries[id];
      a.lost = w.gameDate;
      if (e.companyId === w.playerCompanyId)
        w.clock!.agenda.push({
          id: e.id + ":lost-" + id,
          companyId: e.companyId,
          date: w.gameDate,
          level: 3,
          kind: "招募",
          title:
            (e.source ?? e.name) +
            " · " +
            r.candidates[id].legal +
            " 已與其他公司簽約",
        });
    }
    if (
      Object.values(p.entries).every(
        (a) => a.lost || a.pass === false || a.waived || a.offer?.reply,
      )
    ) {
      p.closed = w.gameDate;
      delete p.popup;
      delete p.reviewDue;
      for (const a of w.clock!.agenda)
        if (a.id.startsWith(e.id + ":") && !a.outcome) a.outcome = "已完成";
    }
    r.events = r.events.map((x) => (x === original ? e : x));
  }
}
