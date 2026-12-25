import { test, expect } from "@playwright/test";
import { generate } from "../src/engine/world";
import { core } from "../src/data/content/core";
import { validate, summary } from "../src/engine/summary";
import { levels } from "../src/data/balance";
import { rose, palette } from "../src/ui/colors";
const setup = {
  ceo: "김하늘",
  name: "櫻空",
  color: rose,
  difficulty: "normal" as const,
  mode: 0,
};
for (const [mode, [cash, artists, trainees, staff, debt]] of [
  [8, 0, 0, 0, 0],
  [30, 0, 12, 2, 0],
  [10, 10, 8, 3, 20],
  [150, 20, 30, 8, 0],
  [1500, 60, 75, 20, 0],
].entries()) {
  test("開局 " + mode, () => {
    const w = generate({ ...setup, mode }, 42 + mode);
    validate(w);
    expect(summary(w)).toMatchObject({
      artists,
      trainees,
      staff,
      company: { cashKRW: cash * 1e8, debtKRW: debt * 1e8 },
      stats: {
        其他公司: 35,
        出道團體: 80,
        出道藝人: 450,
        其中獨唱藝人: 40,
        練習生: 300,
        核心員工: 150,
        歷史歌曲: 3500,
      },
    });
    const ids = [
      w.companies,
      w.people,
      w.groups,
      w.memberships,
      w.contracts,
      w.songs,
      w.albums!,
    ].flatMap((table) => Object.keys(table));
    expect(new Set(ids).size).toBe(ids.length);
    expect(
      new Set(
        Object.values(w.contracts)
          .filter((c) => c.status === "active")
          .map((c) => c.personId),
      ).size,
    ).toBe(900);
    const members = Object.values(w.memberships).filter((m) => !m.leftOn);
    expect(new Set(members.map((m) => m.personId)).size).toBe(410);
    expect(
      Object.values(w.groups).every(
        (g) =>
          (g.brand?.disbandedOn && g.name !== "WILD CARD"
            ? g.membershipIds.length >= 2 && g.membershipIds.length <= 12
            : g.membershipIds.length ===
              (core.find((c) => c[1] === g.name)?.[9].length ??
                (Number(g.id.slice(6)) < 24 ? 4 : 5))) &&
          g.membershipIds.every(
            (id) => w.people[w.memberships[id].personId].debutOn === g.debutOn,
          ),
      ),
    ).toBeTruthy();
    expect(
      Object.values(w.people).every((p) => {
        const on = p.debutOn ?? w.gameDate;
        const age =
          Number(on.slice(0, 4)) -
          Number(p.birthDate.slice(0, 4)) -
          Number(on.slice(5) < p.birthDate.slice(5));
        return p.debutOn
          ? age >= 15 &&
              age <= (Number(p.id.slice(7)) < 93 ? 23 : 19) &&
              p.trainingStartOn! < p.debutOn
          : p.roles.includes("trainee")
            ? age >= 12 && age < 20
            : age >= 18;
      }),
    ).toBeTruthy();
    const acts: Record<string, { debutOn: string | null }> = {
      ...w.groups,
      ...w.people,
    };
    const songs = Object.values(w.songs);
    expect(new Set(songs.map((s) => s.releasedOn.slice(0, 4))).size).toBe(20);
    expect(
      songs.every((s) => {
        const act = acts[s.performerId];
        return act.debutOn! <= s.releasedOn && s.releasedOn < w.gameDate;
      }),
    ).toBeTruthy();
  });
}
test("種子與難度", () => {
  const a = generate(setup, 1);
  expect(JSON.stringify(a) === JSON.stringify(generate(setup, 1))).toBeTruthy();
  const fixed = generate(setup, 2).people["person-1"];
  expect(a.people["person-1"].identity).toEqual(fixed.identity);
  expect(a.people["person-1"].profile!.skills).toEqual(fixed.profile!.skills);
  expect(a.people["person-151"]).not.toEqual(
    generate(setup, 2).people["person-151"],
  );
  for (const difficulty of ["easy", "normal", "hard"] as const)
    expect(generate({ ...setup, difficulty }, 0).settings.difficulty).toBe(
      difficulty,
    );
  expect(levels.hard).toEqual({
    name: "困難",
    cost: 1.15,
    recruit: 1,
    promotion: 1,
    risk: 1,
    churn: 1,
    finance: 1,
  });
});
test("極端代表色對比", () => {
  for (const color of ["#000000", "#FFFFFF", "#FFFF00", "#12AABD", rose])
    for (const dark of [true, false]) {
      const tokens = palette(color, dark) as Record<string, string>;
      const lum = (s: string) =>
        s
          .match(/\d+/g)!
          .map(Number)
          .reduce(
            (sum, n, i) =>
              sum +
              [0.2126, 0.7152, 0.0722][i] *
                (n <= 10 ? n / 3294.6 : ((n / 255 + 0.055) / 1.055) ** 2.4),
            0,
          );
      const a = lum(tokens["--accent"]) + 0.05,
        b =
          lum(tokens["--bg"] === "#F9F3F6" ? "249 243 246" : tokens["--bg"]) +
          0.05;
      expect(Math.max(a / b, b / a)).toBeGreaterThanOrEqual(4.5);
    }
});
test("跨種子檢查及損壞關聯拒絕", () => {
  test.setTimeout(120000);
  for (let i = 0; i < 50; i++) {
    const w = generate({ ...setup, mode: i % 5 }, i);
    validate(w);
    expect(new Set(Object.values(w.people).map((p) => p.legalName)).size).toBe(
      Object.keys(w.people).length,
    );
  }
  const w = generate(setup, 8);
  delete w.people["person-0"];
  expect(() => validate(w)).toThrow();
});
