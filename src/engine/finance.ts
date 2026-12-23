import type { World, Company } from "./model";
import { levels, scenarios, unit } from "../data/balance";
import { rates as R } from "../data/balance/operations";
import { plusMonths, plusDays, weekday, validDate } from "./calendar";

type CID = Company["id"];
type Contract = World["contracts"][keyof World["contracts"]];
export type Resources = {
  facilities?: {
    id: string;
    kind: keyof typeof R.rent;
    owned: boolean;
    monthly?: number;
  }[];
  departments?: { id: string; count: number; average: number }[];
};
export const categories = [
  "人事成本",
  "固定營運",
  "培育與管理",
  "專案支出",
] as const;
type Charge = {
  category: (typeof categories)[number] | "營業收入";
  item: string;
  amount: number;
  refs: string[];
  retention?: "permanent" | "pending";
};
type Entry = Charge & {
  id: string;
  companyId: CID;
  date: string;
  direction: "收入" | "支出";
  memo: string;
  settlement: string;
  status: "已支付" | "已收款" | "未付款" | "待核資";
  due?: string;
};
type Account = {
  rows: Entry[];
  obligations?: Entry[];
  archive?: Archive;
  week: Record<string, Charge>;
  last?: string;
  opened?: string;
};
export type Finance = { start: string; accounts: Record<CID, Account> };
const empty = (): Account => ({ rows: [], obligations: [], week: {} });
export function financeDraft(w: World): Finance {
  const accounts: Finance["accounts"] = {};
  for (const company of Object.values(w.companies)) {
    const old = w.finance?.accounts[company.id];
    // Posted lines are immutable. Only pending accruals and list containers change.
    accounts[company.id] = old
      ? {
          ...old,
          rows: old.obligations
            ? old.rows.slice()
            : old.rows.filter((x) => !x.due),
          obligations:
            old.obligations?.slice() ?? old.rows.filter((x) => x.due),
          week: structuredClone(old.week),
        }
      : empty();
  }
  return { start: w.finance?.start ?? w.gameDate, accounts };
}
function money(n: number) {
  if (!Number.isSafeInteger(n) || n < 0) throw Error("金額無效");
  return n;
}
type Statement = {
  month: string;
  opening: number | null;
  closing: number | null;
  income: number;
  expense: number;
  net: number;
  byCategory: Partial<Record<Charge["category"], number>>;
  unpaid: number;
  pending: number;
};
type Archive = {
  months: Statement[];
  operationKeys: string[];
  records: Entry[];
};
export function detailStart(date: string) {
  return plusMonths(date.slice(0, 7) + "-01", -12).slice(0, 7);
}
const nextMonth = (month: string) => plusMonths(month + "-01", 1).slice(0, 7);
function statement(month: string, opening: number | null): Statement {
  return {
    month,
    opening,
    closing: opening,
    income: 0,
    expense: 0,
    net: 0,
    byCategory: {},
    unpaid: 0,
    pending: 0,
  };
}
function addEntry(s: Statement, x: Entry) {
  if (x.due) {
    const field = x.status === "待核資" ? "pending" : "unpaid";
    s[field] = money(s[field] + x.amount);
    return;
  }
  const field = x.direction === "收入" ? "income" : "expense";
  s[field] = money(s[field] + x.amount);
  s.byCategory[x.category] = money((s.byCategory[x.category] ?? 0) + x.amount);
}
function finish(s: Statement) {
  s.net = s.income - s.expense;
  s.closing = s.opening === null ? null : money(s.opening + s.net);
}
// Only summarize the unarchived interval. Prior months are immutable.
function statements(
  w: World,
  co: Company,
  a: Account,
  start: string,
  until: string,
) {
  const last = a.archive?.months.at(-1);
  const first = last ? nextMonth(last.month) : start.slice(0, 7);
  const result: Record<string, Statement> = {};
  if (first >= until) return result;
  const funding = w.npc?.[co.id]?.funding;
  let opening = last
    ? last.closing
    : co.id === w.playerCompanyId
      ? scenarios[w.settings.mode].cash * unit
      : funding
        ? funding.date < start
          ? funding.amount
          : null
        : co.cashKRW;
  for (let m = first; m < until; m = nextMonth(m))
    result[m] = statement(m, null);
  for (const x of a.rows) {
    // NPCs with a known balance have no scenario seed. Reverse actual cash flows once.
    if (!last && co.id !== w.playerCompanyId && opening !== null && !x.due)
      opening += x.direction === "收入" ? -x.amount : x.amount;
    const s = result[x.date.slice(0, 7)];
    if (s) addEntry(s, x);
  }
  for (const x of a.obligations ?? []) {
    const s = result[x.date.slice(0, 7)];
    if (s) addEntry(s, x);
  }
  for (const s of Object.values(result)) {
    // Mid-month activation does not turn the unknown opening into historical cash.
    const activated =
      funding?.date.slice(0, 7) === s.month ? funding : undefined;
    if (
      activated &&
      (activated.date.endsWith("-01") || activated.date === start)
    )
      opening = activated.amount;
    s.opening = opening;
    finish(s);
    if (activated) s.closing = money(activated.amount + s.net);
    opening = s.closing;
  }
  return result;
}
function annualHistory(history: Record<string, Statement>) {
  const years: Record<string, Statement> = {};
  for (const s of Object.values(history)) {
    const year = s.month.slice(0, 4);
    const y = (years[year] ??= statement(year, s.opening));
    y.income = money(y.income + s.income);
    y.expense = money(y.expense + s.expense);
    y.unpaid = money(y.unpaid + s.unpaid);
    y.pending = money(y.pending + s.pending);
    for (const category of [...categories, "營業收入"] as const) {
      const amount = s.byCategory[category];
      if (amount)
        y.byCategory[category] = money((y.byCategory[category] ?? 0) + amount);
    }
    finish(y);
  }
  return years;
}
// Called on a private time draft at rollover, or once for pre-retention saves.
export function archiveFinance(w: World) {
  const f = w.finance;
  if (!f) return;
  const cutoff = detailStart(w.gameDate);
  if (f.start.slice(0, 7) >= cutoff) return;
  for (const co of Object.values(w.companies)) {
    const a = f.accounts[co.id];
    const months = Object.values(statements(w, co, a, f.start, cutoff));
    if (!months.length) continue;
    const prior = a.archive;
    const records: Entry[] = [],
      operationKeys: string[] = [],
      rows: Entry[] = [],
      due: Entry[] = [];
    for (const x of a.rows) {
      if (x.due) due.push(x);
      else if (x.date.slice(0, 7) >= cutoff) rows.push(x);
      else if (x.retention) records.push(x);
      else if (x.settlement.startsWith("operation:"))
        operationKeys.push(x.settlement);
    }
    a.archive = {
      months: [...(prior?.months ?? []), ...months],
      records: [...(prior?.records ?? []), ...records],
      operationKeys: [...(prior?.operationKeys ?? []), ...operationKeys],
    };
    a.obligations = [...(a.obligations ?? []), ...due];
    a.rows = rows;
  }
}

