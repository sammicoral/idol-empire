import type { World } from "./model";
import type { Appointment } from "./time";
import { plusDays, plusMonths, weekday, validDate } from "./calendar";

export type Response = "已完成" | "已拒絕";
export type TaskStatus = Response | "待處理" | "已逾期" | "已取消";
export type Schedule = {
  companyId?: World["playerCompanyId"];
  kind?: string;
  personId?: keyof World["people"];
  groupId?: keyof World["groups"];
  resources?: string[];
  end?: string;
  slot?: "上午" | "下午" | "晚間" | "全天";
  repeat?: { everyWeeks: number; until?: string };
  priority?: number;
  requires?: string[];
  source?: "系統" | "備忘" | "規劃" | "部門";
  management?: "親自管理" | "需要批准" | "完全委派";
  outcome?: "已完成" | "取消" | "未執行";
  reason?: string;
  deadline?: string;
  // Only explicit, consequence-free requests may be acknowledged here.
  actions?: Response[];
  response?: { value: Response; date: string };
};
export type Weekly = {
  number: number;
  start: string;
  end: string;
  partial: boolean;
  opening: number;
  closing: number;
  income: number;
  expense: number;
  net: number;
  unpaid: number;
  events: string[];
  activities: string[];
  followUp: string[];
};
export type Office = { since: string; reports: Weekly[] };
export function own(w: World, a: Appointment) {
  return !a.companyId || a.companyId === w.playerCompanyId;
}
export function ageReminders(
  w: World,
  c: World["contracts"][keyof World["contracts"]],
) {
  if (
    c.companyId !== w.playerCompanyId ||
    c.kind !== "trainee" ||
    c.status !== "active"
  )
    return [];
  const personId = c.personId,
    birthday = plusMonths(w.people[personId].birthDate, 240);
  return [180, 90, 30]
    .map((days) => ({ date: plusDays(birthday, -days), days, personId }))
    .filter((r) => r.date >= c.startOn && (!c.endOn || r.date <= c.endOn));
}
export function taskStatus(a: Appointment, date: string): TaskStatus {
  if (a.outcome === "取消") return "已取消";
  if (a.response) return a.response.value;
  if ((a.level === 1 && a.completed) || a.outcome === "已完成") return "已完成";
  if (a.outcome === "未執行" || (a.deadline && date > a.deadline))
    return "已逾期";
  return "待處理";
}
export function answer(w: World, id: string, value: Response): World {
  const a = w.clock?.agenda.find((x) => x.id === id);
  if (
    !a ||
    !own(w, a) ||
    w.clock?.target ||
    a.level !== 2 ||
    a.date > w.gameDate ||
    taskStatus(a, w.gameDate) !== "待處理" ||
    !a.actions?.includes(value)
  )
    throw Error("目前無法處理此事項");
  return {
    ...w,
    clock: {
      ...w.clock!,
      agenda: w.clock!.agenda.map((x) =>
        x === a ? { ...a, response: { value, date: w.gameDate } } : x,
      ),
    },
  };
}
export function officeDraft(w: World): Office {
  return {
    since: w.office?.since ?? w.gameDate,
    reports: w.office?.reports.slice() ?? [],
  };
}
// Called after Saturday settlement, before advancing the date or archiving.
export function closeWeek(w: World) {
  const { office, clock, finance, gameDate: end } = w;
  if (
    !office ||
    !clock ||
    !finance ||
    weekday(end) !== 6 ||
    office.reports.at(-1)?.end === end
  )
    return;
  const sunday = plusDays(end, -6),
    start = sunday < office.since ? office.since : sunday;
  const inWeek = (d: string) => d >= start && d <= end;
  const account = finance.accounts[w.playerCompanyId];
  let income = 0,
    expense = 0,
    unpaid = 0;
  for (const x of account.rows) {
    if (!inWeek(x.date) || x.due) continue;
    if (x.direction === "收入") income += x.amount;
    else expense += x.amount;
  }
  for (const x of account.obligations ?? [])
    if (inWeek(x.date) && x.status === "未付款") unpaid += x.amount;
  const net = income - expense,
    closing = w.companies[w.playerCompanyId].cashKRW!;
  const events: string[] = [],
    activities: string[] = [],
    followUp: string[] = [];
  for (const a of clock.agenda) {
    if (!own(w, a) || a.outcome === "取消" || a.date > end) continue;
    if (inWeek(a.date) && a.level <= 3) events.push(a.title);
    if (a.response && inWeek(a.response.date))
      activities.push(a.response.value + " · " + a.title);
    else if (a.level === 1 && a.completed && inWeek(a.date))
      activities.push("已確認 · " + a.title);
    else if (
      a.outcome === "已完成" &&
      inWeek(a.end ?? a.date) &&
      a.source !== "備忘" &&
      a.source !== "規劃"
    )
      activities.push(a.title);
    if (a.level === 2 && taskStatus(a, end) === "待處理")
      followUp.push(a.title + (a.deadline ? " · " + a.deadline : ""));
  }
  const contracts = Object.values(w.contracts).filter(
    (c) => c.companyId === w.playerCompanyId && c.status === "active",
  );
  const roster = new Set(contracts.map((c) => c.personId));
  for (const r of clock.reminders)
    if (roster.has(r.personId) && inWeek(r.date))
      events.push(
        w.people[r.personId].legalName + " 距離 20 歲還有 " + r.days + " 天",
      );
  for (const c of contracts)
    if (c.endOn && inWeek(c.endOn))
      events.push(w.people[c.personId].legalName + " 合約到期");
  if (unpaid) followUp.push("請查看財務總覽的未付款項");
  office.reports.push({
    number: w.weekIndex + 1,
    start,
    end,
    partial: start !== sunday,
    opening: closing - net,
    closing,
    income,
    expense,
    net,
    unpaid,
    events,
    activities,
    followUp,
  });
}
export function validateOffice(w: World) {
  if (!w.office) return;
  const { since, reports } = w.office;
  if (!validDate(since) || since > w.gameDate || !Array.isArray(reports))
    throw Error("辦公室日期異常");
  let last = "";
  for (const r of reports) {
    if (
      !validDate(r.start) ||
      !validDate(r.end) ||
      weekday(r.end) !== 6 ||
      r.end >= w.gameDate ||
      r.start <= last ||
      r.start < since ||
      r.start > r.end ||
      r.start !== (r.partial ? since : plusDays(r.end, -6)) ||
      r.net !== r.income - r.expense ||
      r.opening + r.net !== r.closing ||
      ![r.income, r.expense, r.opening, r.closing, r.unpaid].every(
        (n) => Number.isSafeInteger(n) && n >= 0,
      ) ||
      ![r.events, r.activities, r.followUp].every(
        (xs) => Array.isArray(xs) && xs.every((x) => typeof x === "string"),
      )
    )
      throw Error("營運週報異常");
    last = r.end;
  }
}
