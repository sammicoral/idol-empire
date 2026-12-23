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
  week: Record<string, Charge>;
  last?: string;
  opened?: string;
};
export type Finance = { start: string; accounts: Record<CID, Account> };
const empty = (): Account => ({ rows: [], week: {} });
export function financeDraft(w: World): Finance {
  const accounts: Finance["accounts"] = {};
  for (const company of Object.values(w.companies)) {
    const old = w.finance?.accounts[company.id];
    // Posted lines are immutable. Only pending accruals and list containers change.
    accounts[company.id] = old
      ? { ...old, rows: old.rows.slice(), week: structuredClone(old.week) }
      : empty();
  }
  return { start: w.finance?.start ?? w.gameDate, accounts };
}
function money(n: number) {
  if (!Number.isSafeInteger(n) || n < 0) throw Error("金額無效");
  return n;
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
function index(w: World) {
  const result = new Map<CID, Contract[]>();
  for (const c of Object.values(w.contracts)) {
    if (c.status !== "active") continue;
    const list = result.get(c.companyId) ?? [];
    list.push(c);
    result.set(c.companyId, list);
  }
  return result;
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
  a.rows.push({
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
  if (a.rows.some((row) => row.settlement === settlement)) return;
  post(w.companies[id], a, w.gameDate, x, settlement, memo);
}
export function settlement(w: World) {
  const people = index(w),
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
        let firstToday = a.rows.length;
        while (firstToday > 0 && a.rows[firstToday - 1].date === d)
          firstToday--;
        const today = a.rows.slice(firstToday);
        const unpaid = today.filter((x) => x.due === d);
        if (unpaid.length) {
          const fmt = (n: number) => "₩" + n.toLocaleString("zh-TW");
          const due = total(today.filter((x) => x.direction === "支出"));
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
      for (const x of a.rows) {
        if (
          !money(x.amount) ||
          ids.has(x.id) ||
          x.id !== JSON.stringify([c.id, x.settlement]) ||
          x.companyId !== c.id ||
          !validDate(x.date) ||
          x.date < f.start ||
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
        if (c.id === w.playerCompanyId && !x.due)
          expected = money(
            expected + (x.direction === "收入" ? x.amount : -x.amount),
          );
      }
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
  const list = index(w).get(id) ?? [];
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
  const history: Record<string, { income: number; expense: number }> = {};
  const key = d.slice(0, 7);
  for (
    let m = start.slice(0, 7);
    m <= key;
    m = plusMonths(m + "-01", 1).slice(0, 7)
  )
    history[m] = { income: 0, expense: 0 };
  const outstanding = total(a.rows.filter((x) => x.due));
  for (const x of a.rows)
    if (!x.due)
      history[x.date.slice(0, 7)][
        x.direction === "收入" ? "income" : "expense"
      ] += x.amount;
  const upcoming: { date: string; name: string; amount: number }[] = [];
  const week = structuredClone(a.week);
  const seen = new Set<string>();
  for (let i = 0; i <= 31; i++) {
    const date = plusDays(d, i);
    if (date === a.last) continue;
    const add = (name: string, amount: number) => {
      if (amount && !seen.has(name)) {
        seen.add(name);
        upcoming.push({ date, name, amount });
      }
    };
    if (a.opened !== date && date.endsWith("-01"))
      add("租金與維護", total(plan.rent));
    if (a.opened !== date && date.endsWith("-25"))
      add("人事薪資", total(plan.salary.map((x) => prorate(x, start, date))));
    if (!seen.has("培育與管理")) {
      accrue(week, plan.care, date);
      if (weekday(date) === 6) add("培育與管理", total(Object.values(week)));
    }
    if (plusDays(date, 1).endsWith("-01"))
      add("水電與行政", prorate(plan.admin, start, date).amount);
  }
  return {
    monthly,
    runway,
    warning,
    outstanding,
    history,
    upcoming,
    current: history[key],
    rows: a.rows.slice().reverse(),
  };
}
