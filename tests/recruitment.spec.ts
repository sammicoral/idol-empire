import { createHash } from "node:crypto";
import { test, expect } from "@playwright/test";
import { generate } from "../src/engine/world";
import { begin, runner } from "../src/engine/time";
import { validate } from "../src/engine/summary";
import { migrate } from "../src/engine/migration";
import { quote, launch, sizes, type Options } from "../src/engine/recruitment";
import { project } from "../src/platform/view";
import { href } from "../src/platform/routes";
import { report } from "../src/engine/finance";

const game = () =>
  generate(
    {
      name: "晨星",
      ceo: "青",
      difficulty: "normal",
      mode: 1,
      color: "#128578",
    },
    42,
  );
const opts: Options = {
  size: "中型",
  region: "海外",
  gender: "女",
  focus: "Dance",
};
test("地區費率、大小場額度、跨季與跨年按開始日期", () => {
  const w = game();
  for (const [size, fee, limit] of [
    ["小型", 5e6, 3],
    ["中型", 2e7, 2],
    ["大型", 6e7, 1],
  ] as const) {
    const o = { ...opts, size };
    expect(quote(w, o).fee).toBe(fee * 1.5);
    expect(quote(w, { ...o, region: "國內" }).fee).toBe(fee);
    expect(quote(w, o).name).toBe(
      "2020 晨星 " + (size === "大型" ? "" : "Q1 ") + "海外" + size + "選秀",
    );
    let next = w;
    for (let i = 0; i < limit; i++) {
      const start = ["2020-01-05", "2020-04-05", "2020-07-05"][i];
      while (next.gameDate < start) {
        const week = begin(next, "week");
        expect(runner(week)(7)).toBe("done");
        next = week;
      }
      expect(next.gameDate).toBe(start);
      const paid = launch(next, o);
      expect(paid.companies[w.playerCompanyId].cashKRW).toBe(
        next.companies[w.playerCompanyId].cashKRW! - fee * 1.5,
      );
      expect(() => launch(paid, { ...o, size: "大型" })).toThrow("進行中");
      const d = begin(paid, "week");
      runner(d)(7);
      const count = d.recruitment!.events.at(-1)!.candidateIds!.length;
      expect(count).toBeGreaterThanOrEqual(sizes[size].min);
      expect(count).toBeLessThanOrEqual(sizes[size].max);
      validate(d);
      next = d;
      expect(quote(next, o).error).toContain(i + 1 === limit ? "今年" : "本季");
    }
    expect(quote({ ...next, gameDate: "2021-01-05" }, o).remaining).toBe(limit);
  }
  w.companies[w.playerCompanyId].cashKRW = 0;
  expect(() => launch(w, opts)).toThrow("資金不足");
  expect(w.clock?.agenda).toEqual([]);
});
test("舊檔、七日報告、單次扣款、候選保密及月更新", () => {
  const w = game();
  const original = w.recruitment!;
  delete w.recruitment;
  const old = migrate(w);
  expect(migrate(old)).toBe(old);
  expect(old.recruitment).toEqual(original);
  expect(old.people).toBe(w.people);
  expect(old.songs).toBe(w.songs);
  const started = launch(old, opts);
  validate(started);
  expect(old.companies[w.playerCompanyId].cashKRW).toBe(3e9);
  expect(started.recruitment!.pool).toHaveLength(576);
  expect(
    project(started)
      .calendar("2020-01-05", "2020-01-12")
      .filter((x) => x.category === "招募"),
  ).toHaveLength(8);
  const draft = begin(started, "week");
  runner(draft)(6);
  expect(draft.recruitment!.events[0].candidateIds).toBeUndefined();
  const resumed = begin(migrate(JSON.parse(JSON.stringify(draft))));
  runner(resumed)(1);
  runner(draft)(1);
  validate(resumed);
  expect(resumed.recruitment).toEqual(draft.recruitment);
  const v = project(resumed);
  expect(
    v.messages.some((x) => x.page === "人才招募" && x.date === "2020-01-12"),
  ).toBe(true);
  expect(v.tasks.some((t) => t.page === "人才招募")).toBe(true);
  const candidates = v.recruitment.events[0].candidates!;
  expect(resumed.recruitment!.pool.length + candidates.length).toBe(576);
  expect(new Set(candidates.map((t) => t.id)).size).toBe(candidates.length);
  for (const c of candidates) {
    expect(c.gender).toBe("女");
    expect(c.residence).not.toBe("韓國");
    expect(c.age).toBeGreaterThanOrEqual(12);
    expect(c.age).toBeLessThanOrEqual(18);
    expect(Object.keys(c).sort()).toEqual([
      "age",
      "appearance",
      "birth",
      "gender",
      "id",
      "name",
      "nationality",
      "residence",
    ]);
  }
  expect(
    report(resumed)
      .rows.filter((x) => x.item === "公開選秀")
      .map((x) => x.amount),
  ).toEqual([3e7]);
  const beforeMonth = JSON.stringify(resumed.recruitment);
  let later = resumed;
  for (let i = 0; i < 3; i++) {
    later = begin(later, "week");
    runner(later)(7);
  }
  validate(later);
  expect(JSON.stringify(resumed.recruitment) === beforeMonth).toBe(true);
  expect(later.recruitment!.serial).toBe(original.serial + 24);
  expect(project(later).recruitment.events).toEqual(v.recruitment.events);
  expect(started.recruitment!.events[0].candidateIds).toBeUndefined();
  const trainees = Object.values(w.contracts).filter(
    (c) => c.kind === "trainee",
  );
  expect(trainees).toHaveLength(300);
  expect(v.lists.練習生).toHaveLength(12);
  for (const x of trainees.filter((c) => c.companyId !== w.playerCompanyId)) {
    expect(v.byId.has(x.personId)).toBe(false);
    expect(v.search.some((y) => y.id === x.personId)).toBe(false);
  }
});
test("難度只調整適用日常費率，選秀與人才一致", () => {
  const w = game();
  const results = (["easy", "normal", "hard"] as const).map((difficulty) => {
    const initial = generate(
      { ...w.settings, name: "晨星", ceo: "青", color: "#128578", difficulty },
      42,
    );
    const draft = begin(launch(initial, opts), "week");
    runner(draft)(7);
    return draft;
  });
  for (const x of results)
    expect(x.recruitment).toEqual(results[0].recruitment);
  expect(
    results.map(
      (x) => report(x).rows.find((row) => row.item === "練習生培育")?.amount,
    ),
  ).toEqual([0.85, 1, 1.15].map((f) => 12 * 50000 * 7 * f));
  const monthly = results.map((x) => report(x).monthly);
  expect(monthly[0]).toBeLessThan(monthly[1]);
  expect(monthly[1]).toBeLessThan(monthly[2]);
});
test("手機招募入口、實際保存、報告與詳情", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("./");
  const legacy = game();
  delete legacy.recruitment;
  const file = {
    format: "idol-empire/save",
    version: 1,
    gameVersion: "0.1.5.2",
    schemaVersion: 1,
    name: "上一版",
    world: legacy,
    exportedAt: new Date().toISOString(),
    checksum: createHash("sha256").update(JSON.stringify(legacy)).digest("hex"),
  };
  await page.locator("input[type=file]").setInputFiles({
    name: "world.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(file)),
  });
  await page.getByRole("button", { name: "讀取存檔" }).click();
  await page.locator(".datebar").waitFor();
  await page.evaluate((h) => (location.hash = h), href("練習生"));
  await page.getByText("招募中心 →").click();
  await page.getByRole("button", { name: "公開選秀" }).click();
  await page.getByLabel("原居住地區").selectOption({ label: "海外" });
  await page.getByLabel("活動規模").selectOption({ label: "中型" });
  await expect(page.locator(".recruit")).toContainText(
    "2020 晨星 Q1 海外中型選秀",
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
  await page.getByRole("button", { name: /舉辦選秀/ }).click();
  await page.getByText("取消", { exact: true }).click();
  await expect(page.locator(".recruit")).toContainText("年度剩餘 2 / 2");
  await page.getByRole("button", { name: /舉辦選秀/ }).click();
  await page.getByText("確認扣款").click();
  await expect(page.locator(".recruit")).toContainText("已扣款");
  await page.reload();
  await expect(page.locator(".recruit")).toContainText("進行中");
  await page.getByRole("button", { name: "推進至下週" }).click();
  await page.locator(".recruit details > summary").first().click();
  const detail = page.locator(".applicant").first();
  await detail.locator("summary").click();
  await expect(detail).toContainText("外貌");
  await expect(detail).not.toContainText(/天賦|潛力|家庭/);
  const first = await detail.innerText();
  await page.setViewportSize({ width: 390, height: 780 });
  await page.evaluate(() => localStorage.setItem("idol-empire.theme", "dark"));
  await page.reload();
  await page.locator(".recruit details > summary").first().click();
  await detail.locator("summary").click();
  expect(await detail.innerText()).toBe(first);
  await expect(page.locator(".managed")).toHaveAttribute("data-theme", "dark");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
});

test("跨年選秀按開始日計次，月初更新不污染存檔，損毀報告不得匯入", () => {
  const base = game();
  base.gameDate = "2020-12-27";
  base.weekIndex = 51;
  delete base.recruitment;
  const w = migrate(base),
    options: Options = {
      size: "大型",
      region: "國內",
      gender: "男",
      focus: "創作",
    };
  const paid = launch(w, options);
  const old = JSON.stringify(paid.recruitment);
  const week = begin(paid, "week");
  expect(runner(week)(7)).toBe("done");
  expect(week.gameDate).toBe("2021-01-03");
  expect(quote(week, options).remaining).toBe(1);
  expect(JSON.stringify(paid.recruitment) === old).toBe(true);
  expect(week.recruitment!.events[0].name).toBe("2020 晨星 國內大型選秀");
  const list = project(week).recruitment.events[0].candidates!;
  expect(list.every((c) => c.gender === "男" && c.residence === "韓國")).toBe(
    true,
  );
  validate(week);
  const ids = week.recruitment!.events[0].candidateIds!;
  ids[1] = ids[0];
  expect(() => migrate(week)).toThrow("招募資料異常");
});
