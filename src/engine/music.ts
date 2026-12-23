import type { Album, Award, World, Song, Company } from "./model";
import { rank, type Grade } from "../data/content/core";
import {
  albumTitles,
  genres,
  songTitles,
  themes,
} from "../data/content/titles";
import { releasePlan, families, assignCredits } from "./discography";
import { key, type Draw } from "./identity";
export type Act = {
  id: Song["performerId"];
  date: string;
  company: Company["id"];
  grade: Grade;
  peak?: Grade;
  concept: string;
  end?: string;
  market: string;
};
export function era(year: number) {
  return year <= 2002 ? 1 : year <= 2011 ? 2 : year <= 2017 ? 3 : 4;
}
export class TitleIndex {
  private used = new Map<string, string[]>();
  reserve(title: string, date: string) {
    const code = key(title),
      seen = this.used.get(code) ?? [];
    if (
      seen.some((d) => {
        const [a, b] = d < date ? [d, date] : [date, d];
        return b <= String(+a.slice(0, 4) + 4) + a.slice(4);
      })
    )
      return false;
    seen.push(date);
    this.used.set(code, seen);
    return true;
  }
  choose(pool: string[], date: string, start: number) {
    for (let j = 0; j < pool.length; j++) {
      const title = pool[(start + j) % pool.length];
      if (this.reserve(title, date)) return title;
    }
    return null;
  }
}
const producers = [
  "Miles Arden",
  "Sora Linden",
  "Perry Vale",
  "June Keller",
  "Ben Lark",
  "Evan Hyde",
  "Nina Lowell",
  "Celia Frost",
  "Kit Rhodes",
  "Jules Rivers",
  "Adam Pines",
  "Lia Gray",
  "Milo Crane",
  "Anna Heath",
  "Seth West",
  "Kai Ellison",
];
const creditRoles = ["作詞", "作曲", "編曲", "製作人"];
export function style(concept: string) {
  return /街頭|暗黑|強勢/.test(concept)
    ? 2
    : /甜美|青春/.test(concept)
      ? 1
      : /未來|實驗/.test(concept)
        ? 3
        : 0;
}
export function catalogue(w: World, acts: Act[], int: Draw) {
  const titles = new TitleIndex(),
    collections = new TitleIndex();
  const albums: NonNullable<World["albums"]> = {};
  const awards: Award[] = [];
  const calendar = new Map<number, Album[]>();
  let count = 0;
  w.externalCreators = Object.fromEntries(
    producers.map((name, i) => ["writer-" + i, name]),
  );
  const plan = releasePlan(w, acts, int);
  for (const [i, { a, date, length }] of plan.entries()) {
    const year = +date.slice(0, 4),
      generation = era(year),
      mood = style(a.concept),
      market =
        year < 2005
          ? "韓國"
          : year < 2012 && a.market === "全球"
            ? "日本"
            : a.market;
    const conceptIndex = (mood + int(0, 2) + generation) % 6;
    const concept = [
      "回憶錄",
      "青春旅行",
      "城市宣言",
      "夜色幻想",
      "畢業季",
      "戀愛日記",
    ][conceptIndex];
    const group = w.groups[a.id as keyof World["groups"]];
    const family = families[mood];
    const experiments = genres.filter((x) => !family.includes(x));
    const genre =
      group?.name === "BTS"
        ? "Hip-hop"
        : group?.name === "BIGBANG"
          ? int(0, 1)
            ? "Hip-hop"
            : "Electronic"
          : family[int(0, 3) === 0 ? 1 + ((conceptIndex + generation) % 3) : 0];
    const start =
      int(0, 23) +
      24 *
        ((conceptIndex * 5 +
          int(0, 4) +
          generation +
          mood +
          genres.indexOf(genre)) %
          30) +
      (market === "日本" ? 24 : 0);
    const title = collections.choose(albumTitles, date, start);
    if (!title) throw Error("專輯命名素材不足");
    const tracks: Song["id"][] = [],
      id = `album-${i}` as const;

    const popularity = Math.max(
      0,
      rank(a.peak ?? a.grade) -
        Number(year === +a.date.slice(0, 4) && rank(a.peak ?? a.grade) >= 5),
    );
    const sales = Math.round(
      ([0, 80000, 43000, 115000, 240000][generation] *
        ((popularity + 1) / 7) ** 3 *
        int(45, 170)) /
        100,
    );
    const medium =
      year < 2004
        ? "實體唱片"
        : year < 2010
          ? "實體與數位下載"
          : year < 2015
            ? "下載與影音平台"
            : "串流與實體";
    for (let t = 0; t < length; t++) {
      const theme =
        t === 0
          ? conceptIndex
          : (mood +
              generation +
              int(0, 3) +
              t +
              (genre === "Ballad" ? 1 : 0) +
              (market === "全球" ? 2 : 0) +
              conceptIndex) %
            6;
      let selected = theme,
        track: string | null = null;
      for (let j = 0; j < themes.length && !track; j++) {
        selected = (theme + j) % themes.length;
        track = titles.choose(
          songTitles[selected],
          date,
          int(0, songTitles[selected].length - 1),
        );
      }
      if (!track) throw Error("歌曲命名素材不足");
      const sid = `song-${count++}` as const;
      tracks.push(sid);
      const trackGenre =
        t === 0
          ? genre
          : int(1, 100) <= 76
            ? int(1, 3) === 1
              ? family[int(0, 3)]
              : genre
            : experiments[int(0, experiments.length - 1)];
      const credits = Object.fromEntries(
        creditRoles.map((r) => [r, "writer-" + int(0, producers.length - 1)]),
      );
      w.songs[sid] = {
        id: sid,
        createdOn: date,
        updatedOn: date,
        title: track,
        performerId: a.id,
        releasedOn: date,
        music: {
          albumId: id,
          genre: trackGenre,
          theme: themes[selected].theme,
          language:
            market === "日本"
              ? "日語"
              : market === "全球" && year >= 2013 && int(0, 3) === 0
                ? "英語"
                : "韓語",
          credits,
          lead: t === 0,
        },
      };
    }
    albums[id] = {
      id,
      title,
      createdOn: date,
      updatedOn: date,
      performerId: a.id,
      companyId: a.company,
      releasedOn: date,
      concept,
      genre,
      market,
      sales,
      medium,
      tracks,
      lead: tracks[0],
      type:
        length === 1
          ? year < 2005
            ? "Single Album"
            : "數位單曲"
          : length <= 3
            ? "Single Album"
            : length <= 7
              ? "Mini Album"
              : "Full Album",
    };
    const releases = calendar.get(year) ?? [];
    releases.push(albums[id]);
    calendar.set(year, releases);
  }
  for (const [year, entries] of calendar) {
    const sorted = entries.sort((a, b) => b.sales - a.sales);
    awards.push({ year, name: "年度大賞", albumId: sorted[0].id });
    const rookie = sorted.find((a) =>
      acts.some((act) => act.id === a.performerId && act.date === a.releasedOn),
    );
    if (rookie) awards.push({ year, name: "新人獎", albumId: rookie.id });
  }
  assignCredits(w, Object.values(albums), int);
  w.albums = albums;
  w.awards = awards;
}
