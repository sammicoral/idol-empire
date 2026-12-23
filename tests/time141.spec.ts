import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { generate } from "../src/engine/world";
import type { World } from "../src/engine/model";
import {
  begin,
  runner,
  resolveDecision,
  destination,
} from "../src/engine/time";
import { age, plusMonths, week } from "../src/engine/calendar";
import { validate } from "../src/engine/summary";
import { migrate } from "../src/engine/migration";
const game = (
  mode = 1,
  difficulty: World["settings"]["difficulty"] = "normal",
) =>
  generate({ mode, difficulty, ceo: "金", name: "晨星", color: "#C15C8C" }, 42);
test.setTimeout(90000);
test("五種開局及三種難度使用同一星期日", () => {
  for (const mode of [0, 1, 2, 3, 4]) {
    const w = game(mode, (["easy", "normal", "hard"] as const)[mode % 3]);
    validate(w);
    expect(w.gameDate).toBe("2020-01-05");
    expect(Object.keys(w.songs)).toHaveLength(3500);
  }
});
test("推進至下週只結算到週六，跨月及跨年仍抵達星期日", () => {
  const w = game();
  let current = w;
  for (let i = 0; i < 7; i++) {
    const draft = begin(current, "week"),
      ends: string[] = [];
    runner(draft, (_, step) => ends.push(step))(7);
    expect(draft.gameDate).toBe("2020-01-12");
    expect(ends.filter((s) => s === "day:end")).toHaveLength(7 - i);
    expect(ends.filter((s) => s === "week:end")).toHaveLength(1);
    const day = begin(current, "day");
    runner(day)(1);
    current = day;
  }
  expect(destination(current, "week")).toBe("2020-01-19");
  for (const [gameDate, target] of [
    ["2020-01-31", "2020-02-02"],
    ["2020-12-31", "2021-01-03"],
  ]) {
    expect(destination({ ...w, gameDate }, "week")).toBe(target);
  }
});
test("指定日期含首尾，短月與閏年按曆月計算，續行不重新限縮", () => {
  const w = game();
  for (const [gameDate, min, max, after] of [
    ["2020-01-05", "2020-01-06", "2020-02-05", "2020-02-06"],
    ["2020-01-31", "2020-02-01", "2020-02-29", "2020-03-01"],
    ["2021-01-31", "2021-02-01", "2021-02-28", "2021-03-01"],
  ]) {
    const world = { ...w, gameDate };
    for (const date of [min, max])
      expect(destination(world, { date })).toBe(date);
    for (const date of [gameDate, after])
      expect(() => destination(world, { date })).toThrow();
  }
  expect(() => begin(w, { date: "2020-02-06" })).toThrow();
  w.clock!.target = "2020-04-10";
  w.clock!.agenda = [
    { id: "existing", date: "2020-01-06", level: 1, title: "測試" },
  ];
  const draft = begin(w);
  expect(runner(draft)(2)).toBe("blocked");
  const resumed = resolveDecision(migrate(draft), "existing");
  runner(resumed)(120);
  expect(resumed.gameDate).toBe("2020-04-10");
});
test("逐日等同一週、日曆邊界、空行程與無效日期", () => {
  const w = game(),
    weekly = begin(w, "week");
  runner(weekly)(7);
  let daily = w;
  for (let i = 0; i < 7; i++) {
    const next = begin(daily, "day");
    runner(next)(1);
    daily = next;
  }
  expect(daily.clock).toEqual(weekly.clock);
  expect(daily.gameDate).toBe(weekly.gameDate);
  expect(weekly.gameDate).toBe("2020-01-12");
  expect([daily.weekIndex, weekly.weekIndex]).toEqual([1, 1]);
  expect(week("2020-01-11")[0].date).toBe(w.gameDate);
  for (const date of ["2020-01-01", "2020-01-05", "2021-02-29", "abc"])
    expect(() => begin(w, { date })).toThrow();
  expect(() => begin(w, "next")).toThrow();
  expect(plusMonths("2020-01-31", 1)).toBe("2020-02-29");
  expect(plusMonths("2021-01-31", 1)).toBe("2021-02-28");
  expect(age("2000-01-06", w.gameDate)).toBe(19);
  w.clock!.agenda = [
    {
      id: "year",
      title: "測試",
      date: "2021-01-01",
      important: true,
      level: 3,
    },
  ];
  const year = begin(w, "next"),
    steps: string[] = [];
  runner(year, (v, key) => steps.push(v.gameDate + key))(400);
  expect(steps.filter((s) => s.endsWith("day:end"))).toHaveLength(362);
  expect(steps.filter((s) => s.endsWith("month:end"))).toHaveLength(12);
  expect(steps.filter((s) => s.endsWith("quarter:end"))).toHaveLength(4);
  expect(steps.filter((s) => s.startsWith("2020-02-29"))).toEqual([
    "2020-02-29day:start",
    "2020-02-29day:end",
    "2020-02-29week:end",
    "2020-02-29month:end",
  ]);
  expect(steps.slice(-4)).toEqual(
    ["day", "month", "quarter", "year"].map((k) => "2020-12-31" + k + ":end"),
  );
  expect(new Set(steps).size).toBe(steps.length);
  expect(year.annualHits).toBe(w.annualHits);
  validate(year);
});
test("行程中斷與決策存檔均可續行，不重複結算", () => {
  const w = game();
  w.clock!.agenda = [1, 2, 3].map((k, i) => ({
    id: String(k),
    date: "2020-01-11",
    title: "測試",
    level: i === 1 ? 1 : 3,
  }));
  expect(destination(w, "next")).toBe("2020-01-11");
  const draft = begin(w, "week"),
    log: string[] = [];
  const hook = (s: World, key: string) => log.push(s.gameDate + key);
  expect(runner(draft, hook)(7)).toBe("blocked");
  expect(draft.gameDate).toBe("2020-01-11");
  const saved = migrate(structuredClone(draft));
  expect(() => begin(saved, "week")).toThrow();
  const decision = resolveDecision(saved, "2");
  expect(() => resolveDecision(decision, "2")).toThrow();
  const resumed = begin(migrate(structuredClone(decision)));
  runner(resumed, hook)(7);
  expect(resumed.gameDate).toBe("2020-01-12");
  expect(log.filter((s) => s.endsWith("day:start"))).toHaveLength(7);
  expect(log.filter((s) => s.endsWith("appointment"))).toHaveLength(2);
  expect(log.filter((s) => s.endsWith("week:end"))).toHaveLength(1);
  validate(resumed);
});
test("安全停止、跨年提醒一次且不退訓", () => {
  const w = game();
  w.clock!.agenda = [
    {
      id: "future",
      title: "測試",
      date: "2030-01-05",
      important: true,
      level: 3,
    },
  ];
  const draft = begin(w, "month"),
    step = runner(draft);
  step(14);
  expect(step(5, true)).toBe("stopped");
  expect(draft.gameDate).toBe("2020-01-19");
  expect(draft.clock.target).toBeUndefined();
  const restarted = begin(migrate(draft), "next");
  runner(restarted)(4000);
  expect(restarted.clock.reminders).toHaveLength(36);
  expect(
    new Set(restarted.clock.reminders.map((r) => r.personId + r.days)),
  ).toHaveProperty("size", 36);
  expect(restarted.people).toBe(w.people);
  validate(restarted);
});
test("V0.1.3.5 舊檔讀取及跨週", () => {
  const w: World = process.env.OLD135
    ? JSON.parse(readFileSync(process.env.OLD135, "utf8"))
    : game();
  if (!process.env.OLD135) {
    delete w.clock;
    w.gameDate = "2020-01-01";
    for (const c of Object.values(w.contracts))
      if (c.startOn === "2020-01-05") c.startOn = w.gameDate;
  }
  const before = JSON.stringify(w),
    old = migrate(w);
  expect(JSON.stringify(old) === before).toBe(true);
  const advanced = begin(old, "week");
  runner(advanced)(7);
  expect(advanced.gameDate).toBe("2020-01-05");
  expect(advanced.weekIndex).toBe(1);
  validate(advanced);
  expect(advanced.songs).toBe(w.songs);
});
async function loadMobile(page: import("@playwright/test").Page, w: World) {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./");
  await page.getByText("開始新遊戲").waitFor();
  await page.evaluate(
    (w) =>
      new Promise<void>((ok, no) => {
        const r = indexedDB.open("idol-empire", 1);
        r.onsuccess = () => {
          const tx = r.result.transaction("games", "readwrite");
          tx.objectStore("games").put(w, "initial");
          tx.oncomplete = () => {
            r.result.close();
            ok();
          };
          tx.onabort = () => no();
        };
      }),
    w,
  );
  await page.reload();
  await page.getByText("繼續遊戲").click();
}
test("手機明暗模式日期選單、關閉圖示及欄位對齊", async ({ page }) => {
  await loadMobile(page, game());
  for (const theme of ["light", "dark"]) {
    await page.evaluate(
      (t) => localStorage.setItem("idol-empire.theme", t),
      theme,
    );
    await page.reload();
    for (const width of [320, 390]) {
      await page.setViewportSize({ width, height: 640 });
      await expect(page.locator(".managed")).toHaveAttribute(
        "data-theme",
        theme,
      );
      await expect(
        page.getByRole("button", { name: "推進至下週" }),
      ).toBeVisible();
      await page.getByRole("button", { name: "其他推進方式" }).click();
      const dialog = page.getByRole("dialog", { name: "時間推進" });
      const close = dialog.getByRole("button", { name: "關閉" });
      await expect(close.locator("svg")).toBeVisible();
      expect((await close.locator("svg").boundingBox())?.width).toBe(20);
      await expect(
        dialog.getByRole("button", { name: /下一個重要行程/ }),
      ).toBeDisabled();
      const box = await close.boundingBox();
      expect(Math.min(box!.width, box!.height)).toBeGreaterThanOrEqual(44);
      const input = dialog.getByLabel("指定日期", { exact: true });
      await expect(input).toHaveAttribute("min", "2020-01-06");
      await expect(input).toHaveAttribute("max", "2020-02-05");
      const a = await input.boundingBox(),
        b = await dialog
          .getByRole("button", { name: "推進一天" })
          .boundingBox();
      expect([a!.x, a!.width]).toEqual([b!.x, b!.width]);
      expect(
        await dialog.evaluate(
          (d) =>
            d.scrollWidth <= d.clientWidth &&
            document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      await close.click();
    }
  }
});
test("390px 雙擊防護、重載、指定日期上限、重要行程停止及寫入失敗", async ({
  page,
}) => {
  const w = game();
  w.clock!.agenda = [
    {
      id: "future",
      title: "測試",
      date: "2050-01-01",
      important: true,
      level: 3,
    },
  ];
  await loadMobile(page, w);
  const bar = page.locator(".datebar time"),
    button = (name: string) => page.getByRole("button", { name, exact: true });
  await expect(bar).toContainText("2020.01.05");
  await button("推進至下週").evaluate((el) => {
    (el as HTMLButtonElement).click();
    (el as HTMLButtonElement).click();
  });
  await expect(bar).toContainText("2020.01.12", { timeout: 15000 });
  await page.reload();
  await expect(bar).toContainText("第 2 週");
  await button("其他推進方式").click();
  const field = page.getByLabel("指定日期", { exact: true });
  await expect(field).toHaveAttribute("min", "2020-01-13");
  await expect(field).toHaveAttribute("max", "2020-02-12");
  await field.fill("2020-02-13");
  await expect(page.getByRole("alert")).toContainText("一個曆月");
  await expect(button("推進至指定日期")).toBeDisabled();
  await field.fill("2020-02-12");
  await button("推進至指定日期").click();
  await expect(bar).toContainText("2020.02.12", { timeout: 15000 });
  await button("其他推進方式").click();
  await page.getByRole("button", { name: /下一個重要行程/ }).click();
  await button("停止推進").click();
  await expect(page.getByRole("dialog")).toHaveCount(0, { timeout: 15000 });
  const stopped = await bar.innerText();
  expect(stopped).not.toContain("2050");
  await page.reload();
  await expect(bar).toBeVisible();
  expect(await bar.innerText()).toBe(stopped);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.evaluate(() => {
    IDBObjectStore.prototype.put = function () {
      this.transaction.abort();
      throw Error("test");
    };
  });
  await button("推進至下週").click();
  await expect(page.getByRole("alert")).toContainText("未開始推進");
  expect(await bar.innerText()).toBe(stopped);
});

test("緊急事件在 IndexedDB 重載後延續原目標", async ({ page }) => {
  const w = game();
  w.clock!.agenda = [
    { id: "preview", title: "測試決策", date: "2020-01-08", level: 1 },
  ];
  await loadMobile(page, w);
  await page.getByRole("button", { name: "推進至下週" }).click();
  const dialog = page.getByRole("dialog", { name: "緊急決策" });
  await expect(dialog).toContainText("2020-01-12", { timeout: 15000 });
  await page.reload();
  await expect(dialog).toContainText("測試決策");
  await page.getByText("確認處理並繼續").click();
  const bar = page.locator(".datebar time");
  await expect(bar).toContainText("2020.01.12", { timeout: 15000 });
  await page.reload();
  await expect(bar).toContainText("2020.01.12");
});
