import { test, expect, type Page } from "@playwright/test";
import { migrate } from "../src/engine/migration";
import { generate } from "./legacyWorld";
import { project } from "../src/platform/view";
import { amount, months, normalize, week } from "../src/platform/format";
import { scenarios } from "../src/data/balance";
import { href } from "../src/platform/routes";
test.setTimeout(120000);
function legacy(mode: number) {
  const w = generate(
    {
      ceo: "林青",
      mode,
      name: "晨星 Studio 한빛",
      color: "#146B64",
      difficulty: "normal",
    },
    4321,
  );
  Object.assign(w.people["person-0"], {
    potentialBySkill: { hidden: "私人分數" },
    privateGoals: ["秘密關係"],
  });
  return w;
}
async function open(page: Page, mode = 4, width = 1280, height = 850) {
  await page.setViewportSize({ width, height });
  await page.goto("./");
  await page.getByText("開始新遊戲").waitFor();
  const world = legacy(mode);
  await page.evaluate(
    (w) =>
      new Promise<void>((resolve, reject) => {
        const request = indexedDB.open("idol-empire", 1);
        request.onerror = () => reject();
        request.onsuccess = () => {
          const tx = request.result.transaction("games", "readwrite");
          tx.objectStore("games").put(w, "initial");
          tx.oncomplete = () => {
            request.result.close();
            resolve();
          };
          tx.onabort = () => reject();
        };
      }),
    world,
  );
  await page.reload();
  await page.getByText("繼續遊戲").click();
  await page.getByRole("heading", { name: "公司總覽" }).waitFor();
  return world;
}
async function go(page: Page, name: string) {
  await page.evaluate((hash) => (location.hash = hash), href(name));
  await page
    .locator(".pageTitle h2")
    .getByText(name, { exact: true })
    .or(page.locator(".pageTitle h2").filter({ hasText: name }))
    .first()
    .waitFor();
}
async function fits(page: Page) {
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
}
test("格式、文字正規化、日期及公開欄位", () => {
  expect([8e8, 5e6, 15e10, -5e6, 0].map(amount)).toEqual([
    "8 億韓元",
    "500 萬韓元",
    "1,500 億韓元",
    "-500 萬韓元",
    "0 韓元",
  ]);
  expect(normalize(" 晨星 STU Dio 한빛 ")).toBe("晨星studio한빛");
  expect(
    week("2020-01-01")
      .map((d) => d.weekday)
      .join(""),
  ).toBe("日一二三四五六");
  expect(week("2020-02-27")[6].date).toBe("2020-02-29");
  expect(months("2000-02-01", "2020-01-01")).toBe(239);
  const view = project(legacy(4));
  expect(
    JSON.stringify([view.lists, view.search, ...view.byId.values()]),
  ).not.toMatch(/私人分數|秘密關係|potentialBySkill|privateGoals/);
  expect(
    view.search.some(
      (e) =>
        e.kind === "員工" || (e.kind === "練習生" && e.company !== view.owner),
    ),
  ).toBeFalsy();
  expect(view.lists.競爭公司).toHaveLength(35);
  expect(view.lists.團體資料庫).toHaveLength(80);
  expect(view.lists.藝人資料庫).toHaveLength(450);
});
for (const [i, s] of scenarios.entries()) {
  test("舊版快照與公司資源 " + s.name, async ({ page }) => {
    const width = [320, 390, 768, 1024, 1440][i];
    const original = await open(page, i, width);
    const main = page.getByRole("main");
    await expect(main).toContainText(s.name);
    for (const [title, value] of [
      ["可用資金", amount(s.cash * 1e8)],
      ["公司債務", amount(s.debt * 1e8)],
      ["已出道藝人", s.artists + " 人"],
      ["練習生", s.trainees + " 人"],
      ["核心員工", s.staff + " 人"],
      ["旗下團體", s.artists / 5 + " 組"],
    ]) {
      await expect(
        main.locator(".metric").filter({ hasText: title }),
      ).toContainText(value);
    }
    await fits(page);
    if (process.env.SNAP)
      await page.screenshot({ path: "/tmp/office" + width + ".png" });
    await page.evaluate(() => scrollTo(0, 9999));
    expect(
      await page
        .locator(".toolbar")
        .evaluate((el) => el.getBoundingClientRect().top),
    ).toBeLessThan(2);
    await expect(
      page.getByRole("button", { name: /推進至下週日/ }),
    ).toBeEnabled();
    await expect(
      page.getByRole("button", { name: "推進一日", exact: true }),
    ).toBeEnabled();
    await expect(page.locator(".datebar")).toContainText("第 1 週");
    if (i === 0) {
      await page.locator(".dock").getByText("藝人").click();
      await expect(main).toContainText("目前沒有已出道藝人");
      await page.locator(".dock").getByText("培育").click();
      await expect(main).toContainText("目前沒有練習生");
      await page.getByText("更多", { exact: true }).click();
      await page.getByRole("dialog").getByText("媒體與社群").click();
      await page.getByRole("dialog").getByText("娛樂新聞").click();
      await expect(main).toContainText("尚未開放");
      await page.getByLabel("展開功能選單").click();
      await page
        .getByRole("dialog")
        .getByText("CEO 辦公室", { exact: true })
        .click();
      await page.getByRole("dialog").getByText("行事曆").click();
      await main.getByText("週檢視").click();
      await expect(main.locator(".calGrid button")).toHaveCount(7);
      await expect(main).toContainText("沒有符合條件的事項");
    }
    if (i === 1) {
      await page.getByText("自訂儀表板").click();
      await page.getByLabel("下移可用資金").click();
      await page.getByRole("checkbox", { name: "公司聲望" }).uncheck();
      await page.reload();
      await expect(main.locator(".metric").first()).toContainText("公司債務");
      await expect(main.locator(".metric")).toHaveCount(11);
      await page.getByText("自訂儀表板").click();
      await page.getByText("恢復預設配置").click();
      await expect(main.locator(".metric")).toHaveCount(12);
      await page.getByLabel("遊戲設定", { exact: true }).click();
      await expect(page.getByLabel("緊湊模式")).toHaveCount(0);
      await page.getByLabel("深色模式").check();
      await page.reload();
      await expect(page.locator(".platform")).not.toHaveClass(/compact/);
      await expect(page.locator(".managed")).toHaveAttribute(
        "data-theme",
        "dark",
      );
      await expect(page.locator(".managed")).toHaveAttribute(
        "style",
        /#146B64/,
      );
      await fits(page);
    }
    if (i === 2) {
      await page
        .locator(".tools")
        .getByRole("link", { name: /1 則未讀/ })
        .click();
      await page.getByText("全部標記為已讀").click();
      await page.reload();
      await expect(main.locator(".message")).toContainText("已讀");
      await main.locator(".message").click();
      await expect(main).toContainText("營運狀態");
      await go(page, "財務總覽");
      await main.getByText("10 億韓元").first().click();
      await expect(main).toContainText("₩1,000,000,000");
    }
    if (i === 3) {
      await page.getByLabel("收合側欄").click();
      await page.reload();
      await page.getByLabel("展開側欄").click();
      await page.locator("aside").getByText("藝人管理").click();
      await page.locator("aside").getByText("個人藝人").click();
      await expect(main).toContainText("共 20 筆");
    }
    const same = await page.evaluate(
      (w) =>
        new Promise<boolean>((resolve) => {
          const r = indexedDB.open("idol-empire", 1);
          r.onsuccess = () => {
            const store = r.result.transaction("games").objectStore("games");
            const index = store.get("saves");
            index.onsuccess = () => {
              const get = store.get(index.result[0].current.key);
              get.onsuccess = () =>
                resolve(JSON.stringify(get.result) === JSON.stringify(w));
            };
          };
        }),
      migrate(original),
    );
    expect(same).toBe(true);
  });
}
test("名單、作品、關聯、搜尋與返回", async ({ page }) => {
  const world = await open(page, 4, 390, 844);
  const main = page.getByRole("main");
  for (const route of ["個人藝人", "練習生", "旗下團體"]) {
    await go(page, route);
    if (route === "旗下團體") {
      await expect(main.locator(".pair,.groupItem .avatar")).toHaveCount(0);
      await expect(main.locator(".groupItem").first()).toBeVisible();
      await fits(page);
    } else if(route==="練習生"){
      await expect(main.getByLabel("表格模式")).toHaveCount(0);
      await expect(main.locator(".trainee").first()).toBeVisible();
      await fits(page);
    } else {
      await main.getByLabel("表格模式").click();
      await expect(main.getByRole("table")).toBeVisible();
      await fits(page);

      await page.reload();
      await expect(main.getByRole("table")).toBeVisible();
      await main.getByLabel("卡片模式").click();
    }
    await main.getByLabel("排序").selectOption(route==="練習生"?"日期":"日期由舊到新");
    if(route==="練習生") await main.getByLabel("降冪").click();
    if (route !== "練習生")
      await main.getByLabel("篩選").selectOption({ index: 1 });
    else {
      await main.locator(".traineeFilters summary").click();
      await main.getByLabel("最低年齡").fill("10");
    }
    const link = main.locator(".identity a").first();
    const name = await link.innerText();
    await main.getByLabel("搜尋名稱").fill(name);
    await expect(main.locator(".entity")).toHaveCount(1);
    await link.click();
    await expect(main.locator("h2")).toHaveText(name);
    if (route === "練習生") {
      await expect(main).toContainText("12 個月");
      await page.goBack();
      await expect(main.getByLabel("搜尋名稱")).toHaveValue(name);
      await expect(main.getByLabel("排序")).toHaveValue("日期");
      await expect(main.getByLabel("升冪")).toBeVisible();
      await expect(main.getByLabel("最低年齡")).toBeVisible();
      await expect(main.getByLabel("最低年齡")).toHaveValue("10");
    }
  }
  await main.locator(".results a").first().click();
  await expect(main).toContainText("國籍");
  await main.locator("dd a").first().click();
  await expect(main).toContainText("成立日期");
  await page.goBack();
  await expect(main).toContainText("國籍");
  const before = Date.now();
  await go(page, "音樂作品");
  await expect(main).toContainText("1,500");
  await expect(main.locator(".line:not(.headings)")).toHaveCount(24);
  console.log(
    "1500 首作品導覽至首批 24 筆可見耗時（毫秒）",
    Date.now() - before,
  );
  await main.getByText("下一頁").click();
  await expect(main).toContainText("2 / 63");
  await page.evaluate(() => window.scrollTo(0, 400));
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(400);
  await main
    .locator(".identity a")
    .first()
    .evaluate((el) => (el as HTMLAnchorElement).click());
  await expect(main).toContainText("作品名稱");
  await page.goBack();
  await expect(main).toContainText("2 / 63");
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(400);
  await main.locator(".identity a").first().click();
  await main.locator("dd a").click();
  await expect(main).toContainText("出道日期");
  await go(page, "產業歷史");
  await expect(main.locator(".line:not(.headings)")).toHaveCount(24);
  await page.getByLabel("全站搜尋").click();
  const input = main.getByRole("searchbox", {
    name: "搜尋公司、藝人、團體、作品或功能",
  });
  for (const q of ["私人分數", "秘密關係"]) {
    await input.fill(q);
    await expect(main).toContainText("找到 0 筆");
  }
  for (const q of [
    "晨星 sTudio한빛",
    world.people["person-0"].legalName,
    world.groups["group-0"].name,
    world.songs["song-0"].title,
    "財務總覽",
  ]) {
    await input.fill(q);
    await expect(main.locator(".results a").first()).toBeVisible();
  }
  await main.locator(".results a").first().click();
  await expect(main.locator("h2")).toHaveText("財務總覽");
  await page.reload();
  await expect(main.locator("h2")).toHaveText("財務總覽");
  await fits(page);
});
for (const [i, s] of scenarios.entries()) {
  test("從新遊戲進入平台 " + s.name, async ({ page }) => {
    await page.setViewportSize({
      width: [320, 390, 844, 768, 1280][i],
      height: i === 2 ? 390 : 844,
    });
    await page.goto("./");
    await page.getByText("開始新遊戲").click();
    await page.locator(".scenario").nth(i).click();
    await page.getByText("下一步").click();
    await page.getByText("下一步").click();
    await page.getByLabel("公司名稱").fill("晨星工作室");
    await page.getByLabel("CEO 姓名").fill("林青");
    await page.getByText("下一步").click();
    await page.getByText("建立世界").click();
    await expect(page.locator(".summaryBar")).toContainText(s.name);
    await expect(
      page.locator(".metric").filter({ hasText: "已出道藝人" }),
    ).toContainText(s.artists + " 人");
    await fits(page);
  });
}
test("早期存檔可由公司資訊補填 CEO", async ({ page }) => {
  const original = await open(page, 1, 390, 844);
  await go(page, "公司資訊");
  await page.getByLabel("CEO 姓名").fill("林尚賢");
  await page.getByText("儲存姓名").click();
  await expect(page.locator(".content")).toContainText("林尚賢");
  await page.reload();
  await expect(page.locator(".content")).toContainText("林尚賢");
  const saved = await page.evaluate(
    () =>
      new Promise<string>((resolve) => {
        const req = indexedDB.open("idol-empire", 1);
        req.onsuccess = () => {
          const store = req.result.transaction("games").objectStore("games");
          const index = store.get("saves");
          index.onsuccess = () => {
            const get = store.get(index.result[0].current.key);
            get.onsuccess = () => {
              resolve(JSON.stringify(get.result));
            };
          };
        };
      }),
  );
  const expected = migrate(original);
  expected.companies[expected.playerCompanyId].ceo = "林尚賢";
  expected.saveRevision = 1;
  expect(JSON.parse(saved)).toStrictEqual(JSON.parse(JSON.stringify(expected)));
});
