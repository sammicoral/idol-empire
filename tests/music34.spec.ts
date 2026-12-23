import { test, expect } from "@playwright/test";
import { generate } from "../src/engine/world";
import { generate as old } from "./legacyWorld";
import { migrate, importWorld, exportWorld } from "../src/engine/migration";
import {
  assignCareers,
  activities,
  activity,
  fixedWriting,
} from "../src/engine/careers";
import {
  effective,
  strength,
  qualifies,
  rosterQualifies,
} from "../src/engine/ability";
import { settle, score, hitIndex, type Impact } from "../src/engine/hits";
import { project } from "../src/platform/view";
import { href } from "../src/platform/routes";
import { validate } from "../src/engine/summary";
import type { World } from "../src/engine/model";
const setup = {
  ceo: "金明",
  name: "微光企劃",
  mode: 4,
  color: "#123456",
  difficulty: "normal" as const,
};
test.setTimeout(120000);
test("五項 Solo、團體出身、創作加分及女團資格", () => {
  const skills = [80, 75, 60, 85, 70, 90];
  expect(strength(skills)).toBe(460 / 6);
  expect(strength(Array(6).fill(80), { creation: 90 })).toBe(84.5);
  expect(strength(Array(6).fill(99), { creation: 100 })).toBe(100);
  for (const soloStructure of ["vocal", "rap"] as const)
    for (const creation of [null, 85]) {
      const mode = { soloStructure, creation };
      expect(Object.keys(effective(skills, mode))).toEqual([
        soloStructure === "vocal" ? "歌唱" : "Rap",
        creation ? "創作" : "舞蹈",
        "表現力",
        "外貌",
        "魅力",
      ]);
      expect(strength(skills, mode)).toBe(
        ((soloStructure === "vocal" ? 80 : 60) + (creation ?? 75) + 245) / 5,
      );
    }
  const w = generate(setup, 10);
  const npc = w.companies["company-1"],
    player = w.companies[w.playerCompanyId];
  const member = { skills, trainedBy: npc.id, creation: 90 };
  expect(rosterQualifies(npc, [member], "女")).toBe(false);
  expect(rosterQualifies(player, [member], "女")).toBe(true);
  expect(qualifies(npc, member, "solo", "女")).toBe(true);
  expect(
    qualifies(npc, { ...member, previouslyDebuted: true }, "group", "女"),
  ).toBe(true);
  expect(skills[4]).toBe(70);
  const p = w.people["person-0"];
  p.roles.push("soloist");
  p.profile!.creation = null;
  assignCareers(w);
  expect(p.profile!.creation).toBeNull();
  expect(p.profile!.soloStructure).toBeUndefined();
  expect(strength(p.profile!.skills, p.profile!)).toBe(
    strength(p.profile!.skills),
  );
});
test("年度資料按實際活躍年結算，允許跨年、非主打、同團及零一位，不重選", () => {
  const w = generate(setup, 5);
  const a = Object.values(w.albums!).find(
    (a) => a.tracks.length > 7 && a.performerId.startsWith("group"),
  )!;
  const [first, second, third] = a.tracks;
  for (const id of a.tracks) w.songs[id].releasedOn = "2024-12-30";
  const x: Impact = {
    id: first,
    year: 2025,
    days: 70,
    wins: 0,
    discussion: 900,
    quality: 95,
    popularity: 0,
  };
  expect(score(x)).toBeGreaterThan(42);
  expect(score({ ...x, wins: 1e10, days: 1e10 })).toBeLessThanOrEqual(100);
  const inputs = [
    x,
    x,
    { ...x, id: second },
    { ...x, id: third, year: 2027 },
    { ...x, year: 2026 },
  ];
  w.annualHits = {};
  settle(w, "2025-12-31", inputs, 2024);
  expect(w.annualHits).toEqual({ 2024: [] });
  settle(w, "2028-01-01", inputs, 2024);
  expect(w.annualHits[2025]).toEqual([first, second].sort());
  expect(w.annualHits[2026]).toEqual([]);
  expect(w.annualHits[2027]).toEqual([third]);
  const original = JSON.stringify(w.annualHits);
  settle(w, "2028-02-01", inputs.reverse(), 2024);
  expect(JSON.stringify(w.annualHits)).toBe(original);
  const index = hitIndex(w);
  expect(index.grade(a.performerId, "F")).toBe("D");
  expect(index.grade("person-0", "F")).toBe("F");
  expect(index.grade(a.performerId, "A")).toBe("A");
  const copy = structuredClone(w);
  copy.annualHits = {};
  settle(copy, "2028-01-01", inputs, 2024);
  expect(copy.annualHits).toEqual(w.annualHits);
});
test("核心創作固定、單曲風、正規專輯、年度及公開投影", () => {
  const w = generate(setup, 3),
    v = project(w);
  const songs = Object.values(w.songs);
  expect(songs).toHaveLength(3500);
  expect(new Set(Object.values(w.annualHits!).flat()).size).toBe(
    Object.values(w.annualHits!).flat().length,
  );
  expect(JSON.stringify(v.search)).not.toMatch(
    /Solo人氣"|歷史最高名次|次曲風|舞台表現力|羅馬拼音"|discussion|quality/,
  );
  for (const g of Object.values(w.groups)) {
    expect(activities).toContain(g.brand!.activity);
    if (g.brand!.grade.startsWith("S")) {
      expect(
        songs.filter((s) => s.performerId === g.id).length,
      ).toBeGreaterThanOrEqual(g.name === "Stray Kids" ? 15 : 30);
      expect(
        Object.values(w.albums!).filter(
          (a) => a.performerId === g.id && a.type === "Full Album",
        ).length,
      ).toBeGreaterThanOrEqual(g.name === "Stray Kids" ? 1 : 2);
    }
    const fixed = fixedWriting[g.name];
    if (fixed)
      for (const mid of g.membershipIds) {
        const p = w.people[w.memberships[mid].personId];
        expect(p.profile!.creation).toBe(fixed[p.identity!.stage]);
        if (p.identity!.stage === "SEOK")
          expect(
            songs.some((s) =>
              Object.values(s.music!.contributors ?? {})
                .flat()
                .includes(p.id),
            ),
          ).toBe(false);
      }
  }
  expect(activity("2018年已解散")).toBe("已解散");
  expect(activity("全球現象級團體")).toBe("活躍");
  expect(activity("團體活動休止")).toBe("休團");
  const trainees = v.lists.練習生;
  expect(trainees.some((e) => e.skills?.創作)).toBe(true);
  expect(trainees.some((e) => !e.skills?.創作)).toBe(true);
});
test("早期缺少能力的快照可重現、匯入匯出及失敗保護", () => {
  const world = old(setup, 2),
    json = JSON.stringify(world);
  const migrated = importWorld(json);
  expect(JSON.stringify(world)).toBe(json);
  expect(migrate(migrated)).toBe(migrated);
  expect(
    exportWorld(importWorld(exportWorld(migrated))) === exportWorld(migrated),
  ).toBe(true);
  expect(migrated.songs).toEqual(world.songs);
  expect(Object.keys(migrated.people)).toEqual(Object.keys(world.people));
  expect(
    Object.values(migrated.people).filter((p) => p.profile?.soloStructure),
  ).toHaveLength(40);
  expect(Object.values(migrated.songs)).toHaveLength(1500);
  expect(() => migrate({ ...world, people: {} })).toThrow();
});
test("IndexedDB 遷移交易、失敗回滾、備份與重載", async ({ page }) => {
  const w = old(setup, 6);
  await page.goto("./");
  await page.getByText("開始新遊戲").waitFor();
  async function write(world: World) {
    await page.evaluate(
      (w) =>
        new Promise<void>((ok, fail) => {
          const r = indexedDB.open("idol-empire", 1);
          r.onsuccess = () => {
            const tx = r.result.transaction("games", "readwrite");
            tx.objectStore("games").put(w, "initial");
            tx.objectStore("games").put("其他存檔", "other");
            tx.oncomplete = () => ok();
            tx.onabort = () => fail();
          };
        }),
      world,
    );
    await page.reload();
  }
  const read = () =>
    page.evaluate(
      () =>
        new Promise<string>((ok) => {
          const r = indexedDB.open("idol-empire", 1);
          r.onsuccess = () => {
            const read = r.result
              .transaction("games")
              .objectStore("games")
              .getAll();
            read.onsuccess = () =>
              ok(
                JSON.stringify(
                  read.result
                    .filter((x) => !Array.isArray(x))
                    .sort(
                      (a, b) =>
                        Number(typeof a === "string") -
                        Number(typeof b === "string"),
                    ),
                ),
              );
          };
        }),
    );
  const invalid = { ...w, people: {} };
  await write(invalid);
  await expect(page.getByText(/無法讀取存檔/)).toBeVisible();
  expect((await read()) === JSON.stringify([invalid, "其他存檔"])).toBeTruthy();
  await write(w);
  await page.getByText("繼續遊戲").click();
  await page.locator(".summaryBar").waitFor();
  const original = await read();
  expect(original === JSON.stringify([migrate(w), w, "其他存檔"])).toBeTruthy();
  await page.reload();
  await page.locator(".summaryBar").waitFor();
  expect((await read()) === original).toBeTruthy();
});
test("年度金星及歌曲署名連結", async ({ page }) => {
  const w = generate(setup, 10);
  validate(w);
  const song = Object.values(w.annualHits!)
    .flat()
    .map((id) => w.songs[id])
    .find((s) => s.music!.contributors)!;
  await page.goto("./");
  await page.getByText("開始新遊戲").waitFor();
  await page.evaluate(
    (w) =>
      new Promise<void>((ok) => {
        const r = indexedDB.open("idol-empire", 1);
        r.onsuccess = () => {
          const tx = r.result.transaction("games", "readwrite");
          tx.objectStore("games").put(w, "initial");
          tx.oncomplete = () => ok();
        };
      }),
    w,
  );
  await page.goto("./" + href(song.music!.albumId));
  await page.reload();
  await page
    .locator(".tracks a")
    .and(page.locator(`[href="${href(song.id)}"]`))
    .first()
    .click();
  await expect(page.locator(".content .hitStar").first()).toBeVisible();
  await expect(
    page.locator(".content dt").filter({ hasText: "年度熱門歌曲" }),
  ).toHaveCount(0);
  await expect(page.locator(".content .hitStar").first()).toHaveAttribute(
    "title",
    /年度熱門歌曲/,
  );
  await expect(page.locator('dd a[href*="person-"]').first()).toBeVisible();
  await page.evaluate((h) => (location.hash = h), href("company-2"));
  const roster = page.getByRole("button", { name: "旗下藝人", exact: true });
  await roster.click();
  await page
    .locator(".content .results a")
    .filter({ hasText: "BIGBANG" })
    .click();
  const works = page.getByRole("button", { name: "作品", exact: true });
  await works.click();
  await page.locator(".releaseTitle").first().click();
  await expect(page.locator(".tracks")).toBeVisible();
  await page.locator(".tracks a").first().click();
  await expect(page.locator(".content")).toContainText("演唱語言");
  const back = page.getByLabel("返回上一頁");
  await back.click();
  await expect(page.locator(".tracks")).toBeVisible();
  await page.goBack();
  await expect(works).toHaveAttribute("aria-pressed", "true");
  await back.click();
  await expect(roster).toHaveAttribute("aria-pressed", "true");
  await page
    .locator(".content .results a")
    .filter({ hasText: "BIGBANG" })
    .click();
  await expect(works).toHaveAttribute("aria-pressed", "false");
});
import { companySizes } from "../src/engine/companySize";
import { directoryRows } from "../src/platform/Directory";
import { coreTargets } from "../src/engine/discography";
import { policy } from "../src/engine/ability";
test("公司規模可變且舊名相容，完整曲庫與索引", () => {
  const w = generate(setup, 0);
  w.companies["company-1"].profile!.size = "四大娛樂公司";
  const other = w.companies["company-9"];
  other.profile!.size = "娛樂龍頭公司";
  expect(policy(other).homegrownGroupMinimum).toBe(75);
  const v = project(w);
  for (const list of [v.lists.公司資料庫, v.lists.競爭公司]) {
    expect(directoryRows(list, "", companySizes[3], "名稱")).toHaveLength(5);
    expect(directoryRows(list, "AURA", companySizes[3], "名稱")).toHaveLength(
      1,
    );
  }
  expect(v.byId.get("company-1")!.facts!.規模).toBe(companySizes[3]);
  const last = v.lists.音樂作品.at(-1)!;
  expect(
    directoryRows(v.lists.音樂作品, last.name, last.tag, "名稱"),
  ).toContain(last);
  expect(
    v.releasesByArtist.get(last.performer!)!.some((a) => a.id === last.album),
  ).toBeTruthy();
  for (const id of Object.values(last.credits!).flat())
    expect(v.songsByCreator.get(id)).toContain(last);
});
test("核心曲量與詞曲參與", () => {
  const w = generate({ ...setup, mode: 0 }, 0);
  for (const g of Object.values(w.groups)) {
    const target = coreTargets[g.name];
    if (!target) continue;
    const songs = Object.values(w.songs).filter((s) => s.performerId === g.id);
    expect(songs.length).toBeGreaterThanOrEqual(target[0]);
    expect(songs.length).toBeLessThanOrEqual(target[1]);
    if (fixedWriting[g.name]) {
      const members = g.membershipIds.map((id) => w.memberships[id].personId);
      expect(
        songs.filter((s) =>
          ["作詞", "作曲"].some((r) =>
            s.music?.contributors?.[r]?.some((id) => members.includes(id)),
          ),
        ).length,
      ).toBeGreaterThan(songs.length / 2);
    }
  }
});
test("年度相對競爭、候選去重及歷史人口", () => {
  const w = generate(setup, 9);
  expect(
    Object.values(w.groups).filter((g) => g.brand?.disbandedOn),
  ).toHaveLength(20);
  expect(Object.values(w.people).filter((p) => p.retirement)).toHaveLength(15);
  const pool = Object.values(w.songs)
    .slice(0, 10)
    .map(({ id }, i) => ({
      id,
      year: 2020,
      quality: 10,
      popularity: 5,
      days: i / 100,
      wins: 0,
      discussion: i / 10,
    }));
  function run(rows: Impact[]) {
    const world = { ...w, annualHits: {} } as World;
    settle(world, "2021-01-01", rows);
    return world.annualHits![2020];
  }
  expect(run(pool).length).toBeGreaterThanOrEqual(5);
  expect(run(pool)).toEqual(
    run(
      pool.map((x) => ({
        ...x,
        days: x.days * 100,
        discussion: x.discussion * 10,
      })),
    ),
  );
  expect(
    run([
      ...pool.slice(0, 4),
      pool[0],
      { ...pool[7], quality: NaN },
      { ...pool[8], year: 2021 },
    ]),
  ).toHaveLength(4);
});
