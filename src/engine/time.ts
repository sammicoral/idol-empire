import { signingDeadline } from "./signingDeadline";
import { interrupted } from "./audition";
import { recruitmentDay } from "./recruitment";
import {
  ageReminders,
  officeDraft,
  closeWeek,
  own,
  validateOffice,
  type Schedule,
} from "./office";
import { npcSchedule } from "./npc";
import { archiveFinance, financeDraft, settlement } from "./finance";
import type { World } from "./model";
import { daysBetween, plusDays, validDate, weekday } from "./calendar";

export interface Appointment extends Schedule {
  id: string;
  date: string;
  title: string;
  level: 1 | 2 | 3 | 4;
  important?: boolean;
  completed?: boolean;
}
export type Reminder = {
  personId: keyof World["people"];
  date: string;
  days: number;
};
export interface Clock {
  start: string;
  target?: string;
  signingTarget?: string;
  // Presentation only. Never used as the destination of a new command.
  interruptedTo?: string;
  // A saved partial day is inside the agenda. All opening hooks have run.
  phase: "opening" | "agenda";
  pending?: string;
  agenda: Appointment[];
  reminders: Reminder[];
}
export const initialClock = (start: string): Clock => ({
  start,
  phase: "opening",
  agenda: [],
  reminders: [],
});
export type Advance = "day" | "week";
export function destination(w: World, advance: Advance) {
  if (advance !== "day" && advance !== "week") throw Error("不支援此推進方式");
  return plusDays(w.gameDate, advance === "day" ? 1 : 7 - weekday(w.gameDate));
}
export function hasLongTarget(w: World) {
  return !!w.clock?.target && daysBetween(w.gameDate, w.clock.target) > 7;
}
export function checkClock(w: World) {
  const c = w.clock;
  validateOffice(w);
  if (
    !validDate(w.gameDate) ||
    !Number.isSafeInteger(w.weekIndex) ||
    w.weekIndex < 0
  )
    throw Error("日期無效");
  if (
    w.saveRevision !== undefined &&
    (!Number.isSafeInteger(w.saveRevision) || w.saveRevision < 0)
  )
    throw Error("存檔修訂無效");
  if (!c) return;
  const ids = new Set<string>();
  if (
    !validDate(c.start) ||
    c.start > w.gameDate ||
    w.weekIndex !==
      Math.floor((daysBetween(c.start, w.gameDate) + weekday(c.start)) / 7) ||
    !["opening", "agenda"].includes(c.phase) ||
    !Array.isArray(c.agenda) ||
    !Array.isArray(c.reminders) ||
    (c.signingTarget !== undefined &&
      (!validDate(c.signingTarget) ||
        c.signingTarget < w.gameDate ||
        c.signingTarget > destination(w, "week") ||
        c.target ||
        !signingDeadline(w))) ||
    (c.interruptedTo !== undefined &&
      (!validDate(c.interruptedTo) || c.interruptedTo <= w.gameDate)) ||
    (c.target !== undefined &&
      (!validDate(c.target) || c.target <= w.gameDate)) ||
    (c.phase === "agenda" &&
      !c.pending &&
      !c.agenda.some(
        (a) => a.level === 1 && a.completed && a.date === w.gameDate,
      )) ||
    (c.pending !== undefined &&
      (c.phase !== "agenda" ||
        !c.agenda.some(
          (a) =>
            own(w, a) &&
            !a.outcome &&
            a.id === c.pending &&
            a.level === 1 &&
            !a.completed &&
            a.date === w.gameDate,
        )))
  )
    throw Error("時間進度異常");
  for (const a of c.agenda) {
    if (
      !a.id ||
      ids.has(a.id) ||
      !validDate(a.date) ||
      ![1, 2, 3, 4].includes(a.level) ||
      !a.title ||
      (a.actions &&
        (!Array.isArray(a.actions) ||
          a.level !== 2 ||
          a.actions.some((x) => !["已完成", "已拒絕"].includes(x)))) ||
      (a.outcome && !["已完成", "未執行", "取消"].includes(a.outcome)) ||
      (a.end !== undefined && (!validDate(a.end) || a.end < a.date)) ||
      (a.deadline !== undefined &&
        (!validDate(a.deadline) || a.deadline < a.date)) ||
      (a.repeat &&
        (!Number.isSafeInteger(a.repeat.everyWeeks) ||
          a.repeat.everyWeeks < 1 ||
          a.level !== 4 ||
          !["備忘", "規劃"].includes(a.source ?? "") ||
          (a.repeat.until &&
            (!validDate(a.repeat.until) || a.repeat.until < a.date)))) ||
      (a.response &&
        (a.level !== 2 ||
          !a.actions?.includes(a.response.value) ||
          !validDate(a.response.date) ||
          a.response.date < a.date ||
          a.response.date > w.gameDate ||
          (a.deadline && a.response.date > a.deadline))) ||
      (!a.completed && !a.outcome && own(w, a) && a.date < w.gameDate)
    )
      throw Error("行程資料異常");
    ids.add(a.id);
  }
  for (const r of c.reminders)
    if (
      !w.people[r.personId] ||
      !validDate(r.date) ||
      r.date > w.gameDate ||
      ![180, 90, 30].includes(r.days)
    )
      throw Error("提醒資料異常");
}
type Period = "day" | "week" | "month" | "quarter" | "year";
export type Step = `${Period}:${"start" | "end"}` | "appointment";
export type Hook = (w: World, step: Step, item?: Appointment) => void;

