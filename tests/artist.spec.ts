import { test, expect } from "@playwright/test";
import { bodyView } from "../src/engine/physique";
import { generate } from "../src/engine/world";
import { generate as legacy } from "./legacyWorld";
import { validate } from "../src/engine/summary";
import {
  strength,
  qualifies,
  rosterQualifies,
  relativePopularity,
  initialMinimum,
} from "../src/engine/ability";
import { validCEO, fillCEO } from "../src/engine/ceo";
import { displayName } from "../src/engine/displayName";
import { rank } from "../src/data/content/core";
import { project } from "../src/platform/view";
import { href } from "../src/platform/routes";
import { catalogueFor } from "../src/platform/Releases";
import { traineeRows, defaults, numeric } from "../src/platform/Trainees";
const setup = {
  name: "測試經紀",
  ceo: "李 Hana",
  color: "#C15C8C",
  mode: 4,
  difficulty: "normal" as const,
};
test.setTimeout(120000);
test("CEO 驗證、舊存檔補填及姓名顯示", () => {
  for (const ceo of ["", "  ", "李\u200b", "\n"])
    expect(() => generate({ ...setup, ceo }, 2)).toThrow();
  for (const name of ["이혜진", "水野葵", "Ari Dawn", "วิชัย", "張嘉明"])
    expect(validCEO(name)).toBeTruthy();
  const old = legacy(setup, 2),
    w = fillCEO(old, setup.ceo);
  expect(w.people).toBe(old.people);
  expect(project(w).ceo).toBe(setup.ceo);
  expect(() => fillCEO(w, "其他")).toThrow();
  const p = generate(setup, 1).people["person-0"];
  p.identity!.aliasType = "韓文";
  p.identity!.stage = "하늘";
  expect(displayName(p)).toBe("天空");
  expect(p.identity!.stage).toBe("하늘");
  p.identity!.stage = "가민";
  expect(displayName(p)).toMatch(/^[a-z]+$/i);
});
test("六項等權、資格不捨入、轉會與既有能力不保底", () => {
  const w = generate(setup, 9),
    main = w.companies["company-1"],
    own = w.companies[w.playerCompanyId];
  expect(strength([88, 86, 55, 96, 100, 94, 0])).toBe(86.5);
  const weak = { skills: [65, 65, 65, 65, 65, 64.9], trainedBy: main.id },
    pass = { ...weak, skills: Array(6).fill(65) },
    star = { skills: Array(6).fill(98) };
  expect(strength(weak.skills).toFixed(1)).toBe("65.0");
  for (const c of [own, main]) {
    expect(qualifies(c, weak, "solo")).toBeFalsy();
    expect(rosterQualifies(c, [star, star, star, star, weak])).toBeFalsy();
    expect(qualifies(c, pass, "solo")).toBeTruthy();
  }
  expect(rosterQualifies(main, [pass])).toBeFalsy();
  expect(
    rosterQualifies(main, [{ ...pass, skills: Array(6).fill(75) }]),
  ).toBeTruthy();
  expect(rosterQualifies(own, [pass])).toBeTruthy();
  expect(
    rosterQualifies(main, [{ ...pass, previouslyDebuted: true }]),
  ).toBeTruthy();
  const p = w.people["person-0"];
  p.trainedBy = own.id;
  expect(initialMinimum(p, main, "A")).toBe(65);
  p.profile!.skills = Array(6).fill(40);
  p.profile!.popularity = 99;
  project(w);
  initialMinimum(p, main, "SS");
  expect(strength(p.profile!.skills)).toBe(40);
  expect(relativePopularity(12, [19, 12, 12, 10]).rank).toBe(2);
});
test("各開局的藝人能力、分級、團內資訊與新核心設定", () => {
  for (let i = 0; i < 10; i++) {
    const w = generate({ ...setup, mode: i % 5 }, i),
      v = project(w);
    validate(w);
    let active = 0;
    for (const c of Object.values(w.contracts)) {
      const p = w.people[c.personId],
        entry = v.byId.get(p.id);
      if (
        p.profile &&
        !p.profile.skills.every(
          (s, j) => s <= p.profile!.potentialBySkill![j] && s <= 100 && s >= 0,
        )
      )
        throw Error("能力上限");
      if (c.kind === "trainee" || c.kind === "artist") {
        if (
          p.profile?.grade ||
          p.profile?.soloGrade ||
          entry?.grade ||
          entry?.facts?.人氣等級
        )
          throw Error("不適用人氣分級");
      }
      if (c.kind === "solo" && !entry?.grade) throw Error("Solo 人氣");
      if (!p.debutOn || p.archived) continue;
      active++;
      if (
        !entry?.skills ||
        Object.keys(entry.skills).length !==
          (c.kind === "solo" ? 5 : p.profile?.creation ? 7 : 6) ||
        /[가-힣]/.test(entry.name)
      )
        throw Error("公開能力或藝名");
      const g = c.groupId ? w.groups[c.groupId] : undefined;
      const floor =
        rank(g?.brand?.grade ?? entry.grade!) >= rank("S")
          ? 80
          : g &&
              +c.companyId.split("-")[1] >= 1 &&
              +c.companyId.split("-")[1] <= 4
            ? 75
            : 65;
      if ((entry.average !== undefined) !== (c.companyId === v.owner))
        throw Error("綜合實力公開");
      if (strength(p.profile!.skills, {...p.profile!,actualLooks:entry.actualLooks}) < floor)
        throw Error("能力門檻");
      if (
        g &&
        !!entry.relative !==
          (c.companyId === v.owner || rank(g.brand!.grade) >= rank("B"))
      )
        throw Error("占比門檻");
    }
    expect(active).toBe(450);
    expect(JSON.stringify(v.search)).not.toMatch(
      /potentialBySkill|stressTolerance/,
    );
    for (const [title, grade, shares] of [
      ["BTS", "SS", [13, 12, 12, 11, 15, 19, 18]],
      ["TWICE", "SS", [14, 8, 12, 14, 11, 10, 8, 8, 15]],
    ] as const) {
      const group = v.lists.團體資料庫.find((g) => g.name === title)!;
      expect(group.grade).toBe(grade);
      const entries = group.members!.map((id) => v.byId.get(id)!);
      expect(entries.map((e) => e.relative!.share)).toEqual(shares);
      expect(shares.reduce((a: number, b) => a + b, 0)).toBe(100);
      if (title === "BTS") {
        expect(Math.max(...shares) - Math.min(...shares)).toBe(8);
        expect(Object.values(entries[5].skills!)).toEqual([
          86, 82, 65, 94, 100, 94, 60,
        ]);
        expect(Object.values(entries[6].skills!)).toEqual([
          93, 88, 80, 95, 93, 96, 71,
        ]);
        expect(
          entries.slice(0, 5).every((e) => +e.skills!.外貌 <= 89),
        ).toBeTruthy();
        expect(
          entries
            .slice(5)
            .map((e) => [
              strength(Object.values(e.skills!).map(Number)),
              e.relative!.rank,
            ]),
        ).toEqual([
          [521 / 6, 1],
          [545 / 6, 2],
        ]);
      } else {
        expect(entries[8]).toMatchObject({
          name: "YUNFEI",
          legal: "沈昀霏",
          skills: { 外貌: 100 },
          relative: { tied: false, rank: 1, share: 15 },
        });
        expect(entries[0].relative?.rank).toBe(2);
        expect(entries[3].relative?.rank).toBe(2);
      }
    }
  }
});
test("發行物依成員參與期間及署名分類，避免重複", () => {
  const w = generate(setup, 7),
    g = w.groups["group-0"],
    m = w.memberships[g.membershipIds[0]];
  const album = Object.values(w.albums!).find((a) => a.performerId === g.id)!;
  const list = () => {
    const v = project(w);
    return catalogueFor(v, v.byId.get(m.personId)!);
  };
  expect(list().get("團體作品")?.has(album.id)).toBe(true);
  m.joinedOn = "2020-01-01";
  expect(list().has("團體作品")).toBe(false);
  album.creatorIds = [m.personId, m.personId];
  album.collaboratorIds = [m.personId];
  expect(
    [...list().get("參與創作作品")!.keys()].filter((id) => id === album.id),
  ).toHaveLength(1);
  expect(list().get("合作作品")?.size).toBe(1);
});
test("練習生年資、年齡、國籍、性別及能力雙向排序", () => {
  const w = generate(setup, 7);
  const p = Object.values(w.contracts).find(
    (c) => c.companyId === w.playerCompanyId && c.kind === "trainee",
  )!;
  w.people[p.personId].trainingStartOn = "2019-08-01";
  const items = project(w).lists.練習生,
    e = items[0];
  expect(e.trainingMonths).toBe(5);
  const filters = {
    性別: String(e.facts!.性別),
    國籍: e.nationality!,
    最低年齡: String(e.age),
    最高年齡: String(e.age),
    最短月數: "5",
    最長月數: "5",
  };
  expect(traineeRows(items, filters, "名稱", false)).toContain(e);
  expect(
    traineeRows(items, { ...filters, 最短月數: "6" }, "名稱", false),
  ).toHaveLength(0);
  for (const item of items) {
    const person = w.people[item.id as keyof typeof w.people];
    const profile = person.profile!;
    const looks = bodyView(
      w.bodies![item.id],
      person.birthDate,
      w.gameDate,
      profile.skills[4],
    );
    expect(item.skills!.外貌).toBe(profile.skills[4]);
    expect(item.appearanceText).toBe(String(looks.text));
    expect(item.actualLooks).toBe(looks.actual);
    expect(item.average).toBe(
      strength(profile.skills, { ...profile, actualLooks: looks.actual }),
    );
  }
  for (const k of numeric) {
    const a = traineeRows(items, defaults, k, false),
      b = traineeRows(items, defaults, k, true);
    const value = (x: typeof e) =>
      k === "年齡"
        ? x.age
        : k === "練習年資"
          ? x.trainingMonths
          : k === "綜合實力"
            ? x.average
            : k === "外貌"
              ? x.actualLooks
              : x.skills![k];
    expect(a.map(value)).toEqual(b.reverse().map(value));
    expect(a.map(value)).toEqual(
      a.map(value).sort((x, y) => Number(x) - Number(y)),
    );
  }
});
for (const width of [320, 768, 1440])
  test("CEO、練習生比較、公司名單與作品 " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 320 ? 568 : 900 });
    await page.goto("./");
    // Previously saved reports can still be pending after a reload.
    const reports = page.getByRole("dialog", { name: "新星探報告" });
    await page.addLocatorHandler(reports, async () => {
      await reports.getByRole("button", { name: "稍後處理" }).click();
    });
    await page.getByText("開始新遊戲").click();
    await page.getByRole("button", { name: /大型娛樂集團/ }).click();
    const next = () => page.getByText("下一步").click();
    await next();
    await next();
    await page.getByLabel("公司名稱").fill(setup.name);
    await next();
    await expect(page.getByRole("alert")).toContainText("CEO");
    await page.getByLabel("CEO 姓名").fill(setup.ceo);
    await next();
    await page.getByText("建立世界").click();
    await expect(page.locator(".summaryBar")).toContainText(setup.ceo);
    await page.reload();
    await expect(page.locator(".summaryBar")).toContainText(setup.ceo);
    async function go(s: string) {
      await page.evaluate((h) => (location.hash = h), href(s));
    }
    if (width === 320) {
      for (const [w, theme] of [
        [320, "light"],
        [390, "dark"],
      ] as const) {
        await page.setViewportSize({ width: w, height: 680 });
        await page.evaluate(
          (t) => localStorage.setItem("idol-empire.theme", t),
          theme,
        );
        await page.reload();
        await expect(page.locator(".managed")).toHaveAttribute(
          "data-theme",
          theme,
        );
        await go("公司總覽");
        await expect(page.locator(".officeDigest")).toBeVisible();
        for (const [route, selector] of [
          ["練習生", ".trainee"],
          ["group-1", ".member"],
        ]) {
          await go(route);
          const item = page.locator(selector).first();
          await expect(item.locator(".avatar")).toHaveCSS(
            "width",
            selector === ".trainee" ? "72px" : "64px",
          );
          expect(
            await item.evaluate(
              (n) =>
                n.scrollWidth <= n.clientWidth &&
                document.documentElement.scrollWidth <= innerWidth,
            ),
          ).toBeTruthy();
          await (selector === ".trainee" ? item.locator("a") : item).click();
          const header = page.locator(".personHeader");
          await expect(header.locator(".avatar")).toHaveCSS("width", "96px");
          await expect(
            page.locator(".content dl dt").getByText("國籍", { exact: true }),
          ).toBeVisible();
          if (selector === ".trainee") {
            const tabs = page.locator(".personTabs button");
            await expect(tabs).toHaveCount(12);
            for (const t of await tabs.all()) {
              await t.click();
              await expect(t).toHaveAttribute("aria-pressed", "true");
              await expect(t).toBeInViewport({ ratio: 0.98 });
            }
          } else {
            await header.locator("a").click();
            await expect(item).toBeVisible();
          }
          expect(
            await page.evaluate(
              () => document.documentElement.scrollWidth <= innerWidth,
            ),
          ).toBeTruthy();
        }
      }
      await page.setViewportSize({ width, height: 568 });
    }
    await go("練習生");
    const card = page.locator(".trainee").first();
    await expect(card).not.toContainText("綜合實力");
    await card.locator("button").click();
    await expect(card).toContainText("綜合實力");
    await expect(card).not.toContainText(setup.name);
    await expect(card).not.toContainText(/未滿|歲以上|16 至/);
    await expect(page.locator(".grade")).toHaveCount(0);
    expect([6, 7]).toContain(await card.locator(".skillGrid b").count());
    await page.locator(".traineeFilters summary").click();
    await page.getByLabel("最低年齡").fill("18");
    await page.getByLabel("排序").selectOption("綜合實力");
    await page.getByRole("button",{name:"由高至低"}).click();
    await expect(page.getByLabel("表格模式")).toHaveCount(0);
    await expect(page.locator(".trainee").first()).toBeVisible();
    await expect(page.getByLabel("最低年齡")).toHaveValue("18");
    for (const route of [
      "練習生",
      "公司資料庫",
      "團體資料庫",
      "藝人資料庫",
      "音樂作品",
    ]) {
      await go(route);
      await expect(page.locator(".pageTitle h2")).toHaveText(route);
      expect(
        await page
          .locator(".filters select:visible")
          .evaluateAll((nodes) => nodes.every((n) => n.clientWidth >= 90)),
      ).toBe(true);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
    }
    await go("company-4");
    await expect(page.locator(".content")).toContainText("旗下團體");
    await expect(page.locator(".content")).not.toContainText("已出道藝人");
    await expect(page.locator(".content")).not.toContainText("RUNE");
    await go("company-3");
    await expect(page.locator(".content")).toContainText("旗下 Solo 藝人");
    await go("group-0");
    await page.getByRole("button", { name: "作品", exact: true }).click();
    const first = page.locator('.results a[href*="album-"]').first();
    await expect(first).not.toContainText(/\d+ 首/);
    await first.click();
    await expect(page.locator(".content")).toContainText("主打歌");
    await expect(page.locator(".tracks")).not.toContainText("作詞");
    await page.locator(".tracks a").first().click();
    await expect(page.locator(".content")).toContainText("作詞");
  });
test("固定核心隊長、玩家隊長與全外籍候選", async () => {
  const { chooseLeader } = await import("../src/engine/roster");
  const w = generate(setup, 40);
  const g = Object.values(w.groups).find(
    (g) => g.companyId === w.playerCompanyId,
  )!;
  const m = g.membershipIds.map((id) => w.memberships[id]);
  expect(m.filter((i) => i.leaderFlag)).toHaveLength(1);
  const members = m.map((i) => w.people[i.personId]);
  members.forEach((p) => (p.identity!.ancestry = "日本"));
  const leader = chooseLeader(
    members,
    () => ({ leadership: 0.5, maturity: 0.5, korean: 0.5 }),
    () => 0.5,
  );
  expect(members).toContain(leader);
  const chosen = members.find((p) => p.profile!.position.includes("忙內"))!;
  m.forEach((i) => (i.leaderFlag = i.personId === chosen.id));
  expect(project(w).byId.get(chosen.id)?.leader).toBe(true);
});
