import { test, expect } from "@playwright/test";
import { pages, href, upcoming } from "../src/platform/routes";

test("最窄手機逐頁檢查功能入口、未開放提示及固定工具列", async ({ page }) => {
  test.setTimeout(150000);
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("./");
  await page.getByText("開始新遊戲").click();
  await page.locator(".scenario").last().click();
  await page.getByText("下一步").click();
  await page.getByText("下一步").click();
  await page.getByLabel("公司名稱").fill("長名稱測試娛樂公司股份有限公司");
  await page.getByLabel("CEO 姓名").fill("林青");
  await page.getByText("下一步").click();
  await page.getByText("建立世界").click();
  await page.getByRole("heading", { name: "公司總覽" }).waitFor();
  await page.getByLabel("展開功能選單").click();
  await expect(page.locator("dialog .sideLinks a")).toHaveCount(pages.length);
  await page.getByLabel("關閉").click();
  const bar = page.locator(".datebar");
  const week = bar.getByRole("button", { name: "推進至下週", exact: true });
  const more = bar.getByRole("button", { name: "其他推進方式", exact: true });
  await more.click();
  const choices = page.getByRole("dialog", { name: "時間推進" });
  await expect(choices.getByRole("button", { name: "推進一天" })).toBeEnabled();
  await choices.getByRole("button", { name: "關閉" }).click();
  for (const name of [...pages, "全站搜尋"]) {
    if (name === "返回主選單") continue;
    await page.evaluate((hash) => (location.hash = hash), href(name));
    await expect(page.locator(".pageTitle h2")).toHaveText(name);
    if (upcoming[name]) {
      await expect(page.getByRole("main")).toContainText(upcoming[name]);
      await expect(page.locator(".empty")).toHaveText("尚未開放");
    }
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
      name,
    ).toBe(320);
    await expect(week).toBeEnabled();
    await expect(more).toBeEnabled();
  }
});
