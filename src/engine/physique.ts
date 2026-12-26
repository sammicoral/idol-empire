import type { World, Identity } from "./model";
import { random } from "./random";
import { age, months } from "./calendar";

export type Origin = "pool" | "trainee" | "artist";
const heightBands = [
  [155, 159, -10],
  [160, 164, -8],
  [165, 169, -6],
  [170, 172, -4],
  [173, 173, -2],
  [174, 174, -1],
  [175, 178, 0],
  [179, 181, 2],
  [182, 184, 3],
  [185, 187, 4],
  [188, 194, 5],
  [195, 197, 4],
  [198, 199, 3],
];
const heights = {
  pool: [0.5, 2, 9, 13, 6, 7, 28, 18, 10, 4.5, 1.8, 0.15, 0.05],
  trainee: [0.1, 0.4, 3, 7, 4, 5, 29, 25, 16, 7, 3.2, 0.2, 0.1],
  artist: [0, 0, 1.2, 4, 3, 4, 25.3, 28, 20, 10, 4.2, 0.2, 0.1],
};
const figures = {
  pool: [5, 30, 45, 15, 5],
  trainee: [8, 48, 36, 8, 0],
  artist: [10, 61, 25, 4, 0],
};
const limits = [0, 15, 40, 65, 85, 100],
  labels = ["過輕", "苗條", "適中", "微肉", "肥胖"];
const growth = [
  [86, 91, 95, 98, 99, 99.5, 100],
  [84, 89, 93, 96, 98, 99, 100],
  [82, 86, 90, 94, 96.5, 98.5, 100],
];
type Tier = 0 | 1 | 2 | 3 | 4;
export type Figure = {
  kind: "figure";
  index: number;
  build: Tier;
  stability: Tier;
  category: number;
  pending?: number;
  month: string;
};
export type Body = Figure | { kind: "height"; adult: number; curve: number };
function offset({ ancestry: a, background: b }: Identity) {
  if (a === "混血")
    return /歐洲|歐裔|半歐|歐美裔/.test(b)
      ? 3
      : /泰|越|菲|東南亞|印尼/.test(b)
        ? -1
        : 0;
  return (
    (
      { 日本: -1.5, 中國: -1, 台灣: -1, 泰國: -1.5, 其他東南亞: -2 } as Record<
        string,
        number
      >
    )[a] ?? 0
  );
}
export function generateBody(
  seed: number,
  id: string,
  identity: Identity,
  origin: Origin,
  date: string,
): Body {
  for (const k of "physique:" + id)
    seed = Math.imul(seed ^ k.charCodeAt(0), 16777619);
  const { int } = random(seed);
  function pick(weights: number[]) {
    let x = int(1, 10000);
    return weights.findIndex((a) => (x -= Math.round(a * 100)) <= 0);
  }
  if (identity.gender === "男") {
    const [lo, hi] = heightBands[pick(heights[origin])];
    return {
      kind: "height",
      adult: Math.min(
        199,
        Math.max(origin === "artist" ? 165 : 155, int(lo, hi) + offset(identity)),
      ),
      curve: pick([20, 60, 20]),
    };
  }
  const category = pick(figures[origin]);
  return {
    kind: "figure",
    index: int(limits[category] * 100, limits[category + 1] * 100 - 1) / 100,
    build: pick([10, 30, 40, 15, 5]) as Tier,
    stability: pick([5, 20, 25, 40, 10]) as Tier,
    category,
    month: date.slice(0, 7),
  };
}
// A private monthly stream keeps repeated reads and the world RNG independent.
export function figureNoise(seed: number, id: string, month: string) {
  for (const c of "figure:" + month + ":" + id)
    seed = Math.imul(seed ^ c.charCodeAt(0), 16777619);
  const rng = random(seed);
  rng.int(0, 100);
  return rng.int(-10000, 10000) / 50000;
}
export function updateFigure(
  b: Figure,
  month: string,
  signals = [0, 0, 0, 0],
  noise = 0,
): Figure {
  if (b.month >= month) return b;
  const rate = [1.8, 1.4, 1, 0.6, 0.3][b.stability];
  const drift = ([20, 35, 50, 65, 80][b.build] - b.index) / 50;
  const delta =
    3 *
    rate *
    Math.max(
      -1,
      Math.min(
        1,
        noise +
          0.4 * drift +
          signals.reduce((s, v, i) => s + v * [0.15, 0.1, 0.2, 0.15][i], 0),
      ),
    );
  const index = Math.min(100, Math.max(0, b.index + delta));
  const band = limits.slice(1, 5).filter((n) => index >= n).length;
  const category = band === b.pending ? band : b.category;
  return {
    ...b,
    index,
    month,
    category,
    pending: band === category ? undefined : band,
  };
}
export function refreshBodies(w: World, settle = false) {
  const all = { ...w.bodies };
  const month = w.gameDate.slice(0, 7);
  const fill = (id: string, identity: Identity | undefined, origin: Origin) => {
    if (!identity) return;
    const old =
      all[id] ?? generateBody(w.worldSeed, id, identity, origin, w.gameDate);
    all[id] =
      settle && old.kind === "figure" && old.month < month
        ? updateFigure(
            old,
            month,
            undefined,
            figureNoise(w.worldSeed, id, month),
          )
        : old;
  };
  if (w.recruitment)
    for (const t of [
      ...w.recruitment.pool,
      ...Object.values(w.recruitment.candidates),
    ])
      fill(t.id, t.identity, "pool");
  for (const p of Object.values(w.people))
    if (!p.roles.includes("staff"))
      fill(p.id, p.identity, p.debutOn ? "artist" : "trainee");
  if (settle)
    for (const id in all)
      if (
        id.startsWith("talent-") &&
        !w.recruitment?.candidates[id] &&
        !w.recruitment?.pool.some((t) => t.id === id)
      )
        delete all[id];
  w.bodies = all;
}
export function bodyView(
  b: Body | undefined,
  birth: string,
  date: string,
  raw: number,
) {
  let bonus = 0,
    detail = "";
  if (b?.kind === "height") {
    const m = Math.max(0, Math.min(72, months(birth, date) - 144)),
      i = Math.floor(m / 12),
      curve = growth[b.curve];
    const h =
      (b.adult *
        (curve[i] + ((curve[Math.min(i + 1, 6)] - curve[i]) * (m % 12)) / 12)) /
      100;
    detail = Math.round(h) + " cm";
    if (m === 72)
      bonus = heightBands.find(([, max]) => Math.round(b.adult) <= max)![2];
  } else if (b) {
    detail = labels[b.category];
    if (age(birth, date) >= 16) bonus = [2, 5, 0, -5, -10][b.category];
  }
  const label = b?.kind === "height" ? "身高" : "身材";
  return {
    label,
    detail,
    actual: Math.max(0, raw + bonus),
    text: bonus
      ? raw +
        "（" +
        label +
        "額外" +
        (bonus > 0 ? "+" : "−") +
        Math.abs(bonus) +
        "）"
      : raw,
  };
}
export function talentLooks(
  w: World,
  t: { id: string; birth: string; skills: number[] },
) {
  return bodyView(w.bodies?.[t.id], t.birth, w.gameDate, t.skills[4]);
}
