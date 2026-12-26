import { saveCash, switchSave } from "../src/ui/switchSave";
import { createHash } from "node:crypto";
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
  await page.locator("input[type=file]").setInputFiles({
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
  await page.getByText("自動存檔", { exact: true }).click();
  await expect(page.locator(".shelf")).toContainText("尚無紀錄");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
  await button(page, "讀取存檔").click();
  const other = await context.newPage();
  await other.goto("./");
  await button(other, "繼續遊戲").click();
  await other.locator(".datebar").waitFor();
  await button(page, "推進至下週日").click();
  await expect(page.locator(".datebar time")).toContainText("2020.02.02", {
    timeout: 15000,
  });
  const [s] = await index(page);
  expect(s.manual.date).toBe("2020-01-26");
  expect(s.backups.month?.date).toBe("2020-02-01");
  expect(s.backups.week?.key).toBe(s.current.key);
  await button(other, "推進一日").click();
  await expect(other.getByRole("alert")).toContainText("其他分頁");
  await other.reload();
  await other.locator(".datebar").waitFor();
  await route(page, "存檔管理");
  await button(page, "確認儲存").click();
  await expect(page.locator(".shelf")).toContainText("存檔成功");
  expect((await index(page))[0].backups).toEqual(s.backups);
  await page.getByRole("radio", { name: /建立新存檔/ }).check();
  await page.getByLabel("新存檔名稱").fill("分支");
  await button(page, "確認儲存").click();
  await expect(page.locator(".shelf")).toContainText("已建立並切換至新存檔");
  await expect(page.getByRole("radio", { name: /分支/ })).toBeChecked();
  await route(page, "公司總覽");
  await page.locator(".backhome").waitFor();
  await button(page, "推進一日").click();
  await expect(page.locator(".datebar time")).toContainText("2020.02.03", {
    timeout: 15000,
  });
  await page.locator(".backhome").click();
  await button(page, "載入遊戲").click();
  const original = page
    .locator("article")
    .filter({ has: page.getByRole("heading", { name: "月光", exact: true }) });
  await original.getByText("自動存檔", { exact: true }).click();
  await original.getByRole("button", { name: "讀取完整月結算" }).click();
  await button(page, "直接讀取").click();
  await expect(page.locator(".datebar time")).toContainText("2020.02.01");
  await page.locator(".backhome").click();
  await button(page, "載入遊戲").click();
  await expect(original.locator("strong")).toContainText("2020.02.02");
  const restored = (await index(page)).find((x) => x.id === s.id)!;
  expect(restored.backups.week).toBeUndefined();
  expect(restored.manual.key).toBe(s.current.key);
  expect((await index(page)).find((x) => x.name === "分支")?.current.date).toBe(
    "2020-02-03",
  );
  await button(other, "推進一日").click();
  await expect(other.getByRole("alert")).toContainText("其他分頁");
  const download = page.waitForEvent("download");
  await original.getByText("更多操作").click();
  await original.getByText("匯出存檔").click();
  const file = await (await download).path();
  const data = JSON.parse(readFileSync(file, "utf8"));
  expect(data.world.gameDate).toBe("2020-02-02");
  expect(data.world.office.reports).toHaveLength(4);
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
                manual: { ...s.manual, key: "empty" + i },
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
      await p.locator("article").first().getByText("更多操作").click();
    }),
  );
  await Promise.all(
    [page, second].map((p) => button(p, "複製存檔").first().click()),
  );
  await expect.poll(async () => (await index(page)).length).toBe(20);
  await expect(page.locator(".shelf")).toContainText("已達存檔上限");
  await route(other, "存檔管理");
  await expect(other.getByRole("radio", { name: /建立新存檔/ })).toBeDisabled();
  await button(other, "確認儲存").click();
  await expect(other.locator(".shelf")).toContainText("存檔成功");
  await page.reload();
  await button(page, "載入遊戲").click();
  const card = page.locator("article").first();
  await card.getByText("更多操作").click();
  await card.getByText("重新命名").click();
  await page.getByLabel("存檔名稱", { exact: true }).fill("自訂名稱");
  await page.getByRole("button", { name: "確認重新命名", exact: true }).click();
  await expect(card).toContainText("自訂名稱");
  expect((await index(page)).find((x) => x.id === s.id)?.current.company).toBe(
    "月光",
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
  await card.getByText("刪除存檔").click();
  await page.getByRole("button", { name: "確認刪除", exact: true }).click();
  await expect(page.locator("article")).toHaveCount(19);
  await button(other, "推進一日").click();
  await expect(other.getByRole("alert")).toContainText("已刪除");
  await upload(page, w);
  await expect(page.locator("article")).toHaveCount(20);
  expect((await index(page)).some((x) => x.id === s.id)).toBe(false);
});

