import type { Draw } from "./identity";
export type Naming = "全名型" | "名字型" | "混合型" | "全英文型";
export function strategy(
  year: number,
  market: string,
  focus: string,
  int: Draw,
): Naming {
  const x =
    int(0, 99) +
    (year >= 2012 ? 10 : 0) +
    (market === "全球" ? 10 : 0) +
    (/海外|潮流|街頭/.test(focus) ? 6 : 0);
  return x < 25 ? "全名型" : x < 50 ? "名字型" : x < 82 ? "混合型" : "全英文型";
}
export function candidates(
  mode: Naming,
  k: number,
  legal: string,
  given: string,
  short: string,
  brand: string,
  english: boolean,
) {
  if (k >= 4) {
    const latin = given
      .normalize("NFD")
      .replace(/\p{M}/gu, "")
      .replace(/[Đđ]/g, "D")
      .replace(/[^a-z]/gi, "")
      .toUpperCase();
    return [
      latin,
      latin.slice(0, 4),
      latin.slice(0, 3),
      latin + legal.split(" ").at(-1)![0].normalize("NFD")[0],
    ]
      .filter((x) => x.length >= 2)
      .map((x) => [x, "衍生"]);
  }
  if (mode === "全名型") return [[legal, "完整本名"]];
  const native = [[given, "名字"]];
  const roman =
    k === 0
      ? [[short.toUpperCase(), "英文音譯"]]
      : [[brand.toUpperCase(), "英文"]];
  return mode === "名字型"
    ? native
    : mode === "全英文型"
      ? roman
      : english
        ? [...roman, ...native]
        : [...native, ...roman];
}
