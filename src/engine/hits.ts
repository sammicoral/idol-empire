import type { Song, World } from "./model";
import { random } from "./random";
import { rank, type Grade } from "../data/content/core";
export const hitPolicy = {
  weights: [30, 20, 25, 15, 10],
  scales: [21, 6, 100],
  closeGap: 7,
  maximum: 8,
};
export type Impact = {
  id: Song["id"];
  year: number;
  days: number;
  wins: number;
  discussion: number;
  quality: number;
  popularity: number;
};
const normalize = (n: number, scale: number) =>
  1 - Math.exp(-Math.max(0, n) / scale);
const unit = (n: number) => Math.min(1, Math.max(0, n / 100));
export function score(x: Impact, scales = hitPolicy.scales) {
  const [a, b, c] = scales;
  // days is the union of number-one dates across charts.
  return [
    normalize(x.days, a),
    normalize(x.wins, b),
    normalize(x.discussion, c),
    unit(x.quality),
    unit(x.popularity),
  ].reduce((sum, n, i) => sum + n * hitPolicy.weights[i], 0);
}
export function settle(
  w: World,
  through: string,
  inputs: Impact[],
  start = 2020,
) {
  const end = +through.slice(0, 4);
  const ledger = (w.annualHits ??= {});
  const used = new Set(Object.values(ledger).flat());
  for (let y = start; y < end; y++) {
    if (Object.hasOwn(ledger, y)) continue;
    const candidates = new Map<Song["id"], Impact>();
    for (const x of inputs) {
      const song = w.songs[x.id];
      if (
        !song ||
        x.year !== y ||
        +song.releasedOn.slice(0, 4) > y ||
        used.has(x.id) ||
        ![x.days, x.wins, x.discussion, x.quality, x.popularity].every(
          (n) => Number.isFinite(n) && n >= 0,
        ) ||
        x.quality > 100 ||
        x.popularity > 100
      )
        continue;
      const existing = candidates.get(x.id);
      if (!existing || score(x) > score(existing)) candidates.set(x.id, x);
    }
    const batch = [...candidates.values()];
    const scales = (["days", "wins", "discussion"] as const).map(
      (k) => batch.reduce((sum, x) => sum + x[k], 0) / batch.length || 1,
    );
    const ranked = batch
      .map((x) => ({ id: x.id, value: score(x, scales) }))
      .sort((a, b) => b.value - a.value || (a.id < b.id ? -1 : 1));
    const limit =
      ranked.length < 5
        ? ranked.length
        : 5 +
          ranked
            .slice(5, hitPolicy.maximum)
            .filter(
              (x, i) =>
                ranked[4].value - x.value <= hitPolicy.closeGap / (i + 1),
            ).length;
    ledger[y] = ranked.slice(0, limit).map((x) => x.id);
    ledger[y].forEach((id) => used.add(id));
  }
}
export function historicalInputs(w: World) {
  const { int } = random(w.worldSeed ^ 0x41ac);
  const inputs = Object.values(w.songs).map((s) => {
    const year = +s.releasedOn.slice(0, 4);
    const album = s.music ? w.albums?.[s.music.albumId] : undefined;
    // Sales relative to the contemporary market, never a current grade or a real chart record.
    const scale =
      year < 2003 ? 80000 : year < 2012 ? 43000 : year < 2018 ? 115000 : 240000;
    const popularity = album
      ? Math.min(100, Math.cbrt(album.sales / scale) * 72)
      : int(10, 90);
    const quality = int(30, 99);
    const reach =
      (quality * 0.36 +
        popularity * 0.32 +
        int(0, 55) +
        (s.music?.lead ? 15 : 0)) /
      100;
    return {
      id: s.id,
      year,
      quality,
      popularity,
      discussion: int(10, 220) * reach ** 2,
      days: int(0, 36) * reach ** 3,
      wins: int(0, 10) * reach ** 3,
    };
  });
  return inputs;
}
export function historicalHits(w: World) {
  settle(w, w.gameDate, historicalInputs(w), 2000);
}
export function hitIndex(w: World) {
  const years = new Map<string, number>(),
    acts = new Set<string>();
  for (const [year, ids] of Object.entries(w.annualHits ?? {}))
    for (const id of ids) {
      years.set(id, +year);
      acts.add(w.songs[id].performerId);
    }
  return {
    years,
    grade: (id: string, g?: Grade) =>
      g && acts.has(id) && rank(g) < rank("D") ? ("D" as const) : g,
  };
}