test("未儲存變更可取消、捨棄或先成功儲存再讀取", async () => {
  const calls: string[] = [];
  const save = async () => {
    calls.push("保存");
  };
  const open = async () => {
    calls.push("讀取");
  };
  await switchSave("cancel", save, open);
  expect(calls).toEqual([]);
  await switchSave("discard", save, open);
  expect(calls).toEqual(["讀取"]);
  await switchSave("save", save, open);
  expect(calls).toEqual(["讀取", "保存", "讀取"]);
  await expect(
    switchSave(
      "save",
      async () => {
        throw Error("失敗");
      },
      open,
    ),
  ).rejects.toThrow("失敗");
  expect(calls).toHaveLength(3);
});

test("遊戲內跨世界載入、恢復與 V0.1.5 JSON", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 680 });
  await page.goto("./");
  await upload(page, world());
  await button(page, "讀取存檔").click();
  const date = page.locator(".datebar time");
  const advance = async () => {
    await button(page, "推進一日").click();
    await expect(date).toContainText("2020.01.06");
  };
  const manager = async () => {
    await route(page, "存檔管理");
    await expect(page.getByRole("radio", { name: /儲存至目前/ })).toBeChecked();
    await button(page, "讀取遊戲").click();
  };
  const card = (name: string) =>
    page
      .locator(".shelf article")
      .filter({ has: page.getByRole("heading", { name, exact: true }) });
  await advance();
  await manager();
  await button(page, "儲存遊戲").click();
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
  await button(page, "返回主選單").click();
  await expect(page.locator(".shelf")).toContainText("空間不足");
  await expect(date).toContainText("2020.01.06");
  await button(page, "讀取遊戲").click();
  const old = card("月光");
  await old.getByText("更多操作").click();
  await expect(old.getByRole("button", { name: "刪除存檔" })).toBeDisabled();
  await expect(old).toContainText("目前遊玩中");
  const w = generate(
    {
      name: "新星",
      ceo: "王明",
      mode: 0,
      difficulty: "easy",
      color: "#3268BE",
    },
    55,
  );
  await upload(page, {
    format: "idol-empire/save",
    version: 1,
    gameVersion: "0.1.5",
    schemaVersion: 1,
    world: w,
    name: "乙檔",
    exportedAt: new Date().toISOString(),
    checksum: createHash("sha256").update(JSON.stringify(w)).digest("hex"),
  });
  const second = card("乙檔");
  await expect(second).toContainText("新星");
  await expect(old).toContainText("目前遊玩中");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
  await second.getByText("讀取存檔").click();
  await expect(page.locator(".brand span")).toHaveText("新星");
  await expect(page.locator(".page")).toHaveAttribute("style", /#3268BE/);
  await expect(date).toContainText("2020.01.05");
  await advance();
  const rows = await index(page);
  expect(rows.find((s) => s.name === "月光")?.current.revision).toBe(2);
  expect(rows.find((s) => s.name === "乙檔")?.current.date).toBe("2020-01-06");
  await page.setViewportSize({ width: 390, height: 800 });
  await page.evaluate(() => localStorage.setItem("idol-empire.theme", "dark"));
  await page.reload();
  await expect(page.locator(".managed")).toHaveAttribute("data-theme", "dark");
  await manager();
  await old.getByText("自動存檔", { exact: true }).click();
  await expect(old.locator("strong")).toContainText("2020.01.05");
  await expect(old).toContainText("2020.01.06");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
  await second.getByText("讀取存檔").click();
  await button(page, "直接讀取").click();
  await expect(page.locator(".backhome")).toBeVisible();
  await expect(date).toContainText("2020.01.05");
  await expect(page.locator(".brand span")).toHaveText("新星");
  await manager();
  await page.evaluate(() => {
    const get = IDBObjectStore.prototype.get;
    IDBObjectStore.prototype.get = function (key) {
      if (key !== "saves") {
        IDBObjectStore.prototype.get = get;
        throw Error("read failed");
      }
      return get.call(this, key);
    };
  });
  await old.getByText("讀取存檔").click();
  await button(page, "直接讀取").click();
  await expect(page.locator(".shelf")).toContainText("操作失敗");
  await expect(second).toContainText("目前遊玩中");
  await second.getByText("讀取存檔").click();
  await expect(page.locator(".backhome")).toBeVisible();
  await expect(date).toContainText("2020.01.05");
});

