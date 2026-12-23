import {
  originals,
  lines,
  scenes,
  settings,
  singles,
  hooks,
} from "../data/content/titleMaterial";
import { songTitles, albumTitles, themes } from "../data/content/titles";
import { key, shuffled } from "./identity";
import { random } from "./random";

const color =
  /\b(red|gold(en)?|blue|silver|rose|green|violet|pink|indigo|white|black|amber|azure|crimson|scarlet)\b/g;
const time =
  /\b(half past |quarter past )?(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\d+(?::\d+)?)( (am|pm))?\b|\b(midnight|sunrise|sunset|daybreak|dawn|dusk|noon|twilight|nightfall)\b/g;
const common = new Set(
  "i you me your my we the a an to in on it for of at by and is with from our us that".split(
    " ",
  ),
);
export function titleShape(title: string) {
  return title
    .toLowerCase()
    .replace(time, "time")
    .replace(color, "color")
    .replace(/[^a-z0-9 ]/g, "")
    .trim();
}

// Songs and releases draw from the same finite decks. Consume candidates
// once, so rejection never triggers a fresh scan of an exhausted pool.
export function titleDeck(seed: number) {
  const { int } = random(seed ^ 0x3910);
  const decks = themes.map((_, i) => {
    const [extra, nouns] = settings[i],
      [left, right] = scenes[i],
      [starts, ends] = lines[i];
    return [
      shuffled([...originals[i], ...singles[i]], int),
      shuffled(
        starts.flatMap((start) =>
          ends.map(
            (end) =>
              start +
              " " +
              end +
              (i === 5 || /^(Can|Will|Who) /.test(start) ? "?" : ""),
          ),
        ),
        int,
      ),
      shuffled(
        hooks[i].flatMap((start) => ends.map((end) => start + " " + end)),
        int,
      ),
      shuffled(songTitles[i], int),
      shuffled(
        right.flatMap((a, j) => right.slice(j + 1).map((b) => a + " & " + b)),
        int,
      ),
      shuffled(
        [
          ...left.flatMap((a) => right.map((b) => a + " " + b)),
          ...extra.flatMap((a) =>
            nouns.filter((b) => a !== b).map((b) => a + " " + b),
          ),
        ],
        int,
      ),
    ];
  });
  const albums = shuffled(albumTitles, int);
  const seen = new Set<string>(),
    counts = new Map<string, number>(),
    recent = new Map<string, number>();
  function reserve(title: string, year: number, artist: string) {
    const normalized = key(title),
      shape = titleShape(title);
    if (seen.has(normalized) || seen.has(shape)) return false;
    const words = title.toLowerCase().match(/[a-z0-9']+/g)!;
    const terms = words.filter((w) => !common.has(w));
    if (new Set(terms).size !== terms.length) return false;
    const limits: [string, number][] = [
      ["start:" + words.slice(0, 2).join(" "), 3],
      ["end:" + words.slice(-2).join(" "), 3],
      ...terms.map((w): [string, number] => [
        w,
        /^(silver|silent|rose)$/.test(w) ? 3 : 17,
      ]),
    ];
    if (limits.some(([k, max]) => (counts.get(k) ?? 0) >= max)) return false;
    const patterns =
      words.length < 2
        ? []
        : words.map((_, i) =>
            [...words.slice(0, i), "*", ...words.slice(i + 1)].join(" "),
          );
    if (
      patterns.some(
        (p) =>
          seen.has(artist + ":" + p) ||
          year - (recent.get(p) ?? 0) < (words.length > 2 ? 20 : 0.3),
      )
    )
      return false;
    for (const p of patterns) {
      recent.set(p, year);
      seen.add(artist + ":" + p);
    }
    for (const [k] of limits) counts.set(k, (counts.get(k) ?? 0) + 1);
    seen.add(normalized);
    seen.add(shape);
    return true;
  }
  return (theme: number, date: string, artist: string, album = false) => {
    const year = Number(date.slice(0, 4)) + Number(date.slice(5, 7)) / 12;
    const roll = int(1, 100);
    const first = [13, 22, 32, 38, 45, 100].findIndex((max) => roll <= max);
    for (let j = 0; j < decks.length * 2; j++) {
      const selected = (theme + j) % decks.length;
      const pools = decks[selected];
      const order = [...new Set([first, 5, 1, 2, 3, 4, 0])].map(
        (n) => pools[n],
      );
      if (album && int(1, 100) <= 24) order.unshift(albums);
      for (const pool of order) {
        for (
          let tries = 0;
          pool.length && (j >= decks.length || tries < 8);
          tries++
        ) {
          const title = pool.pop()!;
          if (reserve(title, year, artist)) return { title, selected };
        }
      }
    }

    throw Error("作品命名素材不足 " + date);
  };
}
