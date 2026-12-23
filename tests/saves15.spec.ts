import { readFileSync } from "node:fs";
import { test, expect, type Page } from "@playwright/test";
import { generate } from "../src/engine/world";
import { begin, runner } from "../src/engine/time";
import { href } from "../src/platform/routes";
import type { Save } from "../src/save";

test.setTimeout(120000);
const world = () =>
  generate(
    {
      name: "月光",
      ceo: "林青",
      mode: 1,
      difficulty: "normal",
      color: "#128578",
    },
    42,
  );
async function upload(page: Page, data: unknown) {
  await page
    .locator("input[type=file]")
    .setInputFiles({
      name: "world.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(data)),
    });
}
async function index(page: Page) {
  return page.evaluate(
    () =>
      new Promise<Save[]>((ok, no) => {
        const r = indexedDB.open("idol-empire");
        r.onsuccess = () => {
          const a = r.result
            .transaction("games")
            .objectStore("games")
            .get("saves");
          a.onsuccess = () => ok(a.result ?? []);
          a.onerror = () => no();
          r.result.close();
        };
      }),
  );
}
const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const route = (page: Page, to: string) =>
  page.evaluate((hash) => (location.hash = hash), href(to));
test("週月邊界、恢復、另存、舊分頁及 JSON 獨立副本", async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 320, height: 620 });
  await page.goto("./");
  let w = world();
  for (let i = 0; i < 3; i++) {
    const d = begin(w, "week");
    runner(d)(7);
    w = d;
  }
  await upload(page, w);
  await page.locator("article").waitFor();
  await page.locator("summary").click();
  await expect(page.locator(".shelf")).toContainText("尚無備份");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
  await button(page, "載入遊戲").click();
  const other = await context.newPage();
  await other.goto("./");
  await button(other, "繼續遊戲").click();
  await other.locator(".datebar").waitFor();
  await button(page, "推進至下週").click();
  await expect(page.locator(".datebar")).toContainText("2020.02.02", {
    timeout: 15000,
  });
  const [s] = await index(page);
  expect(s.backups.previous?.date).toBe("2020-01-26");
  expect(s.backups.month?.date).toBe("2020-02-01");
  expect(s.backups.week?.key).toBe(s.current.key);
  await button(other, "推進一日").click();
  await expect(other.getByRole("alert")).toContainText("其他分頁");
  await other.reload();
  await other.locator(".datebar").waitFor();
  await route(page, "存檔管理");
  await button(page, "手動存檔").click();
  await expect(page.locator(".shelf")).toContainText("存檔成功");
  expect((await index(page))[0].backups).toEqual(s.backups);
  page.once("dialog", (d) => d.accept("分支"));
  await button(page, "另存新檔").click();
  await page.locator(".backhome").waitFor();
  await button(page, "推進一日").click();
  await expect(page.locator(".datebar")).toContainText("2020.02.03", {
    timeout: 15000,
  });
  await page.locator(".backhome").click();
  await button(page, "載入遊戲").click();
  const original = page
    .locator("article")
    .filter({ has: page.getByRole("heading", { name: "月光", exact: true }) });
  await original.locator("summary").click();
  page.once("dialog", (d) => d.accept());
  await original.getByText("恢復完整月結算").click();
  await expect(original.locator("strong")).toContainText("2020-02-01");
  const restored = (await index(page)).find((x) => x.id === s.id)!;
  expect(restored.backups.week).toBeUndefined();
  expect(restored.backups.previous?.key).toBe(s.current.key);
  expect((await index(page)).find((x) => x.name === "分支")?.current.date).toBe(
    "2020-02-03",
  );
  await button(other, "推進一日").click();
  await expect(other.getByRole("alert")).toContainText("其他分頁");
  const download = page.waitForEvent("download");
  await original.getByText("匯出存檔").click();
  const file = await (await download).path();
  const data = JSON.parse(readFileSync(file, "utf8"));
  expect(data.world.gameDate).toBe("2020-02-01");
  expect(data.world.office.reports).toHaveLength(3);
  expect(data.world.clock.target).toBeUndefined();
  expect(
    data.world.finance.accounts[data.world.playerCompanyId].rows,
  ).toBeDefined();
  expect(data.world.npc).toBeDefined();
  await upload(page, { ...data, world: { ...data.world, rngState: 0 } });
  await expect(page.getByRole("alert")).toContainText("損毀");
  expect(await index(page)).toHaveLength(2);
  await page.locator("input[type=file]").setInputFiles(file);
  await expect(page.locator("article")).toHaveCount(3);
  const entries = await index(page);
  expect(new Set(entries.map((x) => x.id)).size).toBe(3);
  expect(entries[0].backups).toEqual({});
  await original.first().getByText("複製存檔").click();
  await expect(page.locator("article")).toHaveCount(4);
});
test("拒絕損毀與未來版本、空間不足回滾、容量競爭及刪除", async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("./");
  await page.getByLabel("切換至深色主題").click();
  await upload(page, { schemaVersion: 2 });
  await expect(page.getByRole("alert")).toContainText("版本");
  const w = world();
  await upload(page, { ...w, people: {} });
  await expect(page.getByRole("alert")).not.toContainText(
    "存檔格式錯誤或版本不支援",
  );
  await expect(page.getByRole("alert")).toBeVisible();
  expect(await index(page)).toHaveLength(0);
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...args: Parameters<typeof put>) {
      if (args[1] === "saves") {
        IDBObjectStore.prototype.put = put;
        throw new DOMException("full", "QuotaExceededError");
      }
      return put.apply(this, args);
    };
  });
  await upload(page, w);
  await expect(page.getByRole("alert")).toContainText("空間不足");
  expect(await index(page)).toHaveLength(0);
  await upload(page, w);
  await page.locator("article").waitFor();
  const [s] = await index(page);
  await page.evaluate(
    (s) =>
      new Promise<void>((ok) => {
        const r = indexedDB.open("idol-empire");
        r.onsuccess = () => {
          const t = r.result.transaction("games", "readwrite");
          t.objectStore("games").put(
            [
              s,
              ...Array.from({ length: 18 }, (_, i) => ({
                ...s,
                id: "fixture" + i,
                name: "索引" + i,
                current: { ...s.current, key: "empty" + i },
              })),
            ],
            "saves",
          );
          t.oncomplete = () => ok();
          r.result.close();
        };
      }),
    s,
  );
  const other = await context.newPage();
  await other.goto("./");
  await button(other, "繼續遊戲").click();
  await other.locator(".datebar").waitFor();
  const second = await context.newPage();
  await second.goto("./");
  await Promise.all(
    [page, second].map(async (p) => {
      if (p === second) await button(p, "載入遊戲").click();
      await p.locator("article").first().locator("summary").click();
    }),
  );
  await Promise.all(
    [page, second].map((p) => button(p, "複製存檔").first().click()),
  );
  await expect.poll(async () => (await index(page)).length).toBe(20);
  await expect(page.locator(".shelf")).toContainText("已達存檔上限");
  await route(other, "存檔管理");
  await button(other, "手動存檔").click();
  await expect(other.locator(".shelf")).toContainText("存檔成功");
  await page.reload();
  await button(page, "載入遊戲").click();
  const card = page.locator("article").first();
  await card.locator("summary").click();
  page.once("dialog", (d) => d.accept("自訂名稱"));
  await card.getByText("重新命名").click();
  await expect(card).toContainText("自訂名稱");
  expect((await index(page)).find((x) => x.id === s.id)?.current.company).toBe(
    "月光",
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
  page.once("dialog", (d) => d.accept());
  await card.getByText("刪除存檔").click();
  await expect(page.locator("article")).toHaveCount(19);
  await button(other, "推進一日").click();
  await expect(other.getByRole("alert")).toContainText("已刪除");
  await upload(page, w);
  await expect(page.locator("article")).toHaveCount(20);
  expect((await index(page)).some((x) => x.id === s.id)).toBe(false);
});
