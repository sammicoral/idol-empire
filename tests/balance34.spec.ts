import { test, expect } from "@playwright/test";
import assert from "node:assert/strict";
import { generate } from "../src/engine/world";
import { validate, summary } from "../src/engine/summary";
import {
  annualBase,
  coreTargets,
  baseline,
  yearsBand,
} from "../src/engine/discography";
import { hitIndex, settle, initialInputs } from "../src/engine/hits";
import type { Act } from "../src/engine/music";

const setup = {
  name: "星空",
  ceo: "韓青",
  difficulty: "normal" as const,
  color: "#C15C8C",
  mode: 0,
};
test("五種開局各兩個世界的歷史曲庫與事業窗口", () => {
  const distribution: Record<string, number> = {};
  let ordinary = 0,
    below = 0;
  for (let seed = 0; seed < 10; seed++) {
    const w = generate({ ...setup, mode: seed % 5 }, seed);
    validate(w);
    assert.deepEqual(
      Object.values(summary(w).stats),
      [35, 80, 450, 40, 300, 150, 3500],
    );
    const songs = Object.values(w.songs),
      groups = Object.values(w.groups).filter((g) => g.brand!.history);
    assert.equal(new Set(songs.map((s) => s.id)).size, 3500);
    assert.equal(groups.length, 20);
    assert.equal(
      Object.values(w.people).filter((p) => p.retirement).length,
      15,
    );
    assert(
      new Set(
        groups
          .filter((g) => g.name !== "WILD CARD")
          .map((g) => g.membershipIds.length),
      ).size > 1,
    );
    assert(new Set(groups.map((g) => g.brand!.disbandedOn!.slice(5))).size > 1);
    const stars = Object.values(w.groups).filter(
      (g) =>
        !g.brand!.history &&
        !coreTargets[g.name] &&
        g.brand!.grade.startsWith("S"),
    );
    assert(stars.length <= 3 && stars.every((g) => g.brand!.grade === "S"));
    assert.equal(
      new Set(stars.map((g) => g.debutOn.slice(0, 4))).size,
      stars.length,
    );
    const selected = new Set(Object.values(w.annualHits!).flat());
    annualBase.forEach((base, i) => {
      const count = songs.filter(
        (s) => +s.releasedOn.slice(0, 4) === 2000 + i,
      ).length;
      assert(Math.abs(count - base) <= base * 0.15);
      const hits = w.annualHits![2000 + i];
      assert(hits.length >= 5 && hits.length <= 8);
    });
    const releases = Object.values(w.albums!);
    const acts = new Map<string, typeof releases>();
    for (const a of releases) {
      const list = acts.get(a.performerId) ?? [];
      list.push(a);
      acts.set(a.performerId, list);
    }
    assert.equal(acts.size, 155);
    for (const [id, albums] of acts) {
      const g = w.groups[id as keyof typeof w.groups],
        p = w.people[id as keyof typeof w.people];
      const history = g?.brand?.history ?? p?.retirement;
      const grade = history?.peak ?? g?.brand?.grade ?? p.profile!.soloGrade!;
      const debut = g?.debutOn ?? p.debutOn!;
      const tracks = albums.flatMap((a) => a.tracks);
      for (const a of albums) {
        assert(
          a.releasedOn >= debut &&
            a.releasedOn >= "2000-01-01" &&
            a.releasedOn < (history?.end ?? "2020-01-01"),
        );
        assert(
          a.tracks.every(
            (t) =>
              w.songs[t].releasedOn === a.releasedOn &&
              w.songs[t].performerId === id,
          ),
        );
      }
      for (const t of tracks)
        if (selected.has(t)) {
          assert(!["E", "F"].includes(grade));
          distribution[grade] = (distribution[grade] ?? 0) + 1;
        }
      if (g?.name === "BIGBANG") {
        for (let y = 2008; y <= 2016; y++) {
          const releases = tracks.filter((t) =>
            w.songs[t].releasedOn.startsWith(String(y)),
          );
          if (releases.length)
            assert(w.annualHits![y].some((t) => releases.includes(t)));
        }
      }
      const range = g && coreTargets[g.name];
      if (range) assert(tracks.length >= range[0] && tracks.length <= range[1]);
      if (g?.name === "Stray Kids") {
        assert.equal(grade, "S");
        assert(tracks.length >= 15 && tracks.length <= 20);
        assert(albums.some((a) => a.type === "Full Album"));
        assert.equal(albums[0].releasedOn, debut);
        assert(albums.some((a) => a.releasedOn.startsWith("2019")));
      } else if (!history && grade.startsWith("S")) {
        assert(
          tracks.length >= 30 &&
            albums.filter((a) => a.type === "Full Album").length >= 2,
        );
      } else if (!history && !range) {
        ordinary++;
        if (
          tracks.length <
          baseline[
            yearsBand(
              (Date.parse("2019-12-31") - Date.parse(debut)) / 31557600000,
            )
          ]
        )
          below++;
      }
    }
  }
  console.log({ distribution, ordinary, below });
});
test("初始排除低人氣，未來 E、F 均可獲選且只保障演出事業", () => {
  const w = generate(setup, 0);
  const acts: Act[] = Object.values(w.groups)
    .slice(0, 2)
    .map((g, i) => ({
      id: g.id,
      company: g.companyId,
      grade: i ? "E" : "F",
      date: g.debutOn,
      market: "韓國",
      concept: "青春",
    }));
  const songs = acts.map((a) =>
    Object.values(w.songs).find((s) => s.performerId === a.id)!,
  );
  w.songs = Object.fromEntries(songs.map((s) => [s.id, s]));
  w.annualHits = {};
  expect(initialInputs(w, acts)).toEqual([]);
  expect(
    initialInputs(
      w,
      acts.map((a) => ({ ...a, end: "2019-12-31", grade: "A", peak: a.grade })),
    ),
  ).toEqual([]);
  expect(acts.map((a) => a.grade)).toEqual(["F", "E"]);
  settle(
    w,
    "2021-01-01",
    songs.map((s) => ({
      id: s.id,
      year: 2020,
      days: 40,
      wins: 10,
      discussion: 500,
      quality: 90,
      popularity: 5,
    })),
  );
  const index = hitIndex(w);
  for (const a of acts) {
    expect(index.grade(a.id, a.grade)).toBe("D");
    expect(index.grade(a.id, "B")).toBe("B");
  }
  expect(index.grade("person-0", "F")).toBe("F");
});