function fraction(n: number, days: number, total: number) {
  return money(Math.floor((money(n * days) + Math.floor(total / 2)) / total));
}
function monthDays(d: string) {
  return new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7), 0)).getUTCDate();
}
export function daily(n: number, d: string) {
  const day = +d.slice(8),
    total = monthDays(d);
  return fraction(n, day, total) - fraction(n, day - 1, total);
}
export function contractIndex(w: World) {
  const result = new Map<CID, Contract[]>();
  for (const c of Object.values(w.contracts)) {
    if (c.status !== "active") continue;
    const list = result.get(c.companyId) ?? [];
    list.push(c);
    result.set(c.companyId, list);
  }
  return result;
}
export function monthlyCost(w: World, co: Company, list: Contract[]) {
  const plan = costs(w, co, list, w.gameDate);
  return total([...plan.rent, ...plan.salary, ...plan.care, plan.admin]);
}
function costs(w: World, co: Company, list: Contract[], date: string) {
  const rent: Charge[] = [],
    salary: Charge[] = [],
    care: Charge[] = [];
  const facilities = co.operations?.facilities ?? [];
  const dorm = facilities.some((f) => f.kind === "宿舍");
  const active = list.filter(
    (c) => c.startOn <= date && (!c.endOn || c.endOn >= date),
  );
  const teacher = active.some((c) => c.kind === "staff" && c.trainer);
  const factor =
    co.id === w.playerCompanyId
      ? Math.round(levels[w.settings.difficulty].cost * 100)
      : 100;
  const adjusted = (n: number) => fraction(n, factor, 100);
  let count = 0;
  for (const f of facilities) {
    const base = R.rent[f.kind];
    rent.push({
      category: "固定營運",
      item: f.kind + (f.owned ? "維護" : "租金"),
      amount:
        f.monthly ??
        (f.owned ? fraction(base, R.maintenancePercent, 100) : base),
      refs: [f.id],
    });
  }
  for (const dept of co.operations?.departments ?? []) {
    count += dept.count;
    salary.push({
      category: "人事成本",
      item: "行政薪資",
      amount: money(dept.count * dept.average),
      refs: [dept.id],
    });
  }
  for (const c of active) {
    const p = w.people[c.personId],
      refs = [p.id, c.id];
    const state = c.groupId ? w.groups[c.groupId]?.brand?.activity : undefined;
    if (c.kind === "staff") {
      const salaryKRW =
        c.salaryKRW ??
        R.staffBase + (Number(p.id.slice(7)) % R.staffSteps) * R.staffStep;
      salary.push({
        category: "人事成本",
        item: "核心員工薪資",
        amount: salaryKRW,
        refs,
      });
    } else if (c.kind === "trainee") {
      const t = R.trainee;
      const amount =
        t.生活 + t.交通 + (teacher ? 0 : t.培育) + (dorm ? 0 : t.住宿);
      care.push({
        category: "培育與管理",
        item: "練習生培育",
        amount: adjusted(amount),
        refs,
      });
    } else {
      if (p.retired || p.archived || (state === "已解散" && c.kind !== "solo"))
        continue;
      const level =
        p.profile?.health && p.profile.health !== "健康"
          ? "休息"
          : (c.intensity ??
            (state === "休團"
              ? "休息"
              : state === "低頻率活動"
                ? "低頻"
                : "正常"));
      care.push({
        category: "培育與管理",
        item: "藝人管理・" + level,
        amount: adjusted(R.artist[level]),
        refs,
      });
    }
    count++;
  }
  const admin: Charge = {
    category: "固定營運",
    item: "水電與行政",
    amount: adjusted(R.admin + R.perPerson * count),
    refs: [co.id],
  };
  return { rent, salary, care, admin };
}
const total = (xs: Charge[]) => xs.reduce((s, x) => money(s + x.amount), 0);
function prorate(x: Charge, start: string, date: string) {
  const n = monthDays(date);
  return {
    ...x,
    amount:
      start.slice(0, 7) === date.slice(0, 7)
        ? fraction(x.amount, n + 1 - Number(start.slice(8)), n)
        : x.amount,
  };
}
function accrue(week: Account["week"], care: Charge[], date: string) {
  for (const x of care) {
    const line = (week[x.item] ??= { ...x, amount: 0, refs: [] });
    line.amount += daily(x.amount, date);
    if (!line.refs.includes(x.refs[0])) line.refs.push(...x.refs);
  }
}
function post(
  co: Company,
  a: Account,
  date: string,
  x: Charge,
  settlement: string,
  memo = x.item,
) {
  if (!money(x.amount)) return;
  const income = x.category === "營業收入";
  const id = JSON.stringify([co.id, settlement]);
  if (income && co.cashKRW === null) throw Error("現金尚未核定");
  const paid = co.cashKRW !== null && (income || co.cashKRW >= x.amount);
  if (paid) co.cashKRW = money(co.cashKRW! + (income ? x.amount : -x.amount));
  const entries = paid ? a.rows : (a.obligations ?? a.rows);
  entries.push({
    ...x,
    refs: x.refs.slice(),
    date,
    companyId: co.id,
    id,
    settlement,
    memo,
    direction: income ? "收入" : "支出",
    status: paid
      ? income
        ? "已收款"
        : "已支付"
      : co.cashKRW === null
        ? "待核資"
        : "未付款",
    ...(!paid ? { due: date } : {}),
  });
}
// Reserved for dated project/contract operations; no synthetic revenue.
export function postOperation(
  w: World,
  id: CID,
  key: string,
  x: Charge,
  memo: string,
) {
  const a = w.finance?.accounts[id],
    settlement = "operation:" + key;
  if (!a || !key) throw Error("缺少結算資料");
  const matches = (row: Entry) => row.settlement === settlement;
  if (
    a.rows.some(matches) ||
    a.obligations?.some(matches) ||
    a.archive?.records.some(matches) ||
    a.archive?.operationKeys.includes(settlement)
  )
    return;
  post(w.companies[id], a, w.gameDate, x, settlement, memo);
}
export function settlement(w: World) {
  const people = contractIndex(w),
    f = w.finance!;
  return (phase: "open" | "close") => {
    const d = w.gameDate;
    for (const co of Object.values(w.companies)) {
      const a = f.accounts[co.id];
      if (a.last === d || (phase === "open" && a.opened === d)) continue;
      const first = d.endsWith("-01"),
        payday = d.endsWith("-25");
      if (phase === "open" && !first && !payday) continue;
      const plan = costs(w, co, people.get(co.id) ?? [], d);
      const charge = (x: Charge) =>
        post(
          co,
          a,
          d,
          x,
          JSON.stringify([d, x.item, x.refs[0]]),
          x.category === "培育與管理" ? x.item + "（本週實際應計）" : x.item,
        );
      if (phase === "open") {
        if (first) plan.rent.forEach(charge);
        if (payday) plan.salary.forEach((x) => charge(prorate(x, f.start, d)));
        a.opened = d;
        continue;
      }
      accrue(a.week, plan.care, d);
      if (weekday(d) === 6) {
        Object.values(a.week).forEach(charge);
        a.week = {};
      }
      if (plusDays(d, 1).endsWith("-01"))
        charge(prorate(plan.admin, f.start, d));
      a.last = d;
      if (co.id === w.playerCompanyId) {
        const today = (lines: Entry[]) => {
          let i = lines.length;
          while (i > 0 && lines[i - 1].date === d) i--;
          return lines.slice(i);
        };
        const unpaid = today(a.obligations ?? []);
        if (unpaid.length) {
          const fmt = (n: number) => "₩" + n.toLocaleString("zh-TW");
          const due = total([
            ...today(a.rows).filter((x) => x.direction === "支出"),
            ...unpaid,
          ]);
          w.clock!.agenda.push({
            id: "payment:" + d,
            date: d,
            level: 1,
            title:
              "支付危機 · 可用現金 " +
              fmt(co.cashKRW!) +
              "，今日應付 " +
              fmt(due) +
              "，新增未付款 " +
              fmt(total(unpaid)) +
              "。本版暫記未付款，確認後可繼續營運。",
          });
        }
      }
    }
  };
}
export function validateFinance(w: World) {
  const f = w.finance;
  let expected = scenarios[w.settings.mode].cash * unit;
  if (f) {
    if (!validDate(f.start) || f.start > w.gameDate)
      throw Error("財務日期錯誤");
    for (const c of Object.values(w.companies)) {
      const a = f.accounts[c.id],
        ids = new Set<string>();
      if (!a) throw Error("缺少公司帳本");
      const previous = plusDays(w.gameDate, -1);
      if (
        (a.last === w.gameDate
          ? w.clock?.phase !== "agenda"
          : a.last !== (w.gameDate === f.start ? undefined : previous)) ||
        (a.opened &&
          (!validDate(a.opened) || a.opened > w.gameDate || a.opened < f.start))
      )
        throw Error("財務進度異常");
      for (const line of Object.values(a.week)) {
        money(line.amount);
        if (line.category !== "培育與管理" || !line.refs.length)
          throw Error("週費用異常");
      }
      if (c.cashKRW !== null) money(c.cashKRW);
      const cutoff = detailStart(w.gameDate);
      let cursor = f.start.slice(0, 7);
      const funding = w.npc?.[c.id]?.funding;
      let balance: number | null =
        c.id === w.playerCompanyId
          ? expected
          : funding
            ? funding.date < f.start
              ? funding.amount
              : null
            : (a.archive?.months[0]?.opening ?? null);
      const dues = new Map<string, Statement>();
      for (const x of a.obligations ?? []) {
        const m = x.date.slice(0, 7);
        if (m >= cutoff) continue;
        const s = dues.get(m) ?? statement(m, null);
        addEntry(s, x);
        dues.set(m, s);
      }
      for (const s of a.archive?.months ?? []) {
        const due = dues.get(cursor);
        const activated =
          funding?.date.slice(0, 7) === cursor ? funding : undefined;
        if (
          activated &&
          (activated.date.endsWith("-01") || activated.date === f.start)
        )
          balance = activated.amount;
        const base = activated?.amount ?? balance;
        if (balance !== null) money(balance);
        if (
          s.month !== cursor ||
          cursor >= cutoff ||
          s.opening !== balance ||
          s.net !== money(s.income) - money(s.expense) ||
          s.closing !== (base === null ? null : money(base + s.net)) ||
          (funding &&
            cursor < funding.date.slice(0, 7) &&
            (s.income || s.expense)) ||
          s.unpaid !== (due?.unpaid ?? 0) ||
          s.pending !== (due?.pending ?? 0) ||
          s.income !== money(s.byCategory.營業收入 ?? 0) ||
          s.expense !==
            categories.reduce((n, k) => n + money(s.byCategory[k] ?? 0), 0)
        )
          throw Error("財務摘要異常");
        balance = s.closing;
        cursor = nextMonth(cursor);
      }
      if (
        (a.archive && (!a.obligations || !a.archive.months.length)) ||
        (a.obligations && cursor < cutoff)
      )
        throw Error("封存期間異常");
      for (const key of a.archive?.operationKeys ?? []) {
        const id = JSON.stringify([c.id, key]);
        if (!key.startsWith("operation:") || ids.has(id))
          throw Error("結算鍵異常");
        ids.add(id);
      }
      if (funding && funding.date.slice(0, 7) >= cursor)
        balance = funding.amount;
      for (const lines of [a.rows, a.obligations, a.archive?.records]) {
        if (!lines) continue;
        for (const x of lines) {
          const archived = lines === a.archive?.records;
          const month = x.date.slice(0, 7);
          if (
            (lines === a.rows &&
              (month < cursor || (a.obligations && x.due))) ||
            (lines === a.obligations && !x.due) ||
            (archived &&
              (month >= cursor ||
                x.due ||
                !["permanent", "pending"].includes(x.retention ?? ""))) ||
            (x.direction === "收入") !== (x.category === "營業收入") ||
            !money(x.amount) ||
            ids.has(x.id) ||
            x.id !== JSON.stringify([c.id, x.settlement]) ||
            x.companyId !== c.id ||
            !validDate(x.date) ||
            x.date < f.start ||
            (funding && !x.due && x.date < funding.date) ||
            x.date > w.gameDate ||
            (x.direction === "收入"
              ? x.status !== "已收款"
              : x.direction !== "支出" ||
                !["已支付", "未付款", "待核資"].includes(x.status)) ||
            (x.status === "未付款" || x.status === "待核資"
              ? x.due !== x.date
              : x.due !== undefined)
          )
            throw Error("交易資料異常");
          ids.add(x.id);
          if (!archived && !x.due && balance !== null)
            balance = money(
              balance + (x.direction === "收入" ? x.amount : -x.amount),
            );
        }
      }
      if (c.id === w.playerCompanyId) expected = balance!;
      else if (balance !== null && balance !== c.cashKRW)
        throw Error("現金與交易不符");
    }
  }
  if (w.companies[w.playerCompanyId].cashKRW !== expected)
    throw Error("現金與交易不符");
}
export function report(w: World) {
  const id = w.playerCompanyId,
    co = w.companies[id],
    d = w.gameDate,
    start = w.finance?.start ?? d;
  const a = w.finance?.accounts[id] ?? empty();
  const list = contractIndex(w).get(id) ?? [];
  const plan = costs(w, co, list, d);
  const monthly = total([
    ...plan.rent,
    ...plan.salary,
    ...plan.care,
    plan.admin,
  ]);
  const cash = co.cashKRW!,
    runway = monthly ? cash / monthly : null;
  const warning =
    runway === null
      ? "無固定支出"
      : runway >= 12
        ? "穩定"
        : runway >= 6
          ? "注意"
          : runway >= 3
            ? "資金緊張"
            : "財務危機";
  const key = d.slice(0, 7);
  const history: Record<string, Statement> = Object.fromEntries(
    (a.archive?.months ?? []).map((s) => [s.month, s]),
  );
  Object.assign(history, statements(w, co, a, start, nextMonth(key)));
  const obligations = a.obligations ?? a.rows.filter((x) => x.due);
  const outstanding = total(obligations);
  const cutoff = detailStart(d);
  const rows = [...a.rows, ...(a.obligations ?? [])]
    .filter((x) => x.date >= cutoff)
    .reverse()
    .sort((a, b) => b.date.localeCompare(a.date));
  const seen = new Set<string>();
  const upcoming = forecast(w, d, plusDays(d, 31)).filter((x) => {
    if (seen.has(x.name)) return false;
    seen.add(x.name);
    return true;
  });
  return {
    monthly,
    runway,
    warning,
    outstanding,
    history,
    upcoming,
    current: history[key],
    rows,
    years: annualHistory(history),
    olderDue: obligations.filter((x) => x.date < cutoff).reverse(),
  };
}

