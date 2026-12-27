import { test, expect } from "@playwright/test";
import { liquidity } from "../src/data/balance/npc";
import { random } from "../src/engine/random";
import { companySizes } from "../src/engine/companySize";
import { generate } from "../src/engine/world";
import { migrate } from "../src/engine/migration";
import { begin, runner } from "../src/engine/time";
import { npcSchedule } from "../src/engine/npc";
import { project } from "../src/platform/view";
import { validate } from "../src/engine/summary";
const game = (difficulty: "normal" | "hard" = "normal") =>
  generate(
    { mode: 1, difficulty, ceo: "金", name: "晨星", color: "#C15C8C" },
    42,
  );
test("NPC 核資、四大傾向、難度獨立與資訊邊界", () => {
  const w = game(),
    states = w.npc!;
  validate(w);
  expect(Object.keys(states)).toHaveLength(35);
  expect(states).toEqual(game("hard").npc);
  expect(
    Object.values(states)
      .slice(0, 4)
      .map((s) => s.traits),
  ).toEqual([
    [55, 70, 95, 55, 85, 60],
    [70, 40, 90, 95, 75, 55],
    [45, 65, 85, 60, 80, 85],
    [85, 95, 85, 90, 85, 65],
  ]);
  const ranges: Record<string, number[]> = {};
  for (const c of Object.values(w.companies)) {
    if (c.id === w.playerCompanyId) continue;
    expect(c.cashKRW).toBeGreaterThan(0);
    const size = c.profile!.size;
    (ranges[size] ??= []).push(c.cashKRW! / 1e8);
    expect(states[c.id].current.finance.monthly).toBeGreaterThan(0);
  }
  for (const values of Object.values(ranges))
    expect(new Set(values).size).toBeGreaterThan(1);
  const v = project(w);
  const publicData = JSON.stringify([v, ...v.byId.values()]);
  expect(publicData).not.toMatch(
    /"traits"|"funding"|"cashKRW"|"annualGoal"|"nextReview"|建立營運基準/,
  );
  expect(new Set(Object.values(states).map((s) => s.plan.id)).size).toBe(35);
  expect(new Set(Object.values(states).map((s) => s.nextReview)).size).toBe(7);
});
test("NPC 資源壓力、草稿隔離、週期與事件去重", () => {
  const w = game();
  const original = structuredClone(w.npc);
  const draft = begin(w, "week");
  runner(draft)(7);
  expect(w.npc).toEqual(original);
  expect(draft.songs).toBe(w.songs);
  expect(draft.people).toBe(w.people);
  expect(draft.contracts).toBe(w.contracts);
  const accounts = draft.finance.accounts;
  for (const c of Object.values(draft.companies)) {
    if (c.id === draft.playerCompanyId) continue;
    const rows = accounts[c.id].rows;
    expect(
      rows.every((x) => x.status === "已支付" && x.direction === "支出"),
    ).toBe(true);
    expect(c.cashKRW).toBe(
      w.companies[c.id].cashKRW! - rows.reduce((n, x) => n + x.amount, 0),
    );
  }
  const saved = migrate(structuredClone(draft));
  const evaluate = npcSchedule(saved);
  evaluate();
  const snapshot = structuredClone(saved.npc);
  evaluate();
  expect(saved.npc).toEqual(snapshot);
  const s = Object.values(saved.npc!).find(
    (s) => s.plan.goal !== "維持現金緩衝",
  )!;
  const id = s.plan.companyId;
  saved.companies[id].debtKRW = saved.companies[id].cashKRW;
  evaluate(id);
  expect(s.plan.status).toBe("暫停");
  const paused = structuredClone(s);
  evaluate(id);
  expect(s).toEqual(paused);
  expect(s.current.reputation).toBeNull();
  expect(s.current.trust).toBeNull();
  validate(saved);
});
test("NPC 跨月季年分日檢視，資金耗盡不補款或改動公司地位", () => {
  const w = game();
  const id = "company-1",
    company = w.companies[id],
    s = w.npc![id];
  company.cashKRW = 0;
  s.funding.amount = 0;
  const before = structuredClone(company.profile);
  const draft = begin(w, "week");
  runner(draft)(7);
  expect(draft.companies[id].cashKRW).toBe(0);
  expect(
    draft.finance.accounts[id].obligations!.some((x) => x.status === "未付款"),
  ).toBe(true);
  expect(draft.companies[id].profile).toEqual(before);
  validate(draft);
  const review = npcSchedule(draft);
  draft.gameDate = "2021-01-04";
  const state = draft.npc![id];
  const stability = state.trend.stability;
  review();
  expect(state.last).toMatchObject({
    week: draft.gameDate,
    month: "2021-01",
    quarter: "2021Q1",
    year: "2021",
  });
  expect(state.annualGoal).toBe("維持現金緩衝");
  expect(state.strategy).toBe("維持現金緩衝");
  expect(state.trend.stability).toBeCloseTo((stability * 5) / 6);
  const after = structuredClone(draft.npc);
  review();
  expect(draft.npc).toEqual(after);
  expect(
    Object.values(draft.npc!).filter((s) => s.last.year === "2021"),
  ).toHaveLength(5);
});