// Isolate all mutable accounting data without cloning the catalogue.
export function begin(w: World, advance?: Advance) {
  const clock = structuredClone(w.clock ?? initialClock(w.gameDate));
  if (advance !== undefined) {
    if (interrupted(w)) throw Error("請先處理選秀報告或試鏡");
    if (clock.pending || clock.target || clock.signingTarget)
      throw Error("請先完成原有進度");
    delete clock.interruptedTo;
    clock.target = destination(w, advance);
  }
  if (!clock.target) throw Error("沒有待續進度");
  const copy = {
    ...w,
    clock,
    companies: structuredClone(w.companies),
    npc: structuredClone(w.npc),
    finance: financeDraft(w),
    office: officeDraft(w),
  };
  checkClock(copy);
  if (w.finance && !w.finance.accounts[w.playerCompanyId].obligations)
    archiveFinance(copy);
  // Legacy continuations may finish the current day, never replay its opening.
  if (hasLongTarget(copy)) clock.target = destination(copy, "day");
  return copy;
}
export function resolveDecision(w: World, id: string) {
  const next = { ...w, clock: structuredClone(w.clock!) },
    c = next.clock;
  if (!id || c.pending !== id) throw Error("決策狀態已變更");
  c.agenda.find((a) => a.id === id)!.completed = true;
  delete c.pending;
  delete c.target;
  delete c.interruptedTo;
  return next;
}
export function runner(w: ReturnType<typeof begin>, hook?: Hook) {
  const c = w.clock;
  let settle = settlement(w);
  let review = npcSchedule(w);
  const due = new Map<string, Reminder[]>();
  const sent = new Set(c.reminders.map((r) => r.personId + ":" + r.days));
  function indexReminders() {
    due.clear();
    for (const contract of Object.values(w.contracts)) {
      for (const reminder of ageReminders(w, contract)) {
        const list = due.get(reminder.date) ?? [];
        list.push(reminder);
        due.set(reminder.date, list);
      }
    }
  }
  indexReminders();
  function remind() {
    for (const r of due.get(w.gameDate) ?? []) {
      const key = r.personId + ":" + r.days;
      if (!sent.has(key)) {
        sent.add(key);
        c.reminders.push(r);
      }
    }
  }
  function interrupt() {
    if (
      c.target &&
      c.target > w.gameDate &&
      (c.pending || w.recruitment?.events.some((e) => e.process?.popup))
    )
      c.interruptedTo = c.target;
    delete c.target;
    return "blocked" as const;
  }
  function pauseSigning() {
    if (!c.target || !signingDeadline(w)) return false;
    // A reply batch already ends the advance, even on the same deadline.
    c.signingTarget = w.recruitment?.events.some(
      (e) =>
        e.process?.repliesOn === w.gameDate ||
        (e.source &&
          e.companyId === w.playerCompanyId &&
          e.process?.result === w.gameDate),
    )
      ? w.gameDate
      : c.target;
    delete c.target;
    return true;
  }
  return function batch(limit: number, stop = false) {
    if (c.pending || (c.phase === "opening" && interrupted(w)))
      return interrupt();
    for (let i = 0; i < limit && c.target; i++) {
      if (stop && c.phase === "opening") {
        delete c.target;
        return "stopped";
      }
      if (i === 0 && pauseSigning()) return "done";
      const d = w.gameDate,
        next = plusDays(d, 1),
        dow = weekday(d),
        m = Number(d.slice(5, 7));
      if (c.phase === "opening") {
        if (d.endsWith("-01")) {
          if (m === 1) hook?.(w, "year:start");
          if (m % 3 === 1) hook?.(w, "quarter:start");
          hook?.(w, "month:start");
        }
        if (dow === 0) hook?.(w, "week:start");
        settle("open");
        hook?.(w, "day:start");
        remind();
        c.phase = "agenda";
      }
      for (const a of c.agenda) {
        if (!own(w, a) || a.outcome || a.completed || a.date !== d) continue;
        if (a.level === 1) {
          c.pending = a.id;
          return interrupt();
        }
        if (!a.response && a.source !== "備忘" && a.source !== "規劃")
          hook?.(w, "appointment", a);
        a.completed = true;
      }
      settle("close");
      const warning = c.agenda.find(
        (a) =>
          own(w, a) && a.id === "payment:" + d && !a.completed && !a.outcome,
      );
      if (warning) {
        c.pending = warning.id;
        return interrupt();
      }
      review();
      hook?.(w, "day:end");
      if (dow === 6) {
        hook?.(w, "week:end");
        closeWeek(w);
        w.weekIndex++;
      }
      if (next.endsWith("-01")) {
        hook?.(w, "month:end");
        if (m % 3 === 0) hook?.(w, "quarter:end");
        if (m === 12) hook?.(w, "year:end");
      }
      w.gameDate = next;
      const prior = w.contracts;
      recruitmentDay(w);
      if (prior !== w.contracts) {
        settle = settlement(w);
        review = npcSchedule(w);
        indexReminders();
      }
      if (next.endsWith("-01")) archiveFinance(w);
      c.phase = "opening";
      remind();
      if (!interrupted(w) && pauseSigning()) return "done";
      if (
        w.recruitment?.events.some(
          (e) =>
            e.source &&
            e.companyId === w.playerCompanyId &&
            e.process?.result === next,
        )
      )
        delete c.target;
      if (
        next === c.target ||
        w.recruitment?.events.some((e) => e.process?.repliesOn === next)
      )
        delete c.target;
      if (interrupted(w) && c.target) return interrupt();
    }
    return c.target ? "running" : "done";
  };
}
