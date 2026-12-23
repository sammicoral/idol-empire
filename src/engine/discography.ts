import type { Act } from "./music";
import type { World, Album, Person } from "./model";
import { shuffled, type Draw } from "./identity";
import { rank } from "../data/content/core";
import { rules } from "../data/balance";
const day = 86400000;
import { companySize, companySizes } from "./companySize";
export const coreTargets: Record<string, [number, number]> = {
  "A.C.E.S": [35, 60],
  "LOVE GENERATION": [65, 100],
  "E:XIS": [45, 75],
  "Red Velvet": [20, 40],
  BIGBANG: [65, 100],
  "WILD CARD": [25, 50],
  OFFTRACK: [25, 45],
  BLACKPINK: [30, 50],
  "GIRLS’ CLUB": [40, 75],
  "6PM": [25, 45],
  TWICE: [35, 60],
  "Stray Kids": [10, 20],
  BTS: [55, 90],
  TXT: [5, 12],
  "LE SSERAFIM": [5, 12],
};
export const yearsBand = (years: number) =>
  [1, 2, 4, 7, 10, 15, Infinity].findIndex((y) => years < y);
export const baseline = [1, 4, 8, 15, 20, 25, 30];
export const high = [4, 10, 20, 30, 45, 60, 80];
// Give every act a tenure-based floor before sharing the remaining budget.
// Prior peaks are seeded proxies, not stored market events.
export function releasePlan(w: World, acts: Act[], int: Draw) {
  const rows = acts.map((a) => {
    const g = w.groups[a.id as keyof World["groups"]],
      profile = w.companies[a.company].profile;
    const start = Date.parse(a.date),
      end = Date.parse(a.end ?? "2019-12-31");
    const years = (end - start) / day / 365.25,
      band = yearsBand(years);
    const top = rank(a.grade) >= rank("S"),
      range = g && coreTargets[g.name];
    const peak = int(25, 100) / 100,
      current = rank(a.grade) / 8;
    const late =
      g?.brand?.activity === "休團"
        ? 0.72
        : g?.brand?.activity === "低頻率活動"
          ? 0.83
          : g?.brand?.activity === "個人活動為主"
            ? 0.9
            : 1;
    const resources =
      1 + Math.max(0, companySizes.indexOf(companySize(profile?.size))) * 0.06;
    const music = /音樂|創作|歌手/.test(profile?.focus ?? "") ? 1.12 : 1;
    const weight =
      (high[band] - baseline[band]) *
      (0.2 + 0.45 * peak + 0.35 * current) *
      resources *
      music *
      (g ? 1 : 0.91) *
      (+a.date.slice(0, 4) < 2010 ? 1.12 : 1) *
      late;
    const hard = top ? 30 : Math.min(5, baseline[band]);
    const goal = range ? int(...range) : Math.max(hard, baseline[band]);
    return {
      a,
      start,
      end,
      late,
      years,
      top,
      range,
      hard,
      goal,
      weight,
      count: hard,
    };
  });
  let left = rules.songs - rows.reduce((n, x) => n + x.hard, 0);
  if (left < 0) throw Error("歷史曲庫不足，最低需求超出 " + -left + " 首");
  // Largest remainder keeps the budget exact even for unusually many top acts.
  function allocate(
    weight: (x: (typeof rows)[number]) => number,
    amount: number,
  ) {
    const total = rows.reduce((n, x) => n + weight(x), 0);
    if (!total) return;
    const fractions = rows
      .map((x) => {
        const share = (amount * weight(x)) / total,
          n = Math.floor(share);
        x.count += n;
        left -= n;
        return { x, part: share - n };
      })
      .sort((a, b) => b.part - a.part);
    const remainder =
      amount -
      fractions.reduce(
        (n, { x }) => n + Math.floor((amount * weight(x)) / total),
        0,
      );
    for (const { x } of fractions.slice(0, remainder)) {
      x.count++;
      left--;
    }
  }
  const need = rows.reduce((n, x) => n + x.goal - x.hard, 0);
  allocate((x) => x.goal - x.hard, Math.min(need, left));
  allocate((x) => (x.range ? 0 : x.weight), left);
  if (left) throw Error("曲庫預算不一致");
  return rows
    .flatMap(({ a, start, end, late, years, top, count }) => {
      const sizes: number[] = [];
      if (top)
        for (let i = 0; i < 2; i++) {
          const n = years < 1 ? 15 : int(9, 13);
          sizes.push(n);
          count -= n;
        }
      while (count) {
        const n =
          count <= 7
            ? count
            : Math.min(
                count,
                years > 6 && int(0, 2) > 0 ? int(8, 13) : int(2, 7),
              );
        sizes.push(n);
        count -= n;
      }
      const order = shuffled(sizes, int);
      return order.map((length, i) => {
        const fraction =
          i === 0 ? 0 : (i + int(-15, 15) / 100) / (order.length - 0.7);
        return {
          a,
          length,
          date: new Date(start + (end - start) * late * fraction)
            .toISOString()
            .slice(0, 10),
        };
      });
    })
    .sort((x, y) => x.date.localeCompare(y.date));
}
export const families = [
  ["Ballad", "Acoustic", "Jazz", "R&B"],
  ["Pop", "Retro", "Latin", "Electronic"],
  ["Hip-hop", "R&B", "Pop", "Electronic"],
  ["Electronic", "Experimental", "Pop", "Rock"],
];
export function assignCredits(w: World, albums: Album[], int: Draw) {
  const participation = new Map<string, Set<string>>();
  for (const group of Object.values(w.groups)) {
    const bounds =
      group.name === "BTS"
        ? [75, 90]
        : group.name === "BIGBANG"
          ? [80, 95]
          : null;
    if (!bounds) continue;
    const tracks = albums
      .filter((a) => a.performerId === group.id)
      .flatMap((a) => a.tracks);
    const count = int(
      Math.ceil((bounds[0] * tracks.length) / 100),
      Math.floor((bounds[1] * tracks.length) / 100),
    );
    participation.set(group.id, new Set(shuffled(tracks, int).slice(0, count)));
  }
  const guests = Object.values(w.people).filter(
    (p) => p.debutOn && !p.archived && (p.profile?.creation ?? 0) >= 80,
  );
  for (const album of albums)
    contributors(w, album, int, participation.get(album.performerId), guests);
}
function contributors(
  w: World,
  album: Album,
  int: Draw,
  target: Set<string> | undefined,
  guests: Person[],
) {
  const g = w.groups[album.performerId as keyof World["groups"]];
  const ids = g
    ? g.membershipIds
        .map((id) => w.memberships[id])
        .filter(
          (m) =>
            m.joinedOn <= album.releasedOn &&
            (!m.leftOn || m.leftOn > album.releasedOn),
        )
        .map((m) => m.personId)
    : [album.performerId as Person["id"]];
  const authors = ids
    .map((id) => w.people[id])
    .filter(
      (p) =>
        p.profile?.creation != null &&
        +album.releasedOn.slice(0, 4) - +p.birthDate.slice(0, 4) >= 15,
    );
  const culture = /製作|創作|獨立/.test(
    w.companies[album.companyId].profile?.focus ?? "",
  );
  const seniority =
    +album.releasedOn.slice(0, 4) -
    +(g?.debutOn ?? album.releasedOn).slice(0, 4);
  const rate = Math.min(
    90,
    10 +
      authors.length * 8 +
      (culture ? 20 : 0) +
      (album.genre === "Hip-hop" ? 12 : 0) +
      Math.min(10, seniority) +
      (album.type === "Full Album" ? 5 : 0) +
      Math.max(0, ...authors.map((p) => p.profile!.creation! - 55)) * 0.55,
  );
  const creators = new Set<Person["id"]>();
  const roles = ["作詞", "作曲", "編曲", "製作人"];
  for (const id of album.tracks) {
    const own =
      authors.length > 0 && (target ? target.has(id) : int(1, 100) <= rate);
    const guest =
      int(1, 100) <= 3
        ? guests.find(
            (p) =>
              !ids.includes(p.id) &&
              p.debutOn! <= album.releasedOn &&
              p.profile!.creation! >= 80 &&
              int(1, 5) === 1,
          )
        : undefined;
    if (!own && !guest) continue;
    const music = w.songs[id].music!;
    const credits: Record<string, Person["id"][]> = {};
    const chosen = own
      ? authors.filter(
          (p) => int(1, 100) <= Math.max(6, (p.profile!.creation! - 45) * 1.7),
        )
      : [];
    if (own && !chosen.length)
      chosen.push(
        authors.reduce((a, b) =>
          a.profile!.creation! > b.profile!.creation! ? a : b,
        ),
      );
    if (guest) chosen.push(guest);
    for (const p of chosen) {
      creators.add(p.id);
      const value = p.profile!.creation!;
      const primary = value === 100 ? 3 : int(0, value >= 80 ? 3 : 1);
      for (const [i, r] of roles.entries()) {
        if (i !== primary && int(1, 100) > (value - 50) * 0.85) continue;
        (credits[r] ??= []).push(p.id);
        if (value >= 85 && int(1, 3) === 1) music.credits[r] = "";
      }
    }
    if (
      target &&
      own &&
      !["作詞", "作曲"].some((role) =>
        credits[role]?.some((id) => ids.includes(id)),
      )
    ) {
      const role = int(0, 1) ? "作詞" : "作曲";
      (credits[role] ??= []).push(chosen[0].id);
    }
    music.contributors = credits;
  }
  if (creators.size) album.creatorIds = [...creators];
}
