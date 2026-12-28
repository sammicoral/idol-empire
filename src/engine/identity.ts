import { candidates, type Naming } from "./aliases";
import * as n from "../data/content/names";
import {
  core,
  readings,
  type CoreMember,
  rank,
  type Grade,
} from "../data/content/core";
import type { Identity, Person } from "./model";
import { random } from "./random";
export type Draw = ReturnType<typeof random>["int"];
export function shuffled<T>(list: T[], int: Draw) {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = int(0, i);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
export const key = (text: string) =>
  text
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, "");
// Reserve punctuation/case variants and one-letter English spelling neighbours.
export function near(code: string, reserved: Set<string>) {
  if (reserved.has(code)) return true;
  if (!/^[a-z0-9]{5,}$/.test(code)) return false;
  for (const other of reserved) {
    if (Math.abs(code.length - other.length) > 1 || other.length < 5) continue;
    // One edit cannot change both ends. Skip unrelated names before slicing.
    if (
      code[0] !== other[0] &&
      code[code.length - 1] !== other[other.length - 1]
    )
      continue;
    let i = 0;
    while (code[i] === other[i] && i < code.length) i++;
    if (
      code.slice(i + Number(code.length >= other.length)) ===
      other.slice(i + Number(code.length <= other.length))
    )
      return true;
  }
  return false;
}
export const ancestry = [
  "韓裔",
  "日本",
  "中國",
  "台灣",
  "混血",
  "泰國",
  "其他東南亞",
];
export const category = (s: string) =>
  s.includes("混血")
    ? 4
    : s.startsWith("韓")
      ? 0
      : ({ 日本: 1, 中國: 2, 台灣: 3, 泰國: 5 }[s] ?? 6);
export function pool(total: number, int: Draw, fixed: CoreMember[] = []) {
  const counts = [0.7, 0.08, 0.06, 0.05, 0.04, 0.03, 0.04].map((v) =>
    Math.floor(v * total),
  );
  let extra = total - counts.reduce((a, b) => a + b);
  for (const i of [3, 5, 0, 1, 2, 4, 6]) if (extra-- > 0) counts[i]++;
  for (const m of fixed) counts[category(m.background)]--;
  return shuffled(
    counts.flatMap((count, k) => Array<number>(count).fill(k)),
    int,
  );
}
export function portrait(p: Person, player: boolean, group?: Grade) {
  if (p.portraitAssetId) return p.portraitAssetId;
  if (p.roles.includes("staff") || p.archived || p.retired) return null;
  const allowed =
    player ||
    (!p.roles.includes("trainee") &&
      rank(
        group ??
          p.profile?.soloGrade ??
          (p.roles.includes("soloist") ? p.profile?.grade : undefined) ??
          "F",
      ) >= rank("S"));
  return allowed ? "portrait:" + p.id : null;
}

