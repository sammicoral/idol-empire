import { test, expect, type Page } from "@playwright/test";
import { pages, href, upcoming } from "../src/platform/routes";

async function checkOpening(page: Page, seed: 22 | 43) {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("./");
  await page.getByText("開始新遊戲").click();
  await page.locator(".scenario").last().click();
  await page.getByText("下一步").click();
  await page.getByText("下一步").click();
  await page.getByLabel("公司名稱").fill("長名稱測試娛樂公司股份有限公司");
  await page.getByLabel("CEO 姓名").fill("林青");
  await page.getByText("下一步").click();
  // Supply only the world seed. Keep all other browser randomness intact.
  await page.evaluate((seed) => {
    const original = crypto.getRandomValues.bind(crypto);
    crypto.getRandomValues = (array) => {
      if (array instanceof Uint32Array && array.length === 1) {
        crypto.getRandomValues = original;
        array[0] = seed;
        return array;
      }
      return original(array);
    };
  }, seed);
  await page.getByText("建立世界").click();
  await page.getByRole("heading", { name: "公司總覽" }).waitFor();
  const report = page.getByRole("dialog", { name: "新星探報告" });
  const bar = page.locator(".datebar");
  await expect(bar).toContainText("2020.01.05");
  await expect(report).toHaveCount(0);
  await expect(page.locator(".noticeToast")).toHaveCount(0);
  await openAndCloseMenu(page);
  await bar.getByRole("button", { name: "推進至下週日", exact: true }).click();
  await expect(bar).toContainText("2020.01.12");
  if (seed === 43) {
    await expect(report).toBeVisible();
    await report.getByRole("button", { name: "稍後處理" }).click();
  }
  await expect(report).toHaveCount(0);
  if (seed === 43) {
    for (const day of ["2020.01.19", "2020.01.26", "2020.02.02"]) {
      await bar.getByRole("button", { name: "推進至下週日" }).click();
      await expect(bar.locator("time")).toContainText(day);
      await expect(bar.locator("progress")).toHaveCount(0);
      if (await report.count()) await report.getByText("稍後處理").click();
    }
    const toast = page.locator(".noticeToast");
    await expect(toast).toContainText("收到新的自主報名");
    await toast.getByRole("button", { name: /查看報名資料/ }).click();
    await expect(page.locator(".intake")).toBeVisible();
    await expect(toast).toHaveCount(0);
  }
  await openAndCloseMenu(page);
}

async function openAndCloseMenu(page: Page) {
  await page.getByLabel("展開功能選單").click();
  await expect(page.locator("dialog .sideLinks a")).toHaveCount(pages.length);
  await page.getByLabel("關閉").click();
}

test("最窄手機逐頁檢查功能入口、未開放提示及固定工具列", async ({
  page,
  browser,
}) => {
  test.setTimeout(150000);
  const other = await browser.newPage({
    baseURL: test.info().project.use.baseURL,
  });
  try {
    await checkOpening(other, 22);
  } finally {
    await other.close();
  }
  await checkOpening(page, 43);
  const bar = page.locator(".datebar");
  const week = bar.getByRole("button", { name: "推進至下週日", exact: true });
  const day = bar.getByRole("button", { name: "推進一日", exact: true });
  for (const name of [...pages, "全站搜尋"]) {
    if (name === "返回主選單") continue;
    await page.evaluate((hash) => (location.hash = hash), href(name));
    await expect(page.locator(".pageTitle h2")).toHaveText(
      name === "人才招募" ? "招募中心" : name === "星探" ? "星探發掘" : name,
    );
    if (upcoming[name]) {
      await expect(page.getByRole("main")).toContainText(upcoming[name]);
      await expect(page.locator(".empty")).toHaveText("尚未開放");
    }
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
      name,
    ).toBe(320);
    await expect(week).toBeEnabled();
    await expect(day).toBeEnabled();
  }
});
