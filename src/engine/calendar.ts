// Dates are civil days. UTC is only a coordinate system for calendar arithmetic.
const day = 86400000;
const iso = (d: Date) => d.toISOString().slice(0, 10);
export function validDate(s: string) {
  return (
    /^\d{4}-\d\d-\d\d$/.test(s) &&
    Number.isFinite(Date.parse(s)) &&
    iso(new Date(s)) === s
  );
}
export const weekday = (s: string) => new Date(s).getUTCDay();
export const daysBetween = (a: string, b: string) =>
  (Date.parse(b) - Date.parse(a)) / day;
export function plusDays(s: string, n: number) {
  const d = new Date(Date.parse(s) + n * day);
  if (!Number.isFinite(d.valueOf()) || d.getUTCFullYear() > 9999)
    throw Error("日期超出範圍");
  return iso(d);
}
export function plusMonths(s: string, n: number) {
  const d = new Date(s),
    date = d.getUTCDate();
  d.setUTCMonth(d.getUTCMonth() + n + 1, 0);
  d.setUTCDate(Math.min(date, d.getUTCDate()));
  if (d.getUTCFullYear() > 9999) throw Error("日期超出範圍");
  return iso(d);
}
export function months(start: string, end: string) {
  const a = new Date(start),
    b = new Date(end);
  const n =
    (b.getUTCFullYear() - a.getUTCFullYear()) * 12 +
    b.getUTCMonth() -
    a.getUTCMonth();
  return n - Number(plusMonths(start, n) > end);
}
export const age = (s: string, end: string) => Math.floor(months(s, end) / 12);
export function tenure(s: string, end: string) {
  if (!validDate(s) || !validDate(end) || s > end) return "未有資料";
  const n = months(s, end);
  return n
    ? Math.floor(n / 12) + " 年 " + (n % 12) + " 個月"
    : daysBetween(s, end) + " 天";
}
export function week(date: string) {
  const first = plusDays(date, -weekday(date));
  return Array.from({ length: 7 }, (_, i) => ({
    date: plusDays(first, i),
    weekday: "日一二三四五六"[i],
  }));
}