const givenCountry = ["韓國", "日本", "中國", "台灣", "美國", "泰國", "越南"];
const tongues: Record<string, string> = {
  韓國: "韓語",
  日本: "日語",
  中國: "普通話",
  台灣: "華語",
  美國: "英語",
  澳洲: "英語",
  泰國: "泰語",
  菲律賓: "菲律賓語",
  越南: "越南語",
  印尼: "印尼語",
  加拿大: "英語",
};
export function identityFactory(seed: number, reserved: string[] = []) {
  // Adjacent offer seeds otherwise land in the same first LCG bucket.
  function stream(salt: number) {
    let x = seed ^ salt;
    x = Math.imul(x ^ (x >>> 16), 0x85ebca6b);
    x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
    return random(x ^ (x >>> 16)).int;
  }
  const int = stream(1741),
    familyDraw = stream(35912);
  function surnameOf(names: string[], leading: number[] = []) {
    let roll = familyDraw(0, 9999);
    for (let i = 0; i < leading.length; i++)
      if ((roll -= leading[i]) < 0) return names[i];
    return names[familyDraw(leading.length, names.length - 1)];
  }
  const pick = <T>(a: readonly T[]) => a[int(0, a.length - 1)];
  const fixed = core.flatMap((c) => c[9]);
  const used = new Set([
      ...fixed.map((m) => key(m.legal)),
      ...reserved.map(key),
    ]),
    stages = new Set(fixed.map((m) => key(m.stage)));
  const family = Object.keys(n.family);
  return (
    k: number,
    gender: Identity["gender"],
    born: number,
    member?: CoreMember,
    artist = true,
    naming?: Naming,
  ): { legal: string; identity: Identity } => {
    const sex = gender === "男" ? 0 : 1;
    let country = givenCountry[k],
      background = member?.background ?? country;
    if (background.includes("澳洲")) country = "澳洲";
    if (background.includes("美國")) country = "美國";
    let legal = member?.legal ?? "",
      local = legal,
      roman = "",
      given = "",
      short = "",
      stage = member?.stage ?? "",
      aliasType = member ? "指定" : "本名";
    if (member && readings[stage]) {
      const [hangul, ...parts] = readings[stage].split(" ");
      local = hangul;
      roman = parts.join(" ");
    }
    if (!member) {
      const era = (names: string[]) =>
        pick(
          born < 1989
            ? names.slice(0, Math.ceil(names.length * 0.66))
            : names.slice(Math.floor(names.length * 0.12)),
        );
      for (let attempt = 0; attempt < 128; attempt++) {
        if (k === 0) {
          const surname = surnameOf(
              family,
              [2150, 1470, 840, 470, 430, 240, 210, 210, 200, 170],
            ),
            g = era(n.korean[sex]),
            syllables = [...g].map((c) => n.syllable[c]);
          given = syllables.map((x) => x.zh).join("");
          local = surname + g;
          legal = n.family[surname].zh + given;
          short = syllables[0].latin + syllables[1].latin.toLowerCase();
          roman = n.family[surname].latin + " " + short;
        } else if (k <= 3) {
          const books = [n.japanese, n.china, n.taiwan],
            families = [n.jpFamily, n.cnFamily, n.twFamily];
          given =
            k === 3 && born >= 1997
              ? pick([
                  ...n.taiwan[sex].slice(30),
                  ...n.words(
                    sex
                      ? "子晴 佩妤 宜庭 品妤 芷涵 佳蓁 宥庭 詠晴 佳穎 昀庭 采潔 以涵 苡安 芷瑜 佳芸 語彤 采恩 欣庭 冠伶 予晴"
                      : "承翰 柏宇 冠廷 宥翔 宥辰 昱廷 品睿 子謙 承恩 柏勳 宏宇 家豪 宥廷 哲宇 宗翰 昱翔 宇恩 柏翰 佑安 奕辰",
                  ),
                ])
              : era(books[k - 1][sex]);
          legal =
            surnameOf(
              families[k - 1],
              [
                [310, 285, 245, 225, 205, 185, 175, 165, 155, 145],
                [720, 710, 680, 540, 450, 310, 220, 210, 200, 190],
                [1100, 830, 600, 530, 510, 410, 400, 320, 290, 270],
              ][k - 1],
            ) + given;
          local = legal;
        } else if (k === 4) {
          const mix = pick([
            ["韓美混血", "美國", "Kim Park Moon Choi Han Jung Lee Shin"],
            ["日美混血", "美國", "Mori Ito Yamada Sato Aoki"],
            ["台加混血", "加拿大", "Lin Chen Wu Tsai Huang"],
            ["韓澳混血", "澳洲", "Chung Yoon Seo Bae Kang"],
          ]);
          background = mix[0];
          country = mix[1];
          given = pick(n.western[sex]);
          legal = given + " " + surnameOf(n.words(mix[2]));
          local = roman = legal;
        } else if (k === 5) {
          given = pick(n.thai[sex]);
          legal = given + " " + surnameOf(n.thaiFamily);
          local = roman = legal;
        } else {
          const [origin, , families, men, women] = pick(n.other);
          country = background = origin;
          given = pick(sex ? women : men);
          const last = surnameOf(
            families,
            origin === "越南"
              ? [3600, 1200, 950, 700, 500]
              : origin === "菲律賓"
                ? [850, 800, 750, 700, 650]
                : [],
          );
          legal =
            origin === "越南"
              ? last + " " + (sex ? "Thị" : "Văn") + " " + given
              : given + " " + last;
          local = roman = legal;
        }
        if (used.has(key(legal)) || stages.has(key(legal))) continue;
        if (!artist) {
          stage = legal;
          break;
        }
        const options = candidates(
          naming ?? "混合型",
          k,
          legal,
          given,
          short,
          pick(n.western[sex]),
          !!int(0, 1),
        );
        const chosen = options.find(([name]) => !near(key(name), stages));
        if (chosen) {
          [stage, aliasType] = chosen;
          break;
        }
      }
      if (!stage) throw Error("姓名素材不足");
      used.add(key(legal));
      if (artist) stages.add(key(stage));
    }
    return {
      legal,
      identity: {
        stage,
        aliasType,
        local,
        roman,
        gender,
        background,
        ancestry: ancestry[k],
        nationality: country,
        born: country,
        raised: country,
        native: tongues[country],
      },
    };
  };
}