// Forecast only the requested window, including the days needed to accrue its first Saturday.
export function forecast(w: World, from: string, until: string) {
  const id = w.playerCompanyId,
    co = w.companies[id],
    a = w.finance?.accounts[id] ?? empty();
  const start = w.finance?.start ?? w.gameDate;
  const list = contractIndex(w).get(id) ?? [];
  const sunday = plusDays(from, -weekday(from));
  const first = sunday > w.gameDate ? sunday : w.gameDate;
  let week: Account["week"] =
    first === w.gameDate ? structuredClone(a.week) : {};
  const lines: { date: string; name: string; amount: number }[] = [];
  for (let date = first; date <= until; date = plusDays(date, 1)) {
    if (a.last === date) continue;
    const plan = costs(w, co, list, date);
    const add = (name: string, amount: number) => {
      if (date >= from && amount) lines.push({ date, name, amount });
    };
    if (a.opened !== date && date.endsWith("-01"))
      add("租金與維護", total(plan.rent));
    if (a.opened !== date && date.endsWith("-25"))
      add("人事薪資", total(plan.salary.map((x) => prorate(x, start, date))));
    accrue(week, plan.care, date);
    if (weekday(date) === 6) {
      add("培育與管理", total(Object.values(week)));
      week = {};
    }
    if (plusDays(date, 1).endsWith("-01"))
      add("水電與行政", prorate(plan.admin, start, date).amount);
  }
  return lines;
}
