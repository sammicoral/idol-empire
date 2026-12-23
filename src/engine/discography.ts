import type { Act } from "./music";
import type { World, Album, Person } from "./model";
import { shuffled, type Draw } from "./identity";
import { rank } from "../data/content/core";
import { rules } from "../data/balance";
const day = 86400000;
export function releasePlan(w: World, acts: Act[], int: Draw) {
  let remaining = rules.songs;
  const schedules = acts.map((a) => {
    const g = w.groups[a.id as keyof World["groups"]];
    const start = Date.parse(a.date);
    const end = Date.parse(a.end ?? "2019-12-31");
    const years = (end - start) / day / 365;
    const top = rank(a.grade) >= rank("S");
    const sizes = top
      ? years < 1
        ? [15, 15]
        : shuffled(
            [
              [12, 12, 6],
              [9, 10, 11],
              [13, 15, 2],
              [10, 13, 7],
            ][int(0, 3)],
            int,
          )
      : [1];
    remaining -= top ? 30 : 1;
    const resources = w.companies[a.company].profile?.strategy ? 1.25 : 1;
    const frequency =
      g?.brand?.activity === "休團"
        ? 0.55
        : g?.brand?.activity === "低頻率活動"
          ? 0.65
          : g?.brand?.activity === "個人活動為主"
            ? 0.8
            : 1;
    const weight =
      (years + 1) ** 0.72 *
      (rank(a.grade) + 3) *
      resources *
      frequency *
      (g ? 1 : 1.1) *
      int(75, 130);
    return { a, start, end, sizes, weight };
  });
  if (remaining < 0) throw Error("頂流最低曲量超過曲庫容量");
  while (remaining) {
    const candidates = schedules.filter(
      (x) => x.sizes.length < (x.end - x.start) / day / 120 + 1,
    );
    const total = candidates.reduce((s, x) => s + x.weight, 0);
    let draw = (int(0, 999999) / 1000000) * total;
    const x = candidates.find((x) => (draw -= x.weight) <= 0);
    if (!x) throw Error("無合適發行日期");
    const length = Math.min(remaining, [1, 2, 4, 5, 6, 7, 9, 11][int(0, 7)]);
    const size = length === 3 ? 2 : length;
    x.sizes.push(size);
    remaining -= size;
  }
  return schedules
    .flatMap(({ a, start, end, sizes }) =>
      sizes.map((length, i) => ({
        a,
        length,
        date: new Date(
          start + ((end - start) * i) / (sizes.length - 1 + int(1, 80) / 100),
        )
          .toISOString()
          .slice(0, 10),
      })),
    )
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
    music.contributors = credits;
  }
  if (creators.size) album.creatorIds = [...creators];
}
