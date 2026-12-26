import { directoryRows } from "../src/platform/Directory";
import { titleShape } from "../src/engine/titleDeck";
import { historicalLevel } from "../src/engine/marketHistory";
import { test, expect } from "@playwright/test";
import { core, rank, readings } from "../src/data/content/core";
import { companies } from "../src/data/content/companies";
import * as names from "../src/data/content/names";
import { songTitles, albumTitles } from "../src/data/content/titles";
import { compatible } from "../src/data/content/brands";
import { generate } from "../src/engine/world";
import { project } from "../src/platform/view";
import { validate } from "../src/engine/summary";
import { TitleIndex } from "../src/engine/music";
import { key, portrait, ancestry } from "../src/engine/identity";
import { href } from "../src/platform/routes";
const newGame = (seed = 73, mode = 0) =>
  generate(
    {
      ceo: "森川光",
      name: "自訂公司",
      mode,
      difficulty: "normal",
      color: "#CC6699",
    },
    seed,
  );
test("指定世界、核心身份、歷史陣容及頭像門檻", () => {
  const w = newGame(1, 4),
    v = project(w);
  validate(w);
  expect(
    Object.values(w.companies)
      .slice(1)
      .map((c) => c.name),
  ).toEqual(companies.map((c) => c[0]));
  const groups = Object.values(w.groups);
  expect(
    groups.filter((g) => g.brand?.grade === "SSS").map((g) => g.name),
  ).toEqual([]);
  const bts = groups.find((g) => g.name === "BTS")!;
  expect(bts.brand).toMatchObject({ grade: "SS", gradeStep: 99 });
  expect(
    groups.every(
      (g) =>
        g === bts ||
        rank(g.brand!.grade) < rank("SS") ||
        (g.brand!.gradeStep ?? 0) < 99,
    ),
  ).toBe(true);
  expect(directoryRows(v.lists.團體資料庫, "", "", "人氣等級")[0].name).toBe(
    "BTS",
  );
  for (const [name, grade] of Object.entries({
    BIGBANG: "SS",
    "Red Velvet": "S",
    "Stray Kids": "S",
    TXT: "A",
  }))
    expect(groups.find((g) => g.name === name)?.brand?.grade).toBe(grade);
  expect(historicalLevel("Stray Kids", 0)).toBeLessThan(
    historicalLevel("Stray Kids", 1)!,
  );
  expect(historicalLevel("Stray Kids", 1)).toBeLessThan(
    historicalLevel("Red Velvet", 3)!,
  );
  expect(groups.find((g) => g.name === "LE SSERAFIM")?.brand?.grade).toBe("B");
  expect(groups.find((g) => g.name === "BLACKPINK")?.debutOn).toBe(
    "2016-08-12",
  );
  const historicalGroups = groups.filter((g) => g.brand?.disbandedOn);
  expect(historicalGroups).toHaveLength(20);
  expect(Object.values(w.people).filter((p) => p.retirement)).toHaveLength(15);
  expect(v.lists.歷史陣容.map((e) => e.id).sort()).toEqual(
    [
      ...historicalGroups.map((g) => g.id),
      ...historicalGroups.flatMap((g) =>
        g.membershipIds.map((id) => w.memberships[id].personId),
      ),
      ...Object.values(w.people)
        .filter((p) => p.retirement)
        .map((p) => p.id),
    ].sort(),
  );
  expect(v.lists.藝人資料庫).toHaveLength(450);
  expect(v.lists.團體資料庫).toHaveLength(80);
  expect(v.lists.專輯與單曲.length).toBeGreaterThan(300);
  expect(v.lists.旗下團體).toHaveLength(12);
  const portraits: Record<string, number> = {};
  const people = Object.values(w.people);
  expect(people.slice(0, 93).map((p) => p.legalName)).toEqual(
    core.flatMap((c) => c[9].map((m) => m.legal)),
  );
  for (const g of groups.slice(0, 15)) {
    const members = g.membershipIds.map(
      (id) => w.people[w.memberships[id].personId],
    );
    if (g.name === "Red Velvet")
      expect(members.every((p) => p.identity!.nationality === "韓國")).toBe(
        true,
      );
    if (g.name === "TWICE")
      expect(members.find((p) => p.identity?.stage === "YUNFEI")).toMatchObject(
        { legalName: "沈昀霏", identity: { nationality: "台灣" } },
      );
    const n = members.filter((p) => p.portraitAssetId).length;
    if (n) portraits[g.name] = n;
  }
  expect(portraits).toEqual({
    "LOVE GENERATION": 9,
    "E:XIS": 9,
    BIGBANG: 5,
    "Red Velvet": 5,
    "Stray Kids": 8,
    BLACKPINK: 4,
    TWICE: 9,
    BTS: 7,
  });
  expect(v.lists.練習生.every((p) => !!p.portrait)).toBe(true);
  expect(v.lists.個人藝人.every((p) => !!p.portrait)).toBe(true);
  const p = people[0];
  p.profile!.grade = "SS";
  expect(portrait(p, false, "A")).toBeNull();
  p.profile!.grade = "F";
  p.portraitAssetId = portrait(p, false, "S");
  expect(portrait(p, false, "C")).toBe("portrait:" + p.id);
});
test("NPC 資訊投影、團體門檻與心理欄位", () => {
  const w = newGame();
  const p = w.people["person-0"];
  Object.assign(p.profile!, {
    grade: "C",
    stressTolerance: 42,
    personality: "內部性格",
    psychology: "內部心理",
    relationships: ["秘密關係"],
  });
  w.groups["group-0"].brand!.grade = "C";
  const c = project(w).byId.get(p.id)!;
  expect(c.facts).not.toHaveProperty("個人人氣");
  expect(c.facts).not.toHaveProperty("團內人氣");
  expect(c.skills).toHaveProperty("外貌");
  expect(c.facts).not.toHaveProperty("事業目標");
  w.groups["group-0"].brand!.grade = "B";
  const view = project(w),
    b = view.byId.get(p.id)!;
  expect(b.facts).toHaveProperty("團內人氣");
  expect(b.grade).toBeUndefined();
  expect(b.skills).toHaveProperty("外貌");
  expect(b.facts).toHaveProperty("事業目標");
  expect(
    JSON.stringify([view.search, view.lists, ...view.byId.values()]),
  ).not.toMatch(/內部性格|內部心理|秘密關係|stressTolerance/);
});
test("新曲庫命名多樣性及發行類型投影", () => {
  const w = newGame(),
    v = project(w);
  const titles = [...Object.values(w.songs), ...Object.values(w.albums!)].map(
    (x) => x.title,
  );
  expect(new Set(titles.map(key)).size).toBe(titles.length);
  expect(new Set(titles.map(titleShape)).size).toBe(titles.length);
  expect(titleShape("Just Before Three AM")).toBe(
    titleShape("Just Before Nightfall"),
  );
  expect(titleShape("Red Coat")).toBe(titleShape("Blue Coat"));
  for (const word of [/\bsilver\b/i, /\bsilent\b/i, /\brose\b/i])
    expect(titles.filter((t) => word.test(t)).length).toBeLessThanOrEqual(3);
  for (const form of [/^[A-Za-z]+$/, /\?$/, /[0-9]/, /^I /])
    expect(titles.some((t) => form.test(t))).toBeTruthy();
  for (const [type, label] of Object.entries({
    "Single Album": "Single",
    "Full Album": "Album",
    "Mini Album": "EP",
  })) {
    const album = Object.values(w.albums!).find((a) => a.type === type)!;
    expect(v.byId.get(album.id)).toMatchObject({
      tag: label,
      facts: { 類型: label },
    });
  }
});
test("四年防撞、命名容量與備援", () => {
  const t = new TitleIndex();
  expect(t.reserve("LUMÉ / A", "2011-05-01")).toBe(true);
  expect(t.reserve("lume-a", "2007-05-01")).toBe(false);
  expect(t.reserve("LUME A", "2015-05-02")).toBe(true);
  expect(t.choose(["lume a", "Another Word"], "2015-06-03", 0)).toBe(
    "Another Word",
  );
  expect(t.choose(["LUME A"], "2015-06-04", 0)).toBeNull();
  expect(new Set(songTitles.flat().map(key)).size).toBe(3000);
  expect(new Set(albumTitles.map(key)).size).toBe(720);
  expect(compatible(["清純青春", "暗黑叛逆"])).toBe(false);
  expect(compatible(["性感"])).toBe(false);
  const counts = [
    Object.keys(names.family).length,
    ...[
      names.korean,
      names.jpFamily,
      names.japanese,
      names.twFamily,
      names.taiwan,
      names.cnFamily,
      names.china,
      [...names.thai, names.thaiFamily, names.nick],
      [
        ...names.other.flatMap((x) => x.slice(2).flat()),
        ...names.western.flat(),
      ],
      [...names.stageEnglish, ...names.stageKorean],
    ].map((a) => new Set(a.flat()).size),
  ];
  console.log("去重素材", counts);
  expect(
    counts.every(
      (n, i) => n >= [50, 500, 150, 300, 80, 300, 100, 300, 200, 500, 300][i],
    ),
  ).toBeTruthy();
  expect(
    core
      .flatMap((c) => c[9])
      .filter((m) => m.background === "韓國")
      .every((m) => readings[m.stage]),
  ).toBeTruthy();
});
test("多種子背景比例、名稱、日期與關聯", () => {
  test.setTimeout(90000);
  const times: number[] = [];
  for (let i = 0; i < 10; i++) {
    const start = performance.now(),
      w = newGame(i, i % 5);
    times.push(performance.now() - start);
    validate(w);
    const artists = Object.values(w.people).filter(
      (p) => p.debutOn && !p.archived && !p.retired,
    );
    const counts = ancestry.map(
      (a) => artists.filter((p) => p.identity!.ancestry === a).length,
    );
    expect(counts).toEqual([315, 36, 27, 23, 18, 13, 18]);
    expect(new Set(artists.map((p) => key(p.identity!.stage))).size).toBe(450);
    expect(
      Object.values(w.groups).every(
        (g) => g.membershipIds.length <= 12 && rank(g.brand!.grade) >= 0,
      ),
    ).toBeTruthy();
    expect(
      artists
        .filter((p) => p.identity!.background === "韓國")
        .every((p) => /[가-힣]/.test(p.identity!.local) && !!p.identity!.roman),
    ).toBeTruthy();
    if (i === 0)
      console.log("JSON bytes", Buffer.byteLength(JSON.stringify(w)));
  }
  console.log("生成毫秒", times.map(Math.round));
});
test("拒絕破損的日期、關聯、身份、人氣、頭像及作品", () => {
  const original = newGame();
  for (const mutate of [
    (w: typeof original) => (w.people["person-0"].legalName = "錯誤"),
    (w: typeof original) => (w.people["person-0"].profile!.share = 99),
    (w: typeof original) => (w.people["person-5"].portraitAssetId = null),
    (w: typeof original) =>
      (w.people["person-0"].trainingStartOn = "2005-08-15"),
    (w: typeof original) => (w.awards![0].year = 1980),
    (w: typeof original) =>
      (w.memberships["membership-2"].personId = "person-0"),
    (w: typeof original) => (w.songs["song-0"].releasedOn = "2020-01-02"),
    (w: typeof original) =>
      (w.albums!["album-1"].title = w.albums!["album-0"].title),
    (w: typeof original) =>
      (w.groups["group-0"].brand!.concepts = ["暗黑叛逆", "清純青春"]),
  ]) {
    const copy = structuredClone(original);
    mutate(copy);
    expect(() => validate(copy)).toThrow();
  }
});
for (const width of [320, 768, 1440]) {
  test("新世界搜尋、專輯、長名稱與偏好 " + width, async ({ page }) => {
    test.setTimeout(120000);
    await page.setViewportSize({ width, height: 844 });
    await page.goto("./");
    await page.evaluate(() =>
      localStorage.setItem(
        "idol.platform.1",
        JSON.stringify({ compact: true, artists: true }),
      ),
    );
    await page.getByText("開始新遊戲").click();
    await page.getByText("下一步").click();
    await page.getByText("下一步").click();
    await page.getByLabel("公司名稱").fill("Long Name Music");
    await page.getByLabel("CEO 姓名").fill("林青");
    await page.getByText("下一步").click();
    const start = Date.now();
    await page.getByText("建立世界").click();
    await page.locator(".summaryBar").waitFor();
    console.log(width, "建立並保存至總覽 ms", Date.now() - start);
    await expect(page.locator(".platform")).not.toHaveClass(/compact/);
    await page.getByLabel("全站搜尋").click();
    await page.getByRole("searchbox", { name: /搜尋公司/ }).fill("le sserafim");
    await page
      .locator(".results a")
      .filter({ hasText: "LE SSERAFIM" })
      .first()
      .click();
    await expect(page.locator(".content")).toContainText("FEARNOT");
    await page.locator(".results a").first().click();
    await expect(page.locator(".content")).toContainText("水瀨莉央");
    for (const route of [
      "藝人資料庫",
      "團體資料庫",
      "音樂作品",
      "專輯與單曲",
      "歷史陣容",
      "產業歷史",
    ]) {
      await page.evaluate((h) => (location.hash = h), href(route));
      await expect(page.locator(".pageTitle h2")).toHaveText(route);
      if (route === "藝人資料庫") {
        await expect(page.getByRole("table")).toBeVisible();
        await page.getByLabel("排序").selectOption("人氣等級");
      }
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(width);
      if (route === "專輯與單曲") {
        await page.locator(".identity a").first().click();
        await expect(page.locator(".content")).toContainText("曲目");
        await page.locator(".results a").first().click();
        await expect(page.locator(".content")).toContainText("作曲");
        await page.reload();
        await expect(page.locator(".content")).toContainText("演唱語言");
      }
    }
  });
}
