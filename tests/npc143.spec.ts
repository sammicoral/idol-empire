import { test, expect } from "@playwright/test";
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
  for (const [size, values] of Object.entries(ranges)) {
    expect(new Set(values).size).toBeGreaterThan(1);
    console.log(
      size,
      Math.min(...values),
      Math.max(...values),
      values.length === 4 ? values : [],
    );
  }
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