test("十個固定世界的正常核資、低流動性及舊檔重現", () => {
  const bands = [
    [4, 30],
    [22, 120],
    [100, 450],
    [1200, 2200],
  ];
  expect(liquidity.bands).toEqual(bands);
  expect(liquidity.thinChance).toBe(8);
  const thinBands = [
    [2, 4],
    [11, 20],
    [50, 90],
    [600, 1080],
  ];
  const stats = bands.map(() => ({
    normal: [] as number[],
    thin: [] as number[],
  }));
  const orders = new Set<string>();
  const seeds = [42, 101, 202, 303, 404, 505, 606, 707, 808, 909];
  for (const [index, seed] of seeds.entries()) {
    const mode = index % 5;
    const w = generate(
      { mode, difficulty: "normal", ceo: "金", name: "晨星", color: "#C15C8C" },
      seed,
    );
    expect(w.companies[w.playerCompanyId].cashKRW).toBe(
      [8, 30, 10, 150, 1500][mode] * 1e8,
    );
    const legacy = { ...w, companies: structuredClone(w.companies) };
    delete legacy.npc;
    const leaders: number[] = [];
    expect(Object.keys(w.npc!)).toHaveLength(35);
    for (const c of Object.values(w.companies)) {
      if (c.id === w.playerCompanyId) continue;
      legacy.companies[c.id].cashKRW = null;
      const tier = companySizes.indexOf(c.profile!.size);
      const [lo, hi] = bands[tier];
      const cash = c.cashKRW! / 1e8;
      expect(Number.isInteger(cash) && cash >= 1 && cash <= hi).toBe(true);
      // Replay the original two draws to classify exceptions independently of cash.
      const n = Number(c.id.slice(8));
      const rng = random(
        Math.imul(seed ^ Math.imul(n, 0x85ebca6b), 0x9e3779b1),
      );
      const draw = rng.int(0, 0xffffffff) / 2 ** 32;
      const thin = rng.int(1, 100) <= 8;
      if (thin) {
        const [min, max] = thinBands[tier];
        expect(cash).toBeGreaterThanOrEqual(min);
        expect(cash).toBeLessThanOrEqual(max);
        expect(cash).toBe(Math.round((lo * (50 + draw * 40)) / 100));
        stats[tier].thin.push(cash);
      } else {
        expect(cash).toBeGreaterThanOrEqual(lo);
        stats[tier].normal.push(cash);
      }
      if (tier === 3) leaders[n - 1] = cash;
    }
    console.log(seed, mode, leaders.join(" "));
    orders.add([0, 1, 2, 3].sort((a, b) => leaders[b] - leaders[a]).join());
    const restored = migrate(legacy);
    expect(restored.companies).toEqual(w.companies);
    expect(restored.npc).toEqual(w.npc);
  }
  expect(orders.size).toBeGreaterThan(1);
  console.log("orders", orders.size);
  for (const [i, { normal, thin }] of stats.entries()) {
    const hits = normal.filter((x) => x === bands[i][1]).length;
    expect(hits).toBeLessThan(normal.length * 0.15);
    expect(new Set(normal).size).toBeGreaterThan(5);
    console.log(
      companySizes[i],
      normal.length,
      Math.min(...normal),
      Math.max(...normal),
      "max hits",
      hits,
      "thin",
      thin,
    );
  }
  expect(stats.flatMap((x) => x.thin).length).toBeGreaterThan(0);
});
test("已核資舊檔保留零元及超出新區間的金額", () => {
  const w = game();
  delete w.npc;
  w.companies["company-1"].cashKRW = 0;
  w.companies["company-2"].cashKRW = 2236e8;
  const upgraded = migrate(w);
  expect(upgraded.companies).toEqual(w.companies);
  expect(migrate(upgraded)).toBe(upgraded);
});

test("星探舊薪資遷移同步預算，不改歷史帳目或重複調整", () => {
  const w = game();
  const scout = w.intake!.scouts.find((s) => s.company !== w.playerCompanyId)!;
  const id = scout.company;
  const legacy = structuredClone(w);
  const contract = Object.values(legacy.contracts).find(
    (c) => c.personId === scout.person,
  )!;
  contract.salaryKRW = 5000000;
  const state = legacy.npc![id];
  state.current.finance.monthly += 1;
  state.current.finance.runway = state.trend.stability = 1;
  state.plan.required.reserve += 1;
  const fixed = migrate(legacy);
  expect(fixed.npc).toEqual(w.npc);
  expect(fixed.contracts).toEqual(w.contracts);
  expect(contract.salaryKRW).toBe(5000000);
  expect(state.trend.stability).toBe(1);
  const draft = begin(fixed, "week");
  runner(draft)(7);
  const history = structuredClone(draft.finance);
  const npc = structuredClone(draft.npc);
  const old = structuredClone(draft);
  old.contracts[contract.id].salaryKRW = 5000000;
  const restored = migrate(old);
  expect(restored.finance).toEqual(history);
  expect(restored.npc![id].trend).toEqual(npc![id].trend);
  expect(migrate(restored).npc).toEqual(restored.npc);
  expect(migrate(draft).npc).toEqual(npc);
});
