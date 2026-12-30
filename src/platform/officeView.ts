import type { World } from "../engine/model";
import { ageReminders, own, taskStatus, type Response } from "../engine/office";
import { daysBetween, plusDays, validDate } from "../engine/calendar";
import { forecast, type report } from "../engine/finance";
import { generalNoticeDays } from "../data/balance/operations";
import { displayName } from "../engine/displayName";

export type Notice = {
  deadline?: string;
  id: string;
  date: string;
  title: string;
  category: string;
  level: 1 | 2 | 3 | 4;
  page: string;
};
export const labels = ["", "緊急事件", "待決策", "重要通知", "一般資訊"];
export type Item = {
  date: string;
  title: string;
  category: string;
  status: string;
  slot?: string;
  amount?: number;
  person?: string;
  group?: string;
  people?: string[];
  groups?: string[];
  page?: string;
  company: string;
};
export type Decide = (id: string, value: Response) => Promise<void>;
export function visibleNotices(
  messages: Notice[],
  read: string[],
  date: string,
) {
  const seen = new Set(read);
  return messages.filter(
    (n) =>
      n.level !== 4 ||
      !seen.has(n.id) ||
      daysBetween(n.date, date) < generalNoticeDays,
  );
}
export function planner(w: World, finance: ReturnType<typeof report>) {
  const today = w.gameDate,
    owner = w.playerCompanyId;
  const contracts = Object.values(w.contracts).filter(
    (x) =>
      x.companyId === owner &&
      x.status === "active" &&
      !w.people[x.personId].archived &&
      !w.people[x.personId].retired,
  );
  const members = new Map(contracts.map((x) => [x.personId, x]));
  const agenda = (w.clock?.agenda ?? []).filter((a) => own(w, a));
  const reports = w.office?.reports ?? [];
  const messages: Notice[] = [
    {
      id: "created",
      date: w.clock?.start ?? today,
      title: "遊戲世界已建立",
      category: "系統",
      level: 4,
      page: "公司資訊",
    },
  ];
  const reminders = new Map<string, Notice>();
  for (const c of contracts) {
    const p = w.people[c.personId],
      name = displayName(p);
    if (c.endOn && c.endOn >= c.startOn)
      reminders.set(c.id, {
        id: "contract:" + c.id,
        date: c.endOn,
        title: name + " 合約到期",
        category: "合約",
        level: 3,
        page: p.id,
      });
    for (const { date, days } of ageReminders(w, c)) {
      const id = p.id + ":" + days;
      reminders.set(id, {
        id,
        date,
        category: "培育",
        level: 3,
        title: name + " 距離 20 歲還有 " + days + " 天",
        page: p.id,
      });
    }
  }
  for (const r of w.clock?.reminders ?? []) {
    if (!members.has(r.personId)) continue;
    const id = r.personId + ":" + r.days;
    reminders.set(id, {
      id,
      date: r.date,
      title:
        displayName(w.people[r.personId]) + " 距離 20 歲還有 " + r.days + " 天",
      category: "培育",
      level: 3,
      page: r.personId,
    });
  }
  for (const r of reminders.values())
    if (r.date <= today && r.date >= (w.clock?.start ?? today))
      messages.push(r);
  for (const r of reports)
    messages.push({
      id: "weekly:" + r.end,
      date: plusDays(r.end, 1),
      title: "第 " + r.number + " 週營運週報已完成",
      category: "週報",
      level: 4,
      page: "營運週報",
    });
  function target(a: (typeof agenda)[number]) {
    const person =
      a.personId && members.has(a.personId) ? a.personId : undefined;
    const g = a.groupId ?? (person ? members.get(person)?.groupId : null);
    const group = g && w.groups[g]?.companyId === owner ? g : undefined;
    const [, source, kind] = a.id.split(":");
    const lost = a.id.split(":").at(-1)!;
    if (lost.startsWith("lost-")) {
      const id = lost.slice(5);
      const matches = w.recruitment?.events.filter(
        (e) =>
          e.companyId === owner &&
          e.process?.entries[id]?.lost === a.date &&
          (a.id.startsWith("intake:") || a.id.startsWith(e.id + ":")),
      );
      if (matches?.length === 1)
        return {
          person,
          group,
          page: "人才招募/" + matches[0].id + "/" + lost,
        };
      return { person, group, page: "人才招募" };
    }
    const tab =
      kind === "batch" || kind === "ending"
        ? source === "自主報名"
          ? "報名資料"
          : "星探報告"
        : (source === "星探發掘" || source === "自由練習生市場") &&
            kind.startsWith("lead-")
          ? "歷史紀錄"
          : "試鏡與簽約";
    return {
      person,
      group,
      page: a.id.startsWith("intake:")
        ? ["人才招募", source, tab, a.id.split(":").at(-1)].join("/")
        : a.id.startsWith("direct:")
          ? "人才招募/" + a.id.split(":").slice(0, 3).join(":")
          : a.id.startsWith("audition:")
            ? "人才招募/" + a.id.split(":").slice(0, 3).join(":")
            : a.id.startsWith("payment:")
              ? "收入及支出"
              : (person ?? group ?? "行事曆"),
    };
  }
  const tasks = agenda
    .filter((a) => a.level <= 2 && a.date <= today)
    .map((a) => ({
      id: a.id,
      title: a.title,
      level: a.level,
      priority: a.priority,
      date: a.date,
      deadline: a.deadline ?? (a.level === 1 ? a.date : undefined),
      status: taskStatus(a, today),
      ...target(a),
      actions: a.level === 2 && !w.clock?.target ? (a.actions ?? []) : [],
    }));
  // Count original submissions, including applicants already invited or dismissed.
  const batches = new Map<string, number>();
  for (const l of w.intake?.reports ?? []) {
    if (l.company !== owner || l.source !== "自主報名") continue;
    const key = "intake:自主報名:batch:" + l.date;
    batches.set(key, (batches.get(key) ?? 0) + 1);
  }
  for (const a of agenda) {
    if (a.date > today || a.outcome === "取消" || a.outcome === "未執行")
      continue;
    // A direct report task changes with the workflow. Its immutable scheduled,
    // trial, publication and response events supply the notification history.
    if (
      a.id.startsWith("direct:") &&
      a.id.endsWith(":report") &&
      agenda.some((x) => x.id.endsWith(":scheduled:" + a.id.split(":")[2]))
    )
      continue;
    const count = batches.get(a.id);
    messages.push({
      id: "agenda:" + a.id,
      ...(count ? { deadline: a.deadline } : {}),
      date: a.date,
      title: count
        ? `收到 ${count} 份自主報名`
        : a.id.startsWith("intake:") && !a.title.includes(a.id.split(":")[1])
          ? a.id.split(":")[1] + " · " + a.title
          : a.title,
      category:
        a.kind ?? (a.id.startsWith("payment:") ? "財務" : labels[a.level]),
      level: count ? 3 : a.level,
      page: a.level === 2 && a.kind !== "招募" ? "待辦事項" : target(a).page,
    });
  }
  messages.sort((a, b) => b.date.localeCompare(a.date) || a.level - b.level);
  function calendar(from: string, to: string) {
    const result: Item[] = [];
    const add = (item: Omit<Item, "company">) => {
      if (item.date >= from && item.date <= to)
        result.push({ ...item, company: owner });
    };
    const dated = (date: string) =>
      date < today ? "已發生" : date === today ? "今日" : "預定";
    for (const a of agenda) {
      const span = daysBetween(a.date, a.end ?? a.date);
      const step = a.repeat ? a.repeat.everyWeeks * 7 : 0;
      const offset = step
        ? Math.max(0, Math.ceil((daysBetween(a.date, from) - span) / step)) *
          step
        : 0;
      for (
        let start = plusDays(a.date, offset);
        start <= to && (!a.repeat?.until || start <= a.repeat.until);
        start = plusDays(start, step)
      ) {
        const last = plusDays(start, span);
        for (
          let date = start < from ? from : start;
          date <= last && date <= to;
          date = plusDays(date, 1)
        ) {
          const memo = a.source === "備忘" || a.source === "規劃";
          add({
            date,
            title: a.title + (a.reason ? " · " + a.reason : ""),
            category: memo ? a.source! : (a.kind ?? labels[a.level]),
            slot: a.slot ?? "全天",
            ...target(a),
            status:
              a.outcome ??
              (a.level <= 2 && date <= today
                ? taskStatus(a, today)
                : last < today
                  ? memo
                    ? "未執行"
                    : "已通知"
                  : date === today
                    ? "今日"
                    : "預定"),
          });
        }
        if (!step) break;
      }
      if (
        a.deadline &&
        a.deadline !== a.date &&
        taskStatus(a, today) === "待處理" &&
        !w.recruitment?.events.some(
          (e) =>
            a.id === e.id + ":report" &&
            e.process?.result &&
            !Object.values(e.process.entries).some(
              (x) => x.pass && !x.offer && !x.waived && !x.lost,
            ),
        )
      )
        add({
          date: a.deadline,
          title: a.title,
          category: "決策期限",
          status: taskStatus(a, today),
          ...target(a),
          page: a.kind === "招募" ? target(a).page : "待辦事項",
        });
    }
    for (const c of members.values()) {
      const p = w.people[c.personId];
      for (let y = Number(from.slice(0, 4)); y <= Number(to.slice(0, 4)); y++) {
        const date = String(y).padStart(4, "0") + p.birthDate.slice(4);
        if (
          validDate(date) &&
          date >= c.startOn &&
          (!c.endOn || date <= c.endOn)
        )
          add({
            date,
            title: displayName(p) + " 生日",
            category: "生日",
            person: p.id,
            group: c.groupId ?? undefined,
            page: p.id,
            status: dated(date),
          });
      }
    }
    for (const r of reminders.values()) {
      const c = members.get(r.page as keyof World["people"]);
      add({
        date: r.date,
        title: r.title,
        category: r.category,
        person: r.page,
        group: c?.groupId ?? undefined,
        page: r.page,
        status: dated(r.date),
      });
    }
    for (const x of forecast(w, from, to))
      add({
        date: x.date,
        title: x.name,
        category: "財務",
        amount: x.amount,
        status: "預定 · 預估",
        page: "財務總覽",
      });
    for (const x of finance.rows) {
      const persons = x.refs.filter((id): id is keyof World["people"] =>
        members.has(id as keyof World["people"]),
      );
      const person = persons.length === 1 ? persons[0] : undefined;
      add({
        date: x.date,
        title: x.memo,
        category: "財務",
        amount: x.amount,
        status: x.due ? x.status : "已完成 · " + x.status,
        page: "收入及支出",
        person,
        people: persons,
        groups: persons.flatMap((id) => members.get(id)?.groupId ?? []),
      });
    }
    return result.sort((a, b) => a.date.localeCompare(b.date));
  }
  const highlights = agenda
    .filter(
      (a) =>
        a.outcome === "已完成" &&
        a.source !== "規劃" &&
        a.source !== "備忘" &&
        (a.end ?? a.date) <= today &&
        daysBetween(a.end ?? a.date, today) < 7,
    )
    .map((a) => ({ id: a.id, kind: a.kind, title: a.title, ...target(a) }));
  return {
    calendar,
    messages,
    tasks,
    reports,
    highlights,
    contacts: [...members.keys()],
  };
}
