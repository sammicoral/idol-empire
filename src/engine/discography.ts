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
  "Red Velvet": [30, 40],
  BIGBANG: [65, 100],
  "WILD CARD": [25, 50],
  OFFTRACK: [25, 45],
  BLACKPINK: [30, 50],
  "GIRLS’ CLUB": [40, 75],
  "6PM": [25, 45],
  TWICE: [35, 60],
  "Stray Kids": [15, 20],
  BTS: [55, 90],
  TXT: [5, 12],
  "LE SSERAFIM": [5, 12],
};
export const yearsBand = (years: number) =>
  [1, 2, 4, 7, 10, 15, Infinity].findIndex((y) => years < y);
export const baseline = [1, 4, 8, 15, 20, 25, 30];
export const high = [6, 15, 25, 40, 55, 70, 85];
export const annualBase = [
  117, 123, 129, 135, 141, 147, 154, 160, 166, 172, 178, 184, 190, 196, 203,
  209, 215, 221, 227, 233,
];
export function annualBudgets(int: Draw, count: number) {
  const capacity = annualBase.map((b) => Math.round((b * count) / 3500));
  // Pairwise transfers keep the sum exact, with no catch-all final year.
  const order = shuffled(
    capacity.map((_, i) => i),
    int,
  );
  const correction = count - capacity.reduce((a, b) => a + b, 0);
  for (const i of order.slice(0, Math.abs(correction)))
    capacity[i] += Math.sign(correction);
  for (let i = 0; i < 20; i += 2) {
    const a = order[i],
      b = order[i + 1],
      bound = Math.floor(0.14 * Math.min(capacity[a], capacity[b]));
    const change = int(-bound, bound);
    capacity[a] += change;
    capacity[b] -= change;
  }
  return capacity;
}
export function releasePlan(w: World, acts: Act[], int: Draw) {
  const cap = annualBudgets(int, rules.songs);
  const rows = acts.map((a) => {
    const g = w.groups[a.id as keyof World["groups"]],
      profile = w.companies[a.company].profile;
    const start = Math.max(0, +a.date.slice(0, 4) - 2000),
      end = a.end ? +a.end.slice(0, 4) - 2000 : 19;
    const years =
      (Date.parse(a.end ?? "2019-12-31") - Date.parse(a.date)) / day / 365.25;
    const band = yearsBand(years),
      top = !a.end && rank(a.grade) >= 6;
    const range = g && coreTargets[g.name];
    const peak = rank(a.peak ?? a.grade) / 8,
      pace = int(75, 125) / 100;
    const resources =
      1 + Math.max(0, companySizes.indexOf(companySize(profile?.size))) * 0.06;
    const frequency =
      g?.brand?.activity === "休團"
        ? 0.7
        : g?.brand?.activity === "低頻率活動"
          ? 0.8
          : g?.brand?.activity === "個人活動為主"
            ? 0.85
            : 1;
    const weight =
      (0.45 + peak) *
      pace *
      resources *
      frequency *
      (g ? 1 : 0.91) *
      (/音樂|創作|歌手/.test(profile?.focus ?? "") ? 1.12 : 1);
    const target = range
      ? int(...range)
      : Math.max(
          1,
          (baseline[band] + (high[band] - baseline[band]) * peak) * weight,
        );
    return {
      a,
      start,
      end,
      top,
      shortDebut: g?.name === "Stray Kids",
      range,
      years,
      weight,
      target,
      band,
      frequency,
      n: 0,
      slots: Array<number>(20).fill(0),
    };
  });
  type Row = (typeof rows)[number];
  function take(r: Row, y: number, n: number) {
    cap[y] -= n;
    r.slots[y] += n;
    r.n += n;
  }
  // Reserve the short debut catalogue before the general S-tier minimum.
  for (const r of rows) {
    if (!r.shortDebut) continue;
    const ep = Math.min(7, r.target - 10);
    take(r, r.start, ep);
    take(r, r.end, r.target - ep);
  }
  // Place complete album reservations first, favouring slack within each window.
  function place(r: Row, amount: number, full = false) {
    while (amount > 0) {
      let best = -Infinity,
        year = -1;
      for (let y = r.start; y <= r.end; y++) {
        if (cap[y] < (full ? amount : 1)) continue;
        const score =
          cap[y] / annualBase[y] -
          r.slots[y] / 10 -
          (y - r.start) * 0.024 +
          int(0, 15) / 100;
        if (score > best) {
          best = score;
          year = y;
        }
      }
      if (year < 0)
        throw Error(
          "活動窗口容量不足 " + r.a.id + " " + r.a.date + " " + amount,
        );
      const size = full ? amount : Math.min(amount, cap[year], int(5, 11));
      take(r, year, size);
      amount -= size;
    }
  }
  const priority = rows
    .slice()
    .sort(
      (x, y) =>
        x.end - x.start - (y.end - y.start) ||
        y.start - x.start ||
        Number(y.top) - Number(x.top),
    );
  for (const r of priority) {
    if (r.shortDebut) continue;
    if (r.top) {
      place(r, 10, true);
      place(r, 10, true);
    }
    const minimum = r.range
      ? r.range[0]
      : r.a.end
        ? Math.round(7 + Math.min(8, r.years) * r.weight)
        : [1, 3, 5, 7, 9, 11, 14][r.band];
    place(r, Math.max(r.top ? 30 : 0, minimum) - r.n);
  }
  // Use spare capacity for ordinary careers before optional core extras.
  const ordinary = priority.filter((r) => !r.range && !r.top && !r.a.end);
  for (const r of ordinary.sort((a, b) => b.band - a.band)) {
    const need = Math.round(baseline[r.band] * r.frequency) - r.n;
    const spare = cap.slice(r.start, r.end + 1).reduce((a, b) => a + b, 0);
    place(r, Math.min(need, spare));
  }
  for (const r of priority)
    if (r.range) {
      const spare = cap.slice(r.start, r.end + 1).reduce((n, x) => n + x, 0);
      place(r, Math.min(spare, r.target - r.n));
    }
  // Share each remaining year among legal careers, taking prior allocations
  // into account. Only then package each act-year into distinct releases.
  for (let y = 0; y < 20; y++) {
    const candidates = rows.filter(
      (r) => r.start <= y && r.end >= y && !r.range,
    );
    while (cap[y]) {
      let best = -1,
        chosen: Row | undefined;
      for (const r of candidates) {
        const phase = (y - r.start) / Math.max(1, r.end - r.start);
        const affinity =
          phase > r.frequency ? 0.2 : 1 - Math.abs(0.45 - phase) * 0.35;
        const merit =
          (affinity *
            (!r.top && !r.a.end ? 1.5 : 1) *
            r.weight *
            int(80, 120)) /
          ((1 + r.n / r.target) ** 2 * (1 + r.slots[y] / 4) ** 2);
        if (merit > best) {
          chosen = r;
          best = merit;
        }
      }
      if (!chosen) throw Error("無可用發行事業 " + (2000 + y));
      take(chosen, y, Math.min(cap[y], y < 8 ? int(6, 12) : int(3, 9)));
    }
  }
  const plan: { a: Act; date: string; length: number }[] = [];
  for (const r of rows) {
    const { a } = r;
    let albums = 0;
    r.slots.forEach((n, y) => {
      if (!n) return;
      const sizes: number[] = [];
      // A follow-up single leaves 8–11 tracks for the first Album.
      if (r.shortDebut && y === r.end) {
        sizes.push(2);
        n -= 2;
      }
      while (n) {
        const size = n >= 20 ? 10 : n > 15 ? n - 8 : n;
        sizes.push(size);
        n -= size;
        if (size >= 8) albums++;
      }
      const start = Date.parse(
        y === r.start && a.date >= "2000-01-01" ? a.date : 2000 + y + "-01-01",
      );
      const end =
        Date.parse(y === r.end && a.end ? a.end : 2000 + y + "-12-31") -
        (a.end && y === r.end ? day : 0);
      sizes.forEach((length, i) => {
        const fraction =
          (i + (i === 0 && y === r.start ? 0 : int(10, 90) / 100)) /
          sizes.length;
        plan.push({
          a,
          length,
          date: new Date(start + fraction * (end - start))
            .toISOString()
            .slice(0, 10),
        });
      });
    });
    if (r.shortDebut) {
      if (albums < 1 || r.n !== r.target)
        throw Error("Stray Kids 作品配置錯誤");
    } else if (r.top && (albums < 2 || r.n < 30))
      throw Error("頂流作品不足 " + a.id);
  }
  return plan.sort((x, y) => x.date.localeCompare(y.date));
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