test("存檔韓元顯示", () => {
  expect(
    [799466774, 3000000000, 14077000000, 150000000000].map(saveCash),
  ).toEqual(["約₩7.99億", "約₩30.00億", "約₩140.77億", "約₩1,500.00億"]);
});
test("三月手動快照、繼續、切換前另存與重新確認", async ({ page }) => {
  await page.goto("./");
  let w = world();
  for (let i = 0; i < 7; i++) {
    const d = begin(w, "week");
    runner(d)(7);
    w = d;
  }
  await upload(page, w);
  await button(page, "讀取存檔").click();
  const date = page.locator(".datebar time");
  const week = async (day: string) => {
    await button(page, "推進至下週日").click();
    await expect(date).toContainText("2020.03." + day);
  };
  await week("01");
  const manual = async () => {
    await route(page, "存檔管理");
    await button(page, "確認儲存").click();
    await expect(page.locator(".shelf")).toContainText("手動存檔成功");
  };
  await manual();
  const [initial] = await index(page);
  expect(initial.manual.date).toBe("2020-03-01");
  for (const day of ["08", "15", "22", "29"]) await week(day);
  await button(page, "返回主選單").click();
  await expect(button(page, "繼續遊戲")).toBeVisible();
  await page.reload();
  const [end] = await index(page);
  expect(end.manual).toEqual(initial.manual);
  expect(end.current.date).toBe("2020-03-29");
  expect(end.backups.week?.key).toBe(end.current.key);
  expect(end.backups.month?.date).toBe("2020-03-01");
  await button(page, "繼續遊戲").click();
  await expect(date).toContainText("2020.03.29");
  await route(page, "存檔管理");
  await button(page, "讀取遊戲").click();
  await button(page, "讀取存檔").click();
  await button(page, "取消").click();
  expect((await index(page))[0].current).toEqual(end.current);
  await button(page, "讀取存檔").click();
  await button(page, "先另存新檔再讀取").click();
  await expect(date).toContainText("2020.03.01");
  const rows = await index(page);
  expect(rows).toHaveLength(2);
  const now = rows.find((x) => x.id === initial.id)!;
  const copy = rows.find((x) => x.id !== initial.id)!;
  expect(copy.manual.date).toBe("2020-03-29");
  expect(now.manual).toEqual(initial.manual);
  expect(now.backups.week).toBeUndefined();
  await page.locator(".backhome").click();
  await button(page, "繼續遊戲").click();
  await expect(date).toContainText("2020.03.01");
  await week("08");
  expect((await index(page)).find((x) => x.id === initial.id)?.manual).toEqual(
    initial.manual,
  );
  await manual();
  const updated = (await index(page)).find((x) => x.id === initial.id)!;
  expect(updated.manual).toEqual(updated.current);
  expect(updated.manual.date).toBe("2020-03-08");
  for (const kind of ["完整週結算", "最近自動存檔"]) {
    await route(page, "存檔管理");
    await button(page, "讀取遊戲").click();
    await page
      .locator("article")
      .filter({ hasText: "目前遊玩中" })
      .getByText("自動存檔", { exact: true })
      .click();
    await page
      .locator("article")
      .filter({ hasText: "目前遊玩中" })
      .getByRole("button", { name: "讀取" + kind })
      .click();
    await expect(page.locator(".backhome")).toBeVisible();
  }
  await week("15");
  const after = await index(page);
  expect(after.find((x) => x.id === initial.id)?.manual).toEqual(
    updated.manual,
  );
  expect(after.find((x) => x.id === copy.id)).toEqual(copy);
});
test("舊索引遷移保留可匯出的上一份世界且可重入", async ({ page }) => {
  await page.goto("./");
  await upload(page, world());
  await button(page, "讀取存檔").click();
  await button(page, "推進至下週日").click();
  await expect(page.locator(".datebar time")).toContainText("2020.01.12");
  await page.locator(".backhome").click();
  await expect(button(page, "繼續遊戲")).toBeVisible();
  const [s] = await index(page);
  await page.evaluate(
    (s) =>
      new Promise<void>((ok, no) => {
        const r = indexedDB.open("idol-empire");
        r.onsuccess = () => {
          const tx = r.result.transaction("games", "readwrite");
          const { manual, ...old } = s;
          tx.objectStore("games").put(
            [
              {
                ...old,
                saved: s.current.time,
                backups: { ...s.backups, previous: manual },
              },
            ],
            "saves",
          );
          tx.oncomplete = () => ok();
          tx.onabort = () => no();
          r.result.close();
        };
      }),
    s,
  );
  for (let i = 0; i < 2; i++) {
    await page.reload();
    await button(page, "載入遊戲").click();
    await page.getByText("舊版備份待處理").click();
    const [m] = await index(page);
    expect(m.manual).toEqual(s.current);
    expect(m.legacy).toEqual(s.manual);
    expect(m.backups).toEqual(s.backups);
  }
  const download = page.waitForEvent("download");
  await button(page, "匯出舊版備份").click();
  const data = JSON.parse(readFileSync(await (await download).path(), "utf8"));
  expect(data.world.gameDate).toBe("2020-01-05");
  await upload(page, { ...data, gameVersion: "0.1.5.1" });
  await expect(page.locator("article")).toHaveCount(2);
  await button(page, "清除舊版備份").click();
  await page.getByRole("button", { name: "確認清除", exact: true }).click();
  await expect(page.getByText("舊版備份待處理")).toHaveCount(0);
  expect((await index(page)).find((x) => x.id === s.id)?.manual).toEqual(
    s.current,
  );
});

