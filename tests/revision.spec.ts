import { test, expect } from "@playwright/test";
import { generate } from "../src/engine/world";
import { generate as legacy } from "./legacyWorld";
import { validate } from "../src/engine/summary";
import { brands, futureCompanies } from "../src/data/content/brands";
import { key, near } from "../src/engine/identity";
import { reserveCompany, reserveGroup } from "../src/engine/brandPool";
import { editBirthName, spelling, suggestion } from "../src/engine/birthName";
import { project } from "../src/platform/view";
import { href } from "../src/platform/routes";
import type { Person } from "../src/engine/model";
const setup = {
  ceo: "김하늘",
  name: "海洋",
  mode: 4,
  color: "#CC6699",
  difficulty: "normal" as const,
};
const draft = { legal: "金星澄", local: "김성징", roman: "Kim Seongjing" };
test("四大上市年份、歷史及舊版快照", () => {
  const w = generate(setup, 23);
  validate(w);
  const v = project(w);
  [2001, 2012, 2011, 2019].forEach((year, i) => {
    const id = `company-${i + 1}` as const;
    const c = w.companies[id];
    expect(c.profile).toMatchObject({ listed: true, listingYear: year });
    expect(v.byId.get(id)?.facts?.上市年份).toBe(year + " 年");
    expect(
      v.lists.產業歷史.some(
        (e) => e.id === id && e.tag.includes("上市") && e.date === String(year),
      ),
    ).toBeTruthy();
    expect(year).toBeLessThan(+w.gameDate.slice(0, 4));
  });
  const aura = w.companies["company-4"];
  expect(aura.foundedOn).toBe("2008-01-01");
  expect(aura.profile?.target).toBe(18);
  aura.profile!.listed = false;
  expect(() => validate(w)).toThrow();
  delete w.contentRevision;
  for (const c of Object.values(w.companies))
    if (c.profile) delete c.profile.listingYear;
  aura.profile!.history.pop();
  validate(w);
  expect(project(w).byId.get(aura.id)?.facts?.上市狀態).toBe("尚未上市");
});
test("品牌正規化、近似拼寫及候選耗盡", () => {
  for (const [names, min] of [
    [brands.map((b) => b[0]), 300],
    [brands.map((b) => b[1]), 300],
    [futureCompanies, 100],
  ] as const) {
    expect(new Set(names.map(key)).size).toBe(names.length);
    expect(names.length).toBeGreaterThanOrEqual(min);
  }
  const used = new Set([...brands.flat(), ...futureCompanies].map(key));
  expect(near(key("Day-break CLUB"), used)).toBeTruthy();
  expect(near(key("Daybreek Club"), used)).toBeTruthy();
  for (let i = 0; i < 20; i++) {
    const old = new Set(used);
    const pair = reserveGroup(used),
      company = reserveCompany(used);
    for (const name of [...pair, company])
      expect(near(key(name), old)).toBeFalsy();
    expect(used.size).toBe(old.size + 3);
  }
});
for (const [label, make] of [
  ["新版", generate],
  ["舊版", legacy],
] as const) {
  test(label + "本名資格、重名、關聯及搜尋", () => {
    const w = make(setup, 43),
      contracts = Object.values(w.contracts);
    const c = contracts.find(
      (c) => c.kind === "trainee" && c.companyId === w.playerCompanyId,
    )!;
    const id = c.personId,
      p = w.people[id];
    for (const legal of ["", "   ", "名\u0000字", "\u202e測試", "123"])
      expect(() => editBirthName(w, id, { ...draft, legal })).toThrow();
    expect(() => editBirthName(w, id, spelling(p))).toThrow();
    for (const bad of [
      contracts.find(
        (c) => c.kind === "trainee" && c.companyId !== w.playerCompanyId,
      )!,
      contracts.find(
        (c) => c.kind === "artist" && c.companyId === w.playerCompanyId,
      )!,
    ])
      expect(() => editBirthName(w, bad.personId, draft)).toThrow();
    p.everDebuted = true;
    expect(() => editBirthName(w, id, draft)).toThrow();
    delete p.everDebuted;
    const copy = structuredClone(w);
    const next = editBirthName(w, id, draft);
    expect(w).toEqual(copy);
    validate(next);
    const person = next.people[id];
    expect(person).toEqual({
      ...p,
      legalName: draft.legal,
      birthNameEdited: true,
      ...(p.identity
        ? {
            identity: {
              ...p.identity,
              stage: draft.legal,
              local: draft.local,
              roman: draft.roman,
            },
          }
        : { birthSpelling: { local: draft.local, roman: draft.roman } }),
    });
    expect({ ...next, people: w.people }).toEqual(w);
    expect(JSON.stringify(person)).not.toContain(p.legalName);
    const v = project(next);
    for (const entry of [
      v.byId.get(id),
      v.lists.練習生.find((e) => e.id === id),
      v.search.find((e) => e.id === id),
    ]) {
      expect(entry?.name).toBe(draft.legal);
      expect(JSON.stringify(entry)).not.toContain(p.legalName);
    }
    const other = contracts.find(
      (x) =>
        x !== c && x.kind === "trainee" && x.companyId === w.playerCompanyId,
    )!;
    expect(editBirthName(next, other.personId, draft).people[id]).toEqual(
      person,
    );
    c.companyId = "company-1";
    expect(() => editBirthName(next, id, spelling(p))).toThrow();
    c.companyId = w.playerCompanyId;
    expect(() =>
      editBirthName(structuredClone(next), id, spelling(p)),
    ).toThrow();
    expect(suggestion("김가나")?.roman).toBe("Kim Gana");
    expect(suggestion("กานดา")).toBeUndefined();
  });
}
for (const width of [320, 768, 1440])
  test("本名確認、取消、搜尋與重載 " + width, async ({ page }) => {
    test.setTimeout(90000);
    const w = (width === 768 ? legacy : generate)(setup, 22);
    const id = project(w).lists.練習生[0].id as Person["id"];
    await page.setViewportSize({ width, height: width === 320 ? 568 : 900 });
    await page.goto("./");
    await page.getByText("開始新遊戲").waitFor();
    await page.evaluate(
      (w) =>
        new Promise<void>((resolve, reject) => {
          const request = indexedDB.open("idol-empire", 1);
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
      w,
    );
    await page.goto("./" + href(id));
    await page.reload();
    // A large company can receive real scouting reports on opening Sunday.
    const reports = page.getByRole("dialog", { name: "新星探報告" });
    await page.addLocatorHandler(reports, async () => {
      await reports.getByRole("button", { name: "稍後處理" }).click();
    });
    const edit = page.getByRole("button", { name: "編輯本名" }),
      d = page.getByRole("dialog");
    await edit.click();
    await d.getByText("儲存", { exact: true }).click();
    await expect(d.getByRole("alert")).toBeVisible();
    await d.getByLabel("中文顯示姓名").fill("   ");
    await d.getByText("儲存", { exact: true }).click();
    await expect(d.getByRole("alert")).toBeVisible();
    await d.getByText("取消", { exact: true }).click();
    await edit.click();
    await d.getByLabel("中文顯示姓名").fill(draft.legal);
    await d.getByLabel("原文姓名").fill(draft.local);
    await d.getByLabel("羅馬拼音或英文姓名").fill(draft.roman);
    expect(
      await d.evaluate((e) => e.scrollWidth <= e.clientWidth),
    ).toBeTruthy();
    await d.getByText("儲存", { exact: true }).click();
    await expect(d).toContainText(draft.legal);
    await d.getByText("確認修改").click();
    await expect(edit).toHaveCount(0);
    await expect(page.locator(".content")).toContainText(draft.legal);
    await page.reload();
    await expect(page.locator(".content")).toContainText(draft.legal);
    await expect(page.locator(".content")).not.toContainText(draft.roman);
    await expect(edit).toHaveCount(0);
    await page.getByLabel("全站搜尋").click();
    const search = page.getByRole("searchbox", { name: /搜尋公司/ });
    await search.fill(w.people[id].legalName);
    await expect(
      page.locator('.results a[href="' + href(id) + '"]'),
    ).toHaveCount(0);
    await search.fill(draft.roman);
    await expect(page.locator(".results")).toContainText(draft.legal);
    if (width !== 768) {
      await page.evaluate((h) => (location.hash = h), href("company-4"));
      await expect(page.locator(".content")).toContainText("2019 年");
      await expect(page.locator(".content")).toContainText("已上市");
      await page.getByRole("button", { name: "公司沿革", exact: true }).click();
      await expect(page.locator(".content")).toContainText("正式上市");
    }
  });
