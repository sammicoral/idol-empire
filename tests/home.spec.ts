import { test, expect } from "@playwright/test";
for (const [width, height] of [
  [320, 568],
  [390, 844],
  [844, 390],
  [768, 1024],
  [1024, 768],
  [1440, 900],
]) {
  test(width + "x" + height, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("./");
    await expect(
      page.getByRole("heading", { name: "IDOL EMPIRE" }),
    ).toBeVisible();
    await page.evaluate(() => document.fonts.ready.then(() => true));
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
    if (process.env.SNAP)
      await page.screenshot({
        path: "/tmp/home" + width + ".png",
        fullPage: true,
      });
    await expect(page.getByText("開始新遊戲")).toBeEnabled();
    const name = "繼續遊戲";
    await expect(page.getByRole("button", { name })).toBeDisabled();
    await page.getByRole("button", { name: "遊戲設定" }).click();
    await page.getByText("深色", { exact: true }).click();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await page.reload();
    await expect(page.locator(".page")).toHaveAttribute("data-theme", "dark");
    await page.getByLabel("切換至淺色主題").click();
    await page.getByText("關於遊戲").click();
    await expect(page.getByRole("dialog")).toContainText("V0.2.1.2.10");
    await page.getByLabel("關閉").click();
  });
}
