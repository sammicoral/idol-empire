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
export { months, week } from "../engine/calendar";

// Display only. Civil dates and month keys stay ISO in storage and controls.
export function gameDateText(value?: string) {
  return value?.replace(/\b(\d{4})-(\d{2})-(\d{2})\b/g, "$1.$2.$3") ?? "";
}

export function focusName(x: string) {
  return x === "Vocal" ? "歌唱" : x === "Dance" ? "舞蹈" : x;
}
