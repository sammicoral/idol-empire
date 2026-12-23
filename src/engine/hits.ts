import { historicalLevel, peakYear } from "./marketHistory";
import type { Act } from "./music";
import { companySize, companySizes } from "./companySize";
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
  peakAct?: Song["performerId"],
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
    const winners = ranked.slice(0, limit).map((x) => x.id);
    if (peakAct && peakYear(y)) {
      const best = ranked.find(
        ({ id }) =>
          w.songs[id].performerId === peakAct &&
          +w.songs[id].releasedOn.slice(0, 4) === y,
      );
      if (best && !winners.includes(best.id))
        winners[winners.length - 1] = best.id;
    }
    ledger[y] = winners;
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
// Only new worlds supply the original career snapshot. Legacy imports keep
// their existing signal model and settle skips all previously closed years.
export function initialInputs(w: World, acts: Act[]) {
  const { int } = random(w.worldSeed ^ 0x41ac);
  const careers = new Map(acts.map((a) => [a.id, a]));
  const inputs: Impact[] = [];
  for (const s of Object.values(w.songs)) {
    const a = careers.get(s.performerId)!;
    const grade = a.end ? (a.peak ?? a.grade) : a.grade;
    if (rank(grade) < rank("D")) continue;
    const released = +s.releasedOn.slice(0, 4);
    const debut = +a.date.slice(0, 4);
    const last = a.end ? +a.end.slice(0, 4) : 2019;
    const phase = (released - debut) / Math.max(1, last - debut);
    const development = a.end
      ? 1 - 0.48 * Math.abs(phase - 0.55) * 2
      : 0.68 + 0.32 * phase;
    const resources = Math.max(
      0,
      companySizes.indexOf(companySize(w.companies[a.company].profile?.size)),
    );
    const scale =
      released < 2003
        ? 80000
        : released < 2012
          ? 43000
          : released < 2018
            ? 115000
            : 240000;
    const sales = w.albums![s.music!.albumId].sales / scale;
    const name = w.groups[a.id as keyof World["groups"]]?.name;
    const level = historicalLevel(name, released - debut);
    const popularity = Math.min(
      100,
      level === undefined
        ? (rank(grade) * 9 + Math.cbrt(sales) * 26) * development
        : level * 0.83 + Math.cbrt(sales) * 17,
    );
    const quality = int(30, 99);
    const reach =
      (quality * 0.35 +
        popularity * 0.52 +
        resources * 2 +
        int(0, 48) +
        (s.music!.lead ? 16 : 0)) /
      100;
    // Late releases may make their main impact in the following completed year.
    const carry =
      !(name === "BIGBANG" && peakYear(released)) &&
      released < 2019 &&
      +s.releasedOn.slice(5, 7) >= 11 &&
      int(1, 3) === 1;
    inputs.push({
      id: s.id,
      year: released + Number(carry),
      quality,
      popularity,
      discussion: int(10, 220) * reach ** 2,
      days: int(0, 36) * reach ** 3,
      wins: int(0, 10) * reach ** 3,
    });
  }
  return inputs;
}
export function historicalHits(w: World, acts?: Act[]) {
  settle(
    w,
    w.gameDate,
    acts ? initialInputs(w, acts) : historicalInputs(w),
    2000,
    acts?.find(
      (a) => w.groups[a.id as keyof World["groups"]]?.name === "BIGBANG",
    )?.id,
  );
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
