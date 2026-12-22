export const normalize = (s: string) =>
  s
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, "")
    .normalize("NFC");
export function amount(n: number) {
  const a = Math.abs(n);
  const [unit, label] =
    a >= 1e8
      ? ([1e8, "億"] as const)
      : a >= 1e4
        ? ([1e4, "萬"] as const)
        : ([1, ""] as const);
  const value = (n / unit).toLocaleString("zh-TW", {
    maximumFractionDigits: 2,
  });
  return (
    (Number(value.replaceAll(",", "")) * unit !== n ? "約 " : "") +
    value +
    " " +
    label +
    "韓元"
  );
}
export function months(start: string, end: string) {
  const [y, m, d] = start.split("-").map(Number),
    [yy, mm, dd] = end.split("-").map(Number);
  return (yy - y) * 12 + mm - m - Number(dd < d);
}
export function week(date: string) {
  return Array.from({ length: 7 }, (_, i) => {
    const day = new Date(date + "T00:00:00Z");
    day.setUTCDate(day.getUTCDate() + i);
    return {
      date: day.toISOString().slice(0, 10),
      weekday: "日一二三四五六"[day.getUTCDay()],
    };
  });
}
