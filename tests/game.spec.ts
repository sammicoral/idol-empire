import { expect, test } from "@playwright/test";
for (const [width, height] of [
  [320, 568],
  [390, 844],
  [844, 390],
  [768, 1024],
  [1024, 768],
  [1440, 900],
]) {
  test("建立與讀取 " + width, async ({ page }) => {
    test.setTimeout(90000);
    await page.setViewportSize({ width, height });
    await page.goto("./");
    const button = (name: string) => page.getByRole("button", { name });
    const advance = () => button("下一步").click();
    const brand = () =>
      page
        .locator(".page")
        .evaluate((el) =>
          getComputedStyle(el).getPropertyValue("--brand").trim(),
        );
    const fits = async () =>
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(width);
    expect(await brand()).toBe("#C15C8C");
    await button("開始新遊戲").click();
    await expect(page.locator(".choice")).toHaveCount(5);
    const cards = page.locator(".scenario");
    await expect(cards.locator(".resource-grid strong")).toHaveText([
      "8 億韓元",
      "0 人",
      "0 人",
      "無債務",
      "30 億韓元",
      "0 人",
      "12 人",
      "無債務",
      "10 億韓元",
      "10 人",
      "8 人",
      "20 億韓元",
      "150 億韓元",
      "20 人",
      "30 人",
      "無債務",
      "1,500 億韓元",
      "60 人",
      "75 人",
      "無債務",
    ]);
    await expect(cards.locator(".debt")).toHaveCSS("color", "rgb(165, 29, 37)");
    expect(
      await cards.locator(".resource-grid").evaluateAll((grids) =>
        grids.every((grid) => {
          const [a, b, c, d] = Array.from(grid.children, (cell) =>
            cell.getBoundingClientRect(),
          );
          return (
            a.y === b.y &&
            c.y === d.y &&
            a.right <= b.left &&
            c.right <= d.left &&
            a.bottom <= c.top &&
            Array.from(grid.querySelectorAll("small,strong")).every(
              (el) => el.scrollWidth <= el.clientWidth,
            )
          );
        }),
      ),
    ).toBeTruthy();
    if (process.env.SNAP)
      await page.screenshot({
        path: "/tmp/cards" + width + ".png",
        fullPage: true,
      });
    await button("瀕臨破產").click();
    await fits();
    await advance();
    await expect(page.locator(".choice")).toHaveText(["輕鬆", "普通", "困難"]);
    await expect(button("普通")).toHaveAttribute("aria-pressed", "true");
    await button("困難").click();
    await advance();
    await advance();
    await expect(page.getByRole("alert")).toBeVisible();
    await page.getByLabel("公司名稱").fill("晨露");
    await page.getByLabel("CEO 姓名").fill("林青");
    await button("松石綠").click();
    expect(await brand()).toBe("#128578");
    await button("黃色").click();
    await button("切換至深色主題").click();
    expect(await brand()).toBe("#F5C518");
    await fits();
    await advance();
    await expect(page.locator("dl dd")).toHaveText([
      "10 億韓元",
      "10 人",
      "8 人",
      "20 億韓元",
      "3 人",
    ]);
    await expect(page.locator("dl .debt")).toHaveCSS(
      "color",
      "rgb(255, 171, 178)",
    );
    await fits();
    await button("上一步").click();
    await expect(page.getByLabel("公司名稱")).toHaveValue("晨露");
    await advance();
    await button("建立世界").click();
    await expect(page.getByRole("heading", { name: "公司總覽" })).toBeVisible();
    await fits();
    await page.reload();
    await page.getByText("返回首頁").click();
    await button("繼續遊戲").click();
    await expect(page.locator(".brand span")).toHaveText("晨露");
    expect(await brand()).toBe("#F5C518");
    await page.getByText("返回首頁").click();
    await button("開始新遊戲").click();
    await advance();
    await advance();
    await button("海洋藍").click();
    await page.getByLabel("公司名稱").fill("新月");
    await page.getByLabel("CEO 姓名").fill("林青");
    await advance();
    await expect(button("建立世界")).toBeEnabled();
    await expect(page.getByRole("checkbox")).toHaveCount(0);
    await button("取消").click();
    expect(await brand()).toBe("#F5C518");
    await page.reload();
    await button("繼續遊戲").click();
    await expect(page.locator(".brand span")).toHaveText("晨露");
  });
}
test("另建新存檔後讀取新公司", async ({ page }) => {
  test.setTimeout(90000);
  await page.goto("./");
  const resume = page.getByRole("button", { name: "繼續遊戲" });
  async function returnHome() {
    await page.getByText("返回首頁").click();
    // The revision check finishes asynchronously before the hash changes.
    await expect(page).toHaveURL(/#\/$/);
    await expect(resume).toBeEnabled();
  }
  for (const name of ["初代", "二代"]) {
    await page.getByText("開始新遊戲").click();
    await page.getByText("下一步").click();
    await page.getByText("下一步").click();
    await page.getByLabel("公司名稱").fill(name);
    await page.getByLabel("CEO 姓名").fill("林青");
    if (name === "二代") await page.getByLabel("松石綠").click();
    await page.getByText("下一步").click();
    await page.getByRole("button", { name: /建立世界/ }).click();
    await returnHome();
  }
  await page.reload();
  await expect(resume).toBeEnabled();
  await resume.click();
  await expect(page.locator(".brand span")).toHaveText("二代");
  await expect(page.locator(".page")).toHaveAttribute("style", /#128578/);

  await returnHome();
  await page.getByRole("button", { name: "載入遊戲" }).click();
  const saves = page.getByRole("article");
  await expect(saves).toHaveCount(2);
  await expect(saves.locator("h3")).toHaveText(["二代", "初代"]);
  await saves.last().getByRole("button", { name: "讀取存檔" }).click();
  await expect(page.locator(".brand span")).toHaveText("初代");
});
