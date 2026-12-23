import type { World } from "./model";
import {
  daysBetween,
  plusDays,
  plusMonths,
  validDate,
  weekday,
} from "./calendar";

export interface Appointment {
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
export type Advance = "day" | "week" | "month" | "next" | { date: string };
export function nextDate(w: World) {
  return w.clock?.agenda
    .filter(
      (a) =>
        !a.completed && (a.important || a.level === 1) && a.date > w.gameDate,
    )
    .map((a) => a.date)
    .sort()[0];
}
export function dateRange(today: string) {
  return { min: plusDays(today, 1), max: plusMonths(today, 1) };
}
export function destination(w: World, advance: Advance) {
  const d = w.gameDate;
  if (typeof advance === "object") {
    const { min, max } = dateRange(d);
    if (!validDate(advance.date) || advance.date < min || advance.date > max)
      throw Error(`請選擇 ${min} 至 ${max} 的日期。`);
    return advance.date;
  }
  const target =
    advance === "next"
      ? nextDate(w)
      : advance === "month"
        ? plusMonths(d, 1)
        : plusDays(d, advance === "day" ? 1 : 7 - weekday(d));
  if (!target || !validDate(target) || target <= d)
    throw Error("請選擇有效的未來日期");
  return target;
}
export function checkClock(w: World) {
  const c = w.clock;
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
    (c.target !== undefined &&
      (!validDate(c.target) || c.target <= w.gameDate)) ||
    (c.phase === "agenda" &&
      (!c.target ||
        (!c.pending &&
          !c.agenda.some(
            (a) => a.level === 1 && a.completed && a.date === w.gameDate,
          )))) ||
    (c.pending !== undefined &&
      (c.phase !== "agenda" ||
        !c.agenda.some(
          (a) =>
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
      (!a.completed && a.date < w.gameDate)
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

// Only the timeline changes in this release. Historical tables remain shared.
export function begin(w: World, advance?: Advance) {
  const clock = structuredClone(w.clock ?? initialClock(w.gameDate));
  if (advance) {
    if (clock.target) throw Error("請先完成原有進度");
    clock.target = destination(w, advance);
  }
  if (!clock.target) throw Error("沒有待續進度");
  const copy = { ...w, clock };
  checkClock(copy);
  return copy;
}
export function resolveDecision(w: World, id: string) {
  const next = begin(w),
    c = next.clock;
  if (!id || c.pending !== id) throw Error("決策狀態已變更");
  c.agenda.find((a) => a.id === id)!.completed = true;
  delete c.pending;
  return next;
}
export function runner(w: ReturnType<typeof begin>, hook?: Hook) {
  const c = w.clock;
  const due = new Map<string, Reminder[]>();
  const sent = new Set(c.reminders.map((r) => r.personId + ":" + r.days));
  for (const contract of Object.values(w.contracts)) {
    if (
      contract.companyId !== w.playerCompanyId ||
      contract.kind !== "trainee" ||
      contract.status !== "active"
    )
      continue;
    const personId = contract.personId,
      birthday = plusMonths(w.people[personId].birthDate, 240);
    for (const days of [180, 90, 30]) {
      const date = plusDays(birthday, -days);
      const list = due.get(date) ?? [];
      list.push({ personId, date, days });
      due.set(date, list);
    }
  }
  function remind() {
    for (const r of due.get(w.gameDate) ?? []) {
      const key = r.personId + ":" + r.days;
      if (!sent.has(key)) {
        sent.add(key);
        c.reminders.push(r);
      }
    }
  }
  return function batch(limit: number, stop = false) {
    if (c.pending) return "blocked";
    for (let i = 0; i < limit && c.target; i++) {
      if (stop && c.phase === "opening") {
        delete c.target;
        return "stopped";
      }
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
        hook?.(w, "day:start");
        remind();
        c.phase = "agenda";
      }
      for (const a of c.agenda) {
        if (a.completed || a.date !== d) continue;
        if (a.level === 1) {
          c.pending = a.id;
          return "blocked";
        }
        hook?.(w, "appointment", a);
        a.completed = true;
      }
      hook?.(w, "day:end");
      if (dow === 6) {
        hook?.(w, "week:end");
        w.weekIndex++;
      }
      if (next.endsWith("-01")) {
        hook?.(w, "month:end");
        if (m % 3 === 0) hook?.(w, "quarter:end");
        if (m === 12) hook?.(w, "year:end");
      }
      w.gameDate = next;
      c.phase = "opening";
      remind();
      if (next === c.target) delete c.target;
    }
    return c.target ? "running" : "done";
  };
}
