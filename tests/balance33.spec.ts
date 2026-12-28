import { test, expect } from "@playwright/test";
import { generate } from "../src/engine/world";
import { href } from "../src/platform/routes";
import { validate } from "../src/engine/summary";
import { qualifies } from "../src/engine/ability";
import { policies } from "../src/data/content/business";
import { project } from "../src/platform/view";
import { appearance } from "../src/engine/initialSkills";
import { random } from "../src/engine/random";
const setup = {
  mode: 4,
  difficulty: "normal" as const,
  color: "#1C4888",
  ceo: "林霏",
  name: "測試工作室",
};
test("四大舊政策、各公司事業、新世界核心與外貌機率", () => {
  const w = generate(setup, 9),
    company = w.companies["company-1"];
  company.debutPolicy = { homegrownGroupMinimum: 80 };
  const old = JSON.stringify(w);
  expect(
    qualifies(
      company,
      { trainedBy: company.id, skills: Array(6).fill(75) },
      "group",
    ),
  ).toBe(true);
  expect(
    qualifies(
      company,
      { trainedBy: company.id, skills: Array(6).fill(74.99) },
      "group",
    ),
  ).toBe(false);
  expect(policies).toHaveLength(35);
  const v = project(w);
  expect(
    v.lists.藝人資料庫.filter((p) => !p.group && p.company === "company-23")
      .length,
  ).toBeGreaterThan(
    v.lists.團體資料庫.filter((g) => g.company === "company-23").length,
  );
  const b = v.lists.團體資料庫.find((g) => g.name === "BTS")!;
  expect(
    b.members!.map((id) => Object.values(v.byId.get(id)!.skills!).slice(0, 6)),
  ).toEqual([
    [64, 70, 98, 88, 71, 90],
    [86, 75, 62, 85, 84, 90],
    [62, 77, 96, 89, 75, 91],
    [74, 98, 88, 91, 73, 91],
    [85, 96, 65, 93, 77, 93],
    [86, 82, 65, 94, 100, 94],
    [93, 88, 80, 95, 93, 96],
  ]);
  expect(v.byId.get(b.members![0])!.leader).toBe(true);
  expect(JSON.stringify(w)).toBe(old);
  const a = random(741).int,
    c = random(741).int;
  let n = 0;
  for (let i = 0; i < 100000; i++) {
    const x = appearance(a, true) === 100;
    if (x !== (appearance(c, false) === 100)) throw Error("定位影響滿分抽樣");
    if (x) n++;
  }
  expect(Math.abs(n - 200)).toBeLessThan(57);
});
test.setTimeout(120000);
for (const width of [320, 375, 390, 430, 768, 1024, 1440])
  test("名單、返回、舊色、病休與作品 " + width, async ({ page }) => {
    const w = generate(setup, 7);

    w.companies["company-4"].profile!.size = "四大娛樂公司";
    const v = project(w),
      group = v.lists.團體資料庫.find((g) => g.name === "BTS")!;
    const custom =
      w.people[
        Object.values(w.contracts).find(
          (c) => c.companyId === w.playerCompanyId && c.kind === "trainee",
        )!.personId
      ];
    custom.birthNameEdited = true;
    custom.legalName =
      custom.identity!.stage =
      custom.identity!.local =
      custom.identity!.roman =
        "AlexandriaWinterRoseFlorenceBennett";
    const person = w.people[group.members![1] as keyof typeof w.people];
    person.profile!.health = "短期病休";
    person.profile!.skills[0] = 100;
    person.profile!.potentialBySkill![0] = 100;
    const albums = Object.values(w.albums!).filter(
      (a) => a.performerId === group.id,
    );
    albums.sort((a, b) => b.releasedOn.localeCompare(a.releasedOn))[0].title =
      "UnderTheStarsAndBeyondTheHorizonOfOurMemories";
    validate(w);
    await page.setViewportSize({ width, height: 800 });
    await page.goto("./");
    await page.getByText("開始新遊戲").waitFor();
    await page.evaluate(
      (w) =>
        new Promise<void>((ok, fail) => {
          const r = indexedDB.open("idol-empire", 1);
          r.onsuccess = () => {
            const tx = r.result.transaction("games", "readwrite");
            tx.objectStore("games").put(w, "initial");
            tx.oncomplete = () => ok();
            tx.onabort = () => fail();
          };
        }),
      w,
    );
    await page.reload();
    await page.getByText("繼續遊戲").click();
    const title = page.locator(".pageTitle h2");
    await expect(title).toHaveText("公司總覽");
    const go = async (id: string, label = id) => {
      await page.evaluate((h) => (location.hash = h), href(id));
      await expect(title).toHaveText(label);
    };
    const fits = async () =>
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBeTruthy();
    const solo = v.lists.藝人資料庫.find((p) => p.soloCompany && !p.group)!;
    await go(solo.id, solo.name);
    await expect(page.locator(".personHeader")).toContainText("獨唱藝人");
    await expect(
      page.locator("dt").filter({ hasText: /^(定位|團體)$/ }),
    ).toHaveCount(0);
    const mixed = v.lists.藝人資料庫.find(
      (p) =>
        String(p.facts?.背景).includes("混血") &&
        p.nationality !== p.facts?.背景,
    )!;
    await go(mixed.id, mixed.name);
    await expect(page.locator(".personHeader")).toContainText(
      String(mixed.facts?.背景),
    );
    await expect(
      page.locator("dl div").filter({ hasText: "國籍" }).locator("dd"),
    ).toHaveText(mixed.nationality!);
    await go("公司資料庫");
    await expect(page.locator(".companies .avatar,.filters .pair")).toHaveCount(
      0,
    );
    await fits();
    await go("競爭公司");
    await expect(page.locator(".filters .pair")).toHaveCount(0);
    const menu = page.locator('select[aria-label="篩選"]');
    await expect(menu.locator("option")).toHaveText([
      "全部分類",
      "小型及獨立公司",
      "中型公司",
      "中大型公司",
      "娛樂龍頭公司",
    ]);
    await menu.selectOption("娛樂龍頭公司");
    await expect(page.locator(".companies .line:not(.headings)")).toHaveCount(
      4,
    );
    await page.getByLabel("排序", { exact: true }).selectOption("日期由新到舊");
    await page.getByLabel("搜尋名稱").fill("AURA");
    await expect(page.locator(".companies .line:not(.headings)")).toHaveCount(
      1,
    );
    await page.locator(".companies .identity a").click();
    await expect(page.getByRole("main")).toContainText("娛樂龍頭公司");
    await expect(page.locator(".filters .pair")).toHaveCount(0);
    const tabs = page.locator(".companyTabs button");
    await expect(tabs).toHaveText([
      "基本資料",
      "旗下藝人",
      "歷史事業",
      "公司沿革",
    ]);
    await expect(page.locator(".companyRadar tspan")).toHaveCount(9);
    await expect(page.locator(".content dt")).not.toContainText(["音樂製作"]);
    await fits();
    await tabs.nth(1).click();
    await expect(page.locator(".companyRadar")).toHaveCount(0);
    await expect(
      page.locator(".content .results .grade").first(),
    ).toBeVisible();
    await tabs.nth(2).click();
    await expect(tabs.nth(2)).toHaveAttribute("aria-pressed", "true");
    await go("company-23", "27 Music");
    await expect(page.locator(".content")).toContainText("旗下 Solo 藝人");
    await expect(tabs.first()).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator(".companyRadar")).toHaveCount(0);
    await tabs.last().click();
    await expect(page.locator(".content .panel p").first()).toBeVisible();
    await expect(page.locator(".content")).not.toContainText(
      "目前沒有旗下團體",
    );
    await fits();
    await go("藝人資料庫");
    await menu.selectOption("已退役 Solo");
    await expect(page.locator(".entity")).toHaveCount(15);
    await page.locator(".entity .identity a").first().click();
    await expect(page.locator(".content")).toContainText("退役日期");
    await expect(page.locator(".content")).not.toContainText("定位");
    await expect(page.locator(".pageTitle .grade")).toBeVisible();
    await fits();
    await go("團體資料庫");
    await expect(page.getByLabel("團體性別")).not.toBeVisible();
    await page.locator(".groupFilters summary").click();

    await page.getByLabel("活動狀態").selectOption("已解散");
    await expect(page.locator(".entity")).toHaveCount(20);
    await expect(
      page.locator(".entity").filter({ hasText: "WILD CARD" }),
    ).toHaveCount(1);
    await page.getByText("清除篩選").click();
    await page.getByLabel("團體性別").selectOption("男團");
    await expect(
      page
        .locator('select[aria-label="人氣等級"] option')
        .filter({ hasText: "SSS" }),
    ).toHaveCount(0);
    await page.locator('select[aria-label="人氣等級"]').selectOption("SS");
    await page.getByLabel("搜尋名稱").fill("BTS");
    await page.locator(".groupFilters summary").click();
    await expect(page.locator(".entity")).toHaveCount(1);
    await fits();
    const gear = page.getByLabel("遊戲設定", { exact: true });
    await gear.click();
    await expect(title).toHaveText("介面設定");
    await page.getByLabel("深色模式").check();
    await expect(page.locator("input[type=color]")).toHaveCount(0);
    await expect(page.locator(".page")).toHaveAttribute("style", /#1C4888/);
    await page.getByRole("button", { name: "黃色" }).click();
    await expect(page.locator(".page")).toHaveAttribute("style", /#F5C518/);
    await fits();
    await gear.click();
    await expect(title).toHaveText("團體資料庫");
    await expect(page.getByLabel("團體性別")).toHaveValue("男團");
    await page.locator(".entity .identity a").click();
    await expect(title).toHaveText("BTS");
    await expect(page.locator(".member").first()).toContainText("隊長");
    await expect(page.locator(".member").first()).toContainText("主Rapper");
    await expect(page.locator(".member").nth(1)).toContainText("短期病休");
    await expect(page.locator(".content")).not.toContainText(/健康|團內|佔/);
    await fits();
    await page.locator(".member").nth(1).click();
    await expect(page.locator(".personHeader")).toContainText(person.legalName);
    await expect(page.locator("dt").first()).toHaveText(
      person.identity?.local && person.identity.local !== person.legalName
        ? "原文姓名"
        : "所屬公司",
    );
    await expect(page.locator(".content")).toContainText("並列第5名　佔12%");
    await expect(page.locator(".content")).toContainText("出生地／成長地");
    await page.getByRole("button", { name: "能力值", exact: true }).click();
    await expect(page.locator("dt")).toHaveCount(6);
    await expect(page.locator(".content")).toContainText("表現力");
    await expect(page.locator(".content")).not.toContainText(/舞台表現力|創作/);
    await expect(page.locator(".content")).not.toContainText("綜合實力");
    await fits();
    await page.getByRole("button", { name: "作品", exact: true }).click();
    await gear.click();
    await expect(title).toHaveText("介面設定");
    await page.getByLabel("返回上一頁").click();
    await expect(page.locator(".releaseTitle").first()).toContainText(
      "UnderTheStars",
    );
    await fits();
    await page.locator(".releaseTitle").first().click();
    await expect(page.locator(".content")).toContainText("曲目數量");
    await expect(page.locator(".content")).toContainText("NEO、SEOK");
    const participants = page.locator(".nameList");
    await expect(participants.locator("a")).toHaveCount(7);
    await participants.locator("a").first().click();
    await expect(title).toHaveText("NEO");
    await page.getByLabel("返回上一頁").click();
    await expect(page.locator(".tracks")).not.toContainText(/作詞|曲風/);
    await page.locator(".tracks a").first().click();
    await expect(page.locator(".content")).toContainText("曲風");
    await expect(page.locator(".content")).not.toContainText(/次曲風|最高名次/);

    await fits();
    await go("練習生");
    await page.getByLabel("搜尋名稱").fill(custom.legalName);
    await expect(page.locator(".trainee")).toHaveCount(1);
    await fits();
    await page.locator(".recruitEntry").click();
    await expect(title).toHaveText("招募中心");
    await page.getByLabel("返回上一頁").click();
    await expect(page.getByLabel("搜尋名稱")).toHaveValue(custom.legalName);
    await page.getByLabel("搜尋名稱").fill("");
    const buttons = page.locator(".skillToggle button");
    await buttons.nth(0).click();
    await expect(page.locator(".total")).toHaveCount(1);
    await expect(page.locator(".total")).toHaveCSS("margin-top", "14px");
    await buttons.nth(1).click();
    await expect(page.locator(".total")).toHaveCount(1);
    await expect(buttons.first()).toHaveAttribute("aria-expanded", "false");
    await expect(buttons.nth(1)).toHaveAttribute("aria-expanded", "true");
    await buttons.nth(1).click();
    await expect(page.locator(".total")).toHaveCount(0);
    await buttons.first().click();
    await expect(page.locator(".total")).toHaveCount(1);
    await expect(page.getByLabel("表格模式")).toHaveCount(0);
    await expect(page.getByLabel("卡片模式")).toHaveCount(0);
    const control = page.locator(".traineeSort");
    const select = (await control.locator("select").boundingBox())!;
    const direction = (await control.locator("button").boundingBox())!;
    expect([select.y,select.height]).toEqual([direction.y,direction.height]);
    expect(direction.x).toBeGreaterThan(select.x);
    const arrow = buttons.first().locator("svg");
    const center = async () => arrow.evaluate(svg=>{
      const rect=svg.getBoundingClientRect();
      const button=svg.closest("button")!.getBoundingClientRect();
      return [rect.x-button.x+rect.width/2,rect.y-button.y+rect.height/2];
    });
    const beforeClose=await center();
    await buttons.first().click();
    expect(await center()).toEqual(beforeClose);
    await fits();
    await page.reload();
    await expect(page.locator(".page")).toHaveAttribute("style", /#F5C518/);
  });