test("四個實體快照上限及時間線切換交易回滾", async ({ page }) => {
  await page.goto("./");
  let w = world();
  for (let i = 0; i < 3; i++) {
    const d = begin(w, "week");
    runner(d)(7);
    w = d;
  }
  await upload(page, w);
  await button(page, "讀取存檔").click();
  for (const day of ["02", "03", "04"]) {
    await button(page, day === "02" ? "推進至下週日" : "推進一日").click();
    await expect(page.locator(".datebar time")).toContainText("2020.02." + day);
  }
  const [s] = await index(page);
  const keys = () =>
    page.evaluate(
      () =>
        new Promise<IDBValidKey[]>((ok, no) => {
          const r = indexedDB.open("idol-empire");
          r.onsuccess = () => {
            const req = r.result
              .transaction("games")
              .objectStore("games")
              .getAllKeys();
            req.onsuccess = () => ok(req.result);
            req.onerror = () => no();
            r.result.close();
          };
        }),
    );
  const expected = [
    "saves",
    s.manual.key,
    s.current.key,
    s.backups.week!.key,
    s.backups.month!.key,
  ].sort();
  expect(await keys()).toEqual(expected);
  await route(page, "存檔管理");
  await button(page, "讀取遊戲").click();
  await button(page, "讀取存檔").click();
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
  await button(page, "先另存新檔再讀取").click();
  await expect(page.locator(".shelf")).toContainText("空間不足");
  expect(await index(page)).toEqual([s]);
  expect(await keys()).toEqual(expected);
  await expect(page.locator(".datebar time")).toContainText("2020.02.04");
});
