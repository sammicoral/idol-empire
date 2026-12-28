import { plusDays } from "../src/engine/calendar";
import { resolveSigning, signingDeadline } from "../src/engine/signingDeadline";
import {
  interview,
  performance as describePerformance,
} from "../src/engine/interview";
import { actions, gradeMidpoint } from "../src/engine/audition";
import { talentBand, talentSkills } from "../src/engine/talentSkills";
import { appearance, sampleSkills } from "../src/engine/initialSkills";
import { random } from "../src/engine/random";
import { recruitmentDay, sampleApplicants } from "../src/engine/recruitment";
import {
  recommend,
  combine,
  observed,
  distribute,
  skills,
  draw,
  publicAcceptance,
  insight,
  reportView,
  screen,
  command,
  estimate,
  grade,
  probabilities,
} from "../src/engine/audition";
import { createHash } from "node:crypto";
import { test, expect } from "@playwright/test";
import { generate } from "../src/engine/world";
import { begin, runner } from "../src/engine/time";
import { validate } from "../src/engine/summary";
import { migrate } from "../src/engine/migration";
import { quote, launch, sizes, type Options } from "../src/engine/recruitment";
import { project } from "../src/platform/view";
import { href } from "../src/platform/routes";
import { report } from "../src/engine/finance";

const game = () =>
  generate(
    {
      name: "晨星",
      ceo: "青",
      difficulty: "normal",
      mode: 1,
      color: "#128578",
    },
    42,
  );
const opts: Options = {
  size: "中型",
  region: "海外",
  gender: "女",
  focus: "Dance",
};
test("地區費率、大小場額度、跨季與跨年按開始日期", () => {
  const w = game();
  for (const [size, fee, limit] of [
    ["小型", 5e6, 3],
    ["中型", 2e7, 2],
    ["大型", 6e7, 1],
  ] as const) {
    const o = { ...opts, size };
    expect(quote(w, o).fee).toBe(fee * 1.5);
    expect(quote(w, { ...o, region: "國內" }).fee).toBe(fee);
    expect(quote(w, o).name).toBe(
      "2020 晨星 " + (size === "大型" ? "" : "Q1 ") + "海外" + size + "選秀",
    );
    let next = w;
    for (let i = 0; i < limit; i++) {
      const start = ["2020-01-05", "2020-04-05", "2020-07-05"][i];
      while (next.gameDate < start) {
        const week = begin(next, "week");
        expect(runner(week)(7)).toBe("done");
        next = week;
      }
      expect(next.gameDate).toBe(start);
      const paid = launch(next, o);
      expect(paid.companies[w.playerCompanyId].cashKRW).toBe(
        next.companies[w.playerCompanyId].cashKRW! - fee * 1.5,
      );
      expect(() => launch(paid, { ...o, size: "大型" })).toThrow("進行中");
      const d = begin(paid, "week");
      runner(d)(7);
      const key = paid.recruitment!.events.find(
        (e) =>
          !e.source &&
          e.companyId === w.playerCompanyId &&
          e.start === start &&
          e.size === size,
      )!.id;
      const count = d.recruitment!.events.find((e) => e.id === key)!
        .candidateIds!.length;
      expect(count).toBeGreaterThanOrEqual(sizes[size].min);
      expect(count).toBeLessThanOrEqual(sizes[size].max);
      validate(d);
      expect(quote(d, o).error).toContain("進行中");
      next = command(command(d, key, { type: "dismiss" }), key, {
        type: "plan",
        personal: [],
        accompany: false,
      });
      for (let n = 0; n < sizes[size].evaluation; n++) {
        const day = begin(next, "day");
        runner(day)(1);
        next = day;
      }
      next = command(next, key, { type: "dismiss" });
      for (const [id, a] of Object.entries(
        next.recruitment!.events.find((e) => e.id === key)!.process!.entries,
      ))
        if (a.pass) next = command(next, key, { type: "waive", id });
      validate(next);
      expect(quote(next, o).error).toContain(i + 1 === limit ? "今年" : "本季");
    }
    expect(quote({ ...next, gameDate: "2021-01-05" }, o).remaining).toBe(limit);
  }
  w.companies[w.playerCompanyId].cashKRW = 0;
  expect(() => launch(w, opts)).toThrow("資金不足");
  expect(w.clock?.agenda).toEqual([]);
});
test("舊檔、七日報告、單次扣款、候選保密及月更新", () => {
  const w = game();
  const original = w.recruitment!;
  delete w.recruitment;
  const old = migrate(w);
  expect(migrate(old)).toBe(old);
  expect(old.recruitment).toEqual(original);
  expect(old.people).toBe(w.people);
  expect(old.songs).toBe(w.songs);
  const started = launch(old, opts);
  validate(started);
  expect(old.companies[w.playerCompanyId].cashKRW).toBe(3e9);
  expect(started.recruitment!.pool).toHaveLength(576);
  expect(
    project(started)
      .calendar("2020-01-05", "2020-01-12")
      .filter((x) => x.category === "招募"),
  ).toHaveLength(8);
  const draft = begin(started, "week");
  runner(draft)(6);
  expect(draft.recruitment!.events[0].candidateIds).toBeUndefined();
  const resumed = begin(migrate(JSON.parse(JSON.stringify(draft))), "day");
  runner(resumed)(1);
  runner(draft)(1);
  validate(resumed);
  expect(resumed.recruitment).toEqual(draft.recruitment);
  const v = project(resumed);
  expect(
    v.messages.some(
      (x) =>
        x.page === "人才招募/" + resumed.recruitment!.events[0].id &&
        x.date === "2020-01-12",
    ),
  ).toBe(true);
  expect(
    v.tasks.some(
      (t) => t.page === "人才招募/" + resumed.recruitment!.events[0].id,
    ),
  ).toBe(true);
  const candidates = v.recruitment.events[0].candidates!;
  expect(resumed.recruitment!.pool.length + candidates.length).toBe(576);
  expect(new Set(candidates.map((t) => t.id)).size).toBe(candidates.length);
  for (const c of candidates) {
    expect(c.record!.grades).toEqual([]);
    expect(c.record!.insight).toBeUndefined();
    expect(Object.keys(c.record!.estimates)).toEqual(["1"]);
    expect(c.gender).toBe("女");
    expect(c.residence).not.toBe("韓國");
    expect(c.age).toBeGreaterThanOrEqual(12);
    expect(c.age).toBeLessThanOrEqual(18);
    expect(Object.keys(c).sort()).toEqual([
      "age",
      "appearance",
      "appearanceText",
      "background",
      "birth",
      "born",
      "gender",
      "id",
      "name",
      "nationality",
      "native",
      "physique",
      "portrait",
      "raised",
      "record",
      "residence",
    ]);
  }
  expect(
    report(resumed)
      .rows.filter((x) => x.item === "公開選秀")
      .map((x) => x.amount),
  ).toEqual([3e7]);
  const beforeMonth = JSON.stringify(resumed.recruitment);
  const key = v.recruitment.events[0].id;
  const waiting = command(resumed, key, { type: "dismiss" });
  expect(() => begin(waiting, "week")).toThrow();
  const planned = command(waiting, key, {
    type: "plan",
    personal: [],
    accompany: false,
  });
  const published = begin(planned, "week");
  runner(published)(7);
  let later = begin(command(published, key, { type: "dismiss" }), "week");
  runner(later)(7);
  const deadline = begin(later, "week");
  runner(deadline)(7);
  expect(signingDeadline(deadline)?.id).toBe(key);
  expect(deadline.gameDate).toBe("2020-01-23");
  expect(deadline.clock.signingTarget).toBe("2020-01-26");
  expect(() => begin(deadline, "week")).toThrow("請先完成原有進度");

  const continued = begin(resolveSigning(deadline, key, true));
  runner(continued)(7);
  expect(continued.gameDate).toBe("2020-01-26");
  expect(continued.clock.signingTarget).toBeUndefined();
  later = begin(continued, "week");
  runner(later)(7);
  expect(later.gameDate).toBe("2020-02-02");
  validate(later);
  expect(JSON.stringify(resumed.recruitment) === beforeMonth).toBe(true);
  expect(later.recruitment!.serial).toBe(original.serial + 24);
  expect(later.recruitment!.events[0].candidateIds).toEqual(
    resumed.recruitment!.events[0].candidateIds,
  );
  expect(project(later).recruitment.events[0].popup).toBeUndefined();
  expect(started.recruitment!.events[0].candidateIds).toBeUndefined();
  const trainees = Object.values(w.contracts).filter(
    (c) => c.kind === "trainee",
  );
  expect(trainees).toHaveLength(300);
  expect(v.lists.練習生).toHaveLength(12);
  for (const x of trainees.filter((c) => c.companyId !== w.playerCompanyId)) {
    expect(v.byId.has(x.personId)).toBe(false);
    expect(v.search.some((y) => y.id === x.personId)).toBe(false);
  }
});
test("難度只調整適用日常費率，選秀與人才一致", () => {
  const w = game();
  const results = (["easy", "normal", "hard"] as const).map((difficulty) => {
    const initial = generate(
      { ...w.settings, name: "晨星", ceo: "青", color: "#128578", difficulty },
      42,
    );
    const draft = begin(launch(initial, opts), "week");
    runner(draft)(7);
    return draft;
  });
  for (const x of results)
    expect(x.recruitment).toEqual(results[0].recruitment);
  expect(
    results.map(
      (x) => report(x).rows.find((row) => row.item === "練習生培育")?.amount,
    ),
  ).toEqual([0.85, 1, 1.15].map((f) => 12 * 50000 * 7 * f));
  const monthly = results.map((x) => report(x).monthly);
  expect(monthly[0]).toBeLessThan(monthly[1]);
  expect(monthly[1]).toBeLessThan(monthly[2]);
});
test("手機招募入口、實際保存、報告與詳情", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("./");
  const legacy = game();
  delete legacy.recruitment;
  const file = {
    format: "idol-empire/save",
    version: 1,
    gameVersion: "0.1.5.2",
    schemaVersion: 1,
    name: "上一版",
    world: legacy,
    exportedAt: new Date().toISOString(),
    checksum: createHash("sha256").update(JSON.stringify(legacy)).digest("hex"),
  };
  await page.locator("input[type=file]").setInputFiles({
    name: "world.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(file)),
  });
  await page.getByRole("button", { name: "讀取存檔" }).click();
  await page.locator(".datebar").waitFor();
  await page.evaluate((h) => (location.hash = h), href("練習生"));
  await page.locator(".recruitEntry").click();
  await expect(page.locator(".pageTitle h2")).toHaveText("招募中心");
  await page.getByLabel("返回上一頁").click();
  await expect(page.locator(".pageTitle h2")).toHaveText("練習生");
  await page.locator(".recruitEntry").click();
  await page.getByRole("button", { name: "公開選秀" }).click();
  await page.getByLabel("原居住地區").selectOption({ label: "海外" });
  await page.getByLabel("活動規模").selectOption({ label: "中型" });
  await expect(page.locator(".recruit")).toContainText(
    "2020 晨星 Q1 海外中型選秀",
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
  await page.getByRole("button", { name: /舉辦選秀/ }).click();
  await page.getByText("取消", { exact: true }).click();
  await expect(page.locator(".recruit")).toContainText("年度剩餘 2 / 2");
  await page.getByRole("button", { name: /舉辦選秀/ }).click();
  await page.getByText("確認扣款").click();
  await expect(page.locator(".recruit")).toContainText("已扣款");
  await page.reload();
  await expect(page.locator(".recruit")).toContainText("進行中");
  await page.locator(".lockedAudition").click();
  await expect(page.locator(".auditionToast")).toBeVisible();
  await page.getByRole("button", { name: "推進至下週日" }).click();
  await expect(page.getByRole("dialog")).toContainText("查看候選人報告");
  await expect(page.getByRole("dialog")).not.toContainText("原定推進日期");
  {
    const selector = ".stopActions button";
    const dims = await page
      .locator(selector)
      .evaluateAll((ns) => ns.map((n) => [n.clientWidth, n.clientHeight]));
    expect(dims).toHaveLength(2);
    expect(dims[0]).toEqual(dims[1]);
  }
  await page.getByRole("dialog").getByText("稍後處理").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.locator(".lockReason")).toContainText("初選報告尚未處理");
  await expect(page.locator(".lockedTime")).toHaveCount(2);
  await expect(page.getByText("待處理選秀")).toBeVisible();
  await page.locator(".hubAction").click();
  await expect(page.locator(".pageTitle h2")).toHaveText("候選人報告");
  await page.locator(".pageTitle button").click();
  await expect(page.locator(".hubTask").first()).toBeVisible();
  await page.evaluate((h) => (location.hash = h), href("待辦事項"));
  const task = page.getByRole("link", { name: /查看候選人報告/ });
  await expect(task).toBeVisible();
  await expect(page.getByText("確認完成")).toHaveCount(0);
  await task.click();
  const sortControls = page.locator(".auditionSort > *");
  await expect(sortControls).toHaveCount(2);
  const positions = await sortControls.evaluateAll((ns) =>
    ns.map((n) => [
      n.getBoundingClientRect().top,
      n.getBoundingClientRect().bottom,
    ]),
  );
  expect(positions[0]).toEqual(positions[1]);
  expect(
    await sortControls.evaluateAll((nodes) =>
      nodes.every(
        (n) => n.clientHeight >= 42 && n.scrollWidth <= n.clientWidth,
      ),
    ),
  ).toBe(true);
  const detail = page.locator(".applicant").first();
  await expect(detail.locator(".screenPhoto")).toHaveCSS("width", "68px");
  await detail.locator("summary").first().click();
  await expect(detail).toContainText("外貌");
  await expect(detail.getByText(/出生日期/)).toBeVisible();
  await expect(detail).not.toContainText(/天賦|潛力|家庭/);
  await expect(detail.locator(".applicantFacts dd").first()).toHaveText(
    /^\d{4}\.\d{2}\.\d{2}$/,
  );
  const other = page.locator(".applicant").nth(1);
  await detail.getByRole("checkbox").check();
  await other.locator("summary").click();
  await expect(detail.locator("details")).toHaveJSProperty("open", false);
  await expect(detail.getByRole("checkbox")).toBeChecked();
  await other.locator("summary").click();
  await expect(other.locator("details")).toHaveJSProperty("open", false);
  await detail.getByRole("checkbox").uncheck();
  await detail.locator("summary").click();
  const first = await detail.innerText();
  await page.setViewportSize({ width: 390, height: 780 });
  await page.evaluate(() => localStorage.setItem("idol-empire.theme", "dark"));
  await page.reload();

  await detail.locator("summary").first().click();
  expect(await detail.innerText()).toBe(first);
  await expect(page.locator(".managed")).toHaveAttribute("data-theme", "dark");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
  const buttonsPlan = page.locator(".planActions button");
  await expect(buttonsPlan).toHaveCount(3);
  expect(
    await buttonsPlan.evaluateAll((ns) =>
      ns.every(
        (n) =>
          n.getBoundingClientRect().top === ns[0].getBoundingClientRect().top &&
          n.scrollWidth <= n.clientWidth,
      ),
    ),
  ).toBeTruthy();
  await page.getByText("全部親自試鏡").click();
  await page.locator(".lockReason").getByText("前往試鏡").click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.locator("h2")).toBeFocused();
  await expect(dialog.locator(".trialPhoto")).toHaveCSS("width", "80px");
  await expect(dialog.locator("progress")).toHaveCount(0);
  await expect(dialog.getByText("徵詢意見")).toHaveCount(0);
  await expect(dialog.getByText("要求表演")).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(dialog.getByText("個人資料", { exact: true })).toBeFocused();
  await expect(dialog.getByText("個人資料", { exact: true })).toHaveCSS(
    "outline-style",
    "solid",
  );
  const open = async (name: string) => {
    await page.getByRole("button", { name, exact: true }).click();
    return page.getByRole("dialog", { name, exact: true });
  };
  const questions = await open("提問");
  await expect(questions.getByText("選擇本公司的原因")).toBeVisible();
  await questions.getByText("取消").click();
  const observation = await open("觀察");
  await expect(
    observation.getByText("個人魅力", { exact: true }),
  ).toBeEnabled();
  await observation.getByLabel("關閉").click();
  const show = await open("要求表演");
  await show.getByText("歌唱表演", { exact: true }).click();
  await expect(dialog.locator(".latest")).toContainText("歌唱表演");
  await expect(dialog.locator(".latest .perfRow").first()).toContainText(
    /歌唱.*分/,
  );
  await open("提問");
  await questions.getByText("自身優勢", { exact: true }).click();
  const latest = dialog.locator(".latest");
  await expect(latest).toContainText("最拿手");
  const answer = await latest.innerText();
  await page.reload();
  await expect(latest).toHaveText(answer, { useInnerText: true });
  await open("提問");
  await expect(questions.getByText("自身優勢 ✓")).toBeDisabled();
  await expect(questions.getByText("興趣")).toHaveCount(0);
  await questions.getByText("團隊合作觀念").click();
  await expect(latest).toContainText("你怎麼看待團隊合作");
  await expect(latest).not.toContainText("最拿手");
  await dialog.getByText(/查看完整紀錄/).click();
  await expect(dialog.locator("details[open]")).toContainText("最拿手");
  await expect(dialog.locator("details[open] .exchange").first()).toContainText(
    "你怎麼看待團隊合作",
  );
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 568 });
    expect(
      await dialog
        .locator(".skillLine")
        .evaluateAll(
          (lines) =>
            lines.length === 6 &&
            lines.every((l) => l.scrollWidth <= l.clientWidth),
        ),
    ).toBe(true);
    const body = dialog.locator(".trialBody");
    const buttons = dialog.locator(".decision button");
    await body.evaluate((el) => (el.scrollTop = 0));
    const before = await buttons.first().boundingBox();
    expect(
      await body.evaluate((el) => {
        el.scrollTop = el.scrollHeight;
        return el.scrollTop;
      }),
    ).toBeGreaterThan(0);
    expect(await buttons.first().boundingBox()).toEqual(before);
    for (const button of await buttons.all()) {
      await expect(button).toBeInViewport({ ratio: 1 });
      expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }
    expect(
      await body.evaluate((el) => el.scrollWidth <= el.clientWidth),
    ).toBeTruthy();
  }
  await page.keyboard.press("Escape");
  await expect(dialog).toBeVisible();
  await page.evaluate((h) => (location.hash = h), href("財務總覽"));
  await expect(page).toHaveURL(/audition/);
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText("試鏡第 1 / 5 日");
  const n = Number(
    (await dialog.innerText()).match(/今日第 1 \/ (\d+) 位/)![1],
  );
  const pass = page.getByRole("button", { name: "通過試鏡", exact: true });
  await pass.click();
  const confirm = page.getByRole("dialog", { name: "確定通過試鏡？" });
  await confirm.getByText("繼續試鏡").click();
  await expect(latest).toContainText("你怎麼看待團隊合作");
  await pass.click();
  await confirm.getByText("確定通過", { exact: true }).click();
  for (let i = 2; i <= n; i++) {
    await expect(page.getByRole("dialog", { name: "正式試鏡" })).toContainText(
      "今日第 " + i + " / " + n + " 位",
    );
    expect(
      await dialog.locator(".trialBody").evaluate((el) => el.scrollTop),
    ).toBe(0);
    await dialog.getByText("未通過試鏡", { exact: true }).click();
    await page
      .getByRole("dialog", { name: "確定未通過試鏡？" })
      .getByText("確定不通過")
      .click();
  }
  await expect(dialog).toHaveCount(0);
  const more = page.getByRole("button", { name: /顯示更多/ });
  if (await more.isVisible()) await more.click();
  await expect(
    page.locator(".applicant.decided small").filter({ hasText: /^通過試鏡/ }),
  ).toHaveCount(1);
  await expect(
    page.locator(".applicant.decided small").filter({ hasText: /^未通過試鏡/ }),
  ).toHaveCount(n - 1);
  await expect(page.getByText(/發出簽約邀約/)).toHaveCount(0);
  await expect(page.locator(".decided details")).toHaveCount(n);
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 650 });
    const fits = await page.locator(".applicant.decided").evaluateAll((cards) =>
      cards.every((c) => {
        const info = c.querySelector(".candidateBio")!.getBoundingClientRect();
        const badge = c.querySelector("small")!.getBoundingClientRect();
        return (
          info.right <= badge.left &&
          badge.top >= info.top &&
          badge.bottom <= info.bottom &&
          c.scrollWidth <= c.clientWidth
        );
      }),
    );
    expect(fits).toBe(true);
  }
  await page.getByRole("button", { name: "推進至下週日" }).click();
  await expect(dialog).toHaveAccessibleName("時間推進已中斷");
  await expect(dialog).toContainText("2020.01.19");
  await expect(dialog).toContainText("2020.01.13");
  await dialog.getByText("稍後處理").click();
  for (const name of ["推進一日", "推進至下週日"]) {
    await expect(page.getByRole("button", { name })).toBeDisabled();
    await expect(dialog).toHaveCount(0);
  }
  await expect(page.locator(".datebar time")).toContainText("2020.01.13");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(await page.locator(".scheduleControls").evaluate(el => !!(el.compareDocumentPosition(document.querySelector(".auditionSort")!) & Node.DOCUMENT_POSITION_FOLLOWING))).toBe(true);
  await page.getByText("剩餘試鏡轉交部門").click();
  await expect(page.getByText("剩餘試鏡轉交部門")).toHaveCount(0);
  const adjust = page.getByText("調整試鏡安排", { exact: true });
  await adjust.click();
  await expect(dialog.locator("h4").first()).toContainText("今日");
  await dialog.getByRole("checkbox").first().check();
  await dialog.getByText("取消").click();
  await expect(page.locator(".lockedTime")).toHaveCount(0);
  await adjust.click();
  await expect(dialog.getByText("改為親自試鏡（0）")).toBeDisabled();
  await dialog.getByRole("checkbox").first().check();
  await dialog.getByText("改為親自試鏡（1）").click();
  await expect(page.locator(".lockedTime")).toHaveCount(2);
  await page.getByText("剩餘試鏡轉交部門").click();
  await page.getByRole("button", { name: "推進至下週日" }).click();
  await expect(dialog).toHaveAccessibleName("時間推進已中斷");
  await expect(dialog).toContainText("試鏡結果");
  expect(await dialog.locator("details[open]").count()).toBe(0);
  await expect(dialog.locator("h2")).toBeInViewport({ ratio: 1 });
  expect(await dialog.evaluate((el) => el.scrollTop)).toBe(0);
  const failedList = dialog
    .locator("details")
    .filter({
      has: page.locator("summary").filter({ hasText: /^未通過試鏡（/ }),
    })
    .first();
  await failedList.locator(":scope > summary").click();
  await failedList.locator(".applicant summary").first().click();
  await expect(failedList).toHaveJSProperty("open", true);
  await expect(failedList.locator(".applicant details[open]")).toHaveCount(1);
  await dialog.getByLabel("關閉").click();
  await expect(page.locator(".lockedTime")).toHaveCount(2);
  await page.locator(".lockReason").getByText("前往選秀報告").click();
  await expect(page.locator(".lockedTime")).toHaveCount(0);
  await expect(dialog).toHaveCount(0);
  await expect(page.locator(".recruit")).not.toContainText("預估綜合實力");
  await expect(page.locator(".datebar")).not.toContainText(/停止|繼續推進/);
  await expect(page.locator(".datebar time")).toContainText("2020.01.17");
  await page.setViewportSize({ width: 320, height: 640 });
  await detail.locator("summary").click();
  await expect(detail.locator(".applicantFacts")).toContainText(
    "出生地／成長地",
  );
  await expect(detail.locator(".assessment")).toBeVisible();
  await expect(detail.locator("details details,.exchange")).toHaveCount(0);
  await expect(detail.locator(".cardPhoto")).toHaveCSS("width", "80px");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
  const check = detail.getByRole("checkbox", { name: /簽約/ });
  const waive = detail.getByRole("button", { name: "放棄錄取" });
  expect((await waive.boundingBox())!.x).toBeGreaterThan(
    (await check.boundingBox())!.x,
  );
  await page.getByText("全選", { exact: true }).click();
  await expect(check).toBeChecked();
  await check.uncheck();
  await expect(check).not.toBeChecked();
  const all = page.getByRole("checkbox", { name: "全選" });
  await expect(all).toHaveJSProperty("indeterminate", true);
  await all.click();
  await expect(all).toBeChecked();
  await all.click();
  await expect(page.getByText("已選擇 0 人")).toBeVisible();
  const lastWaive = page.getByRole("button", { name: "放棄錄取" }).last();
  await lastWaive.click();
  await dialog.getByText("取消").click();
  await lastWaive.click();
  await dialog.getByRole("button", { name: "確認放棄" }).click();
  await expect(dialog).toHaveCount(0);
  const choices = page.locator(".applicant input[type=checkbox]");
  for (let i = 0; i < Math.max(1, (await choices.count()) - 1); i++)
    await choices.nth(i).check();
  await page.getByRole("button", { name: /發出簽約邀約/ }).click();
  await expect(page.locator(".recruit")).toContainText("待回覆");
  await page.getByText("全選", { exact: true }).click();
  await expect(detail.getByRole("checkbox")).toHaveCount(0);
  expect(await page.locator(".applicant input:checked").count()).toBe(
    await page.locator(".applicant input[type=checkbox]").count(),
  );
  await expect(page.locator(".recruit")).toContainText("50 萬韓元（已鎖定）");
  await page.reload();
  await expect(page.locator(".recruit")).toContainText("待回覆");
  await page.getByRole("button", { name: "推進至下週日" }).click();
  await expect(dialog).toHaveAccessibleName("練習生簽約結果");
  await expect(dialog.locator(".replyRow .avatar").first()).toHaveCSS(
    "width",
    "64px",
  );
  await dialog.locator(".replyRow").last().scrollIntoViewIfNeeded();
  await expect(dialog.getByText("查看詳細結果")).toBeInViewport();
  await expect(page.locator(".datebar time")).toContainText("2020.01.18");
  await dialog.getByText("關閉", { exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await page.reload();
  await expect(page.locator(".datebar time")).toContainText("2020.01.18");
  await expect(dialog).toHaveCount(0);
  await page.getByRole("button", { name: "推進至下週日" }).click();
  await expect(page.locator(".recruit")).not.toContainText("待回覆");
  await expect(page.locator(".datebar time")).toContainText("2020.01.19");
});

test("跨年選秀按開始日計次，月初更新不污染存檔，損毀報告不得匯入", () => {
  const base = game();
  base.gameDate = "2020-12-27";
  base.weekIndex = 51;
  delete base.recruitment;
  const w = migrate(base),
    options: Options = {
      size: "大型",
      region: "國內",
      gender: "男",
      focus: "創作",
    };
  const paid = launch(w, options);
  const old = JSON.stringify(paid.recruitment);
  const week = begin(paid, "week");
  expect(runner(week)(7)).toBe("done");
  expect(week.gameDate).toBe("2021-01-03");
  expect(quote(week, options).remaining).toBe(1);
  expect(JSON.stringify(paid.recruitment) === old).toBe(true);
  expect(week.recruitment!.events[0].name).toBe("2020 晨星 國內大型選秀");
  const list = project(week).recruitment.events[0].candidates!;
  expect(list.every((c) => c.gender === "男" && c.residence === "韓國")).toBe(
    true,
  );
  validate(week);
  const ids = week.recruitment!.events[0].candidateIds!;
  ids[1] = ids[0];
  expect(() => migrate(week)).toThrow("招募資料異常");
});

test("試鏡插值及潛力等級邊界", () => {
  expect(probabilities(50)).toEqual([62.5, 34, 3.5]);
  expect(estimate(0, undefined, 0.5)).toEqual([0, 35]);
  expect(estimate(100, 100, 0.2)).toEqual([90, 100]);
  expect(estimate(50, 20, 0.1)).toEqual([44, 72]);
  expect(grade(0, 0, 99, false)).toBe("普通");
  expect(grade(100, 0, 99, true)).toBe("良好");
  for (const [i, v] of [0, 40, 60, 70, 80, 90].entries()) {
    const names = ["極低", "低", "普通", "良好", "高", "極高"];
    expect(grade(v, 100, 99, true)).toBe(names[i]);
    for (const up of [true, false])
      expect(Math.abs(names.indexOf(grade(v, 0, 99, up)) - i)).toBe(2);
  }
});
test("試鏡鎖、進度恢復、簽約、翌日回覆與舊報告", () => {
  const base = game();
  base.recruitment!.supervisor = 100;
  const initial = begin(launch(base, opts), "week");
  runner(initial)(7);
  const key = initial.recruitment!.events[0].id,
    ids = initial.recruitment!.events[0].candidateIds!;
  const legacy = structuredClone(initial);
  delete legacy.recruitment!.events[0].process;
  const task = legacy.clock.agenda.find((a) => a.id.endsWith(":report"))!;
  task.actions = ["已完成"];
  expect(migrate(legacy).recruitment!.events[0].process!.popup).toBeTruthy();
  task.response = { date: legacy.gameDate, value: "已完成" };
  expect(migrate(legacy).recruitment!.events[0].legacy).toBe(true);
  let w = command(initial, key, { type: "dismiss" });
  const state = () => w.recruitment!.events[0].process!;
  const run = (c: Parameters<typeof command>[2]) => {
    w = command(w, key, c);
  };
  function days(n: number) {
    for (let i = 0; i < n; i++) {
      const d = begin(w, "day");
      runner(d)(1);
      w = d;
      validate(w);
    }
  }
  run({ type: "plan", personal: ids, accompany: true });
  for (const day of state().days!) {
    if (day.date !== w.gameDate) days(1);
    expect(w.gameDate).toBe(day.date);
    run({ type: "start", id: day.ids[0] });
    for (const id of day.ids) {
      expect(state().active).toBe(id);
      if (id === ids[0]) {
        expect(() => begin(w, "day")).toThrow();
        expect(() => run({ type: "delegate" })).toThrow();
        run({ type: "act", action: "潛力評估" });
        expect(state().entries[id].grades.length).toBeGreaterThanOrEqual(5);
        run({ type: "act", action: "歌唱表演" });
        run({ type: "act", action: "實力評估" });
        const assessed = state().entries[id];
        expect(assessed.estimates[0][0]).toBeLessThanOrEqual(
          assessed.lowest![0],
        );
        expect(assessed.estimates[0][1]).toBeGreaterThanOrEqual(
          w.recruitment!.candidates[id].skills[0],
        );
        const saved = state();
        w = migrate(JSON.parse(JSON.stringify(w)));
        expect(state()).toEqual(saved);
        expect(() => run({ type: "act", action: "潛力評估" })).toThrow();
      }
      run({ type: "decide", pass: true });
      expect(() => run({ type: "start", id })).toThrow();
    }
    expect(state().active).toBeUndefined();
  }
  days(1);
  expect(state().popup).toBe("試鏡結果");
  run({ type: "dismiss" });
  run({ type: "invite", ids: ids.slice(0, -2), allowance: 500000 });
  expect(() =>
    run({ type: "invite", ids: ids.slice(-2), allowance: 0 }),
  ).toThrow();
  const before = w;
  // Simulate a 0.2.1.2 result sheet with no curve marker. Pick a percentage
  // just below the original draw so applying the new curve changes the outcome.
  w = JSON.parse(JSON.stringify(before));
  const legacyEntries = Object.values(state().entries);
  for (const a of legacyEntries) delete a.publicCurve;
  const target = ids.slice(0, -2).find((id) => {
    const roll = draw(w, key + id + "回覆")(1, 10000);
    return roll > 10 && publicAcceptance(roll / 100 - 0.1) > roll / 100;
  })!;
  expect(target).toBeTruthy();
  const old = state().entries[target];
  const pct = draw(w, key + target + "回覆")(1, 10000) / 100 - 0.1;
  expect(publicAcceptance(pct)).toBeGreaterThan(pct + 0.1);
  old.interest = [pct, pct, pct];
  old.log.興趣 = "舊版回答";
  w = migrate(w);
  days(1);
  expect(state().entries[target].offer?.reply).toBe("拒絕");
  const historical = structuredClone(state().entries[target]);
  delete state().entries[target].offer!.message;
  delete state().entries[target].offer!.reason;
  delete historical.offer!.message;
  delete historical.offer!.reason;
  w = migrate(JSON.parse(JSON.stringify(w)));
  expect(state().entries[target]).toEqual(historical);
  expect(state().entries[target].log.興趣).toBe("舊版回答");
  w = before;
  days(1);
  for (const id of ids.slice(0, -2)) {
    const offer = state().entries[id].offer!;
    expect(offer.message).toBeTruthy();
    if (offer.reply === "拒絕") expect(offer.reason).toBeTruthy();
  }
  const snapshot = structuredClone(state());
  w = migrate(JSON.parse(JSON.stringify(w)));
  expect(state()).toEqual(snapshot);
  const accepted = ids.filter(
    (id) => state().entries[id].offer?.reply === "接受",
  );
  expect(accepted.length).toBeGreaterThan(0);
  const summary = project(w).messages.find((m) =>
    m.title.startsWith("練習生簽約結果"),
  )!;
  expect(summary.title).toContain(
    accepted.length +
      " 人接受、" +
      (ids.length - 2 - accepted.length) +
      " 人拒絕",
  );
  expect(summary.page).toBe("人才招募/" + key);
  for (const id of accepted) {
    expect(Object.hasOwn(before.people, id)).toBe(false);
    const person = Object.values(w.people).find((p) => p.id === id)!;
    expect(person.profile!.skills).toEqual(
      w.recruitment!.candidates[id].skills,
    );
    expect(person.trainingStartOn).toBe(w.gameDate);
    expect(project(w).byId.get(id)?.kind).toBe("練習生");
  }
  days(5);
  expect(w.clock?.signingTarget).toBe(w.gameDate);
  expect(state().closed).toBeUndefined();
  w = resolveSigning(w, key, false);
  run({ type: "invite", ids: [ids.at(-1)!], allowance: 500000 });
  days(1);
  expect(state().entries[ids.at(-2)!].waived).toBe(w.gameDate);
  expect(state().closed).toBe(w.gameDate);
  expect(quote(w, { ...opts, size: "小型" }).error).toBe("");
  const signed=Object.values(w.contracts).filter(c=>c.terms)
  expect(signed.filter(c=>c.companyId===w.playerCompanyId).map(c=>c.personId).sort()).toEqual(
    ids.filter(id=>state().entries[id].offer?.reply==="接受").sort()
  )
  for(const c of signed){
    const event=w.recruitment!.events.find(e=>e.id===c.terms!.source)!
    expect(event.companyId).toBe(c.companyId)
    if(c.companyId===w.playerCompanyId)expect(event.id).toBe(key)
    expect(event.process!.entries[c.personId].offer?.reply).toBe("接受")
  }
});
test("非常緊張的首次重大失誤沒有估值，重試一次且同檔可重現", () => {
  const w = launch(game(), { ...opts, focus: "不限" });
  const event = w.recruitment!.events[0];
  const id = "talent-1";
  const t = w.recruitment!.pool.find((t) => t.id === id)!;
  const r = { ...w.recruitment!, candidates: { [id]: t }, events: [event] };
  const base = { ...w, worldSeed: 397, recruitment: r };
  event.candidateIds = [id];
  event.process = screen(base, r, event);
  const plan = command(command(base, event.id, { type: "dismiss" }), event.id, {
    type: "plan",
    personal: [id],
    accompany: false,
  });
  const active = command(plan, event.id, { type: "start", id });
  const perform = (state: typeof w) =>
    command(state, event.id, { type: "act", action: "歌唱表演" });
  const mistake = perform(active);
  const record = (state: typeof w) =>
    state.recruitment!.events[0].process!.entries[id];
  expect(record(mistake).retry).toBe("歌唱表演");
  expect(record(mistake).estimates[0]).toBeUndefined();
  const retry = perform(mistake);
  expect(record(retry)).toEqual(record(perform(mistake)));
  const [lo, hi] = record(retry).estimates[0];
  expect(hi - lo).toBe(Math.max(15, t.skills[0] - record(retry).lowest![0]));
  expect(() => perform(retry)).toThrow();
});

test("人才洞察只計不同親自決定者，初篩永不揭露", () => {
  const w = begin(launch(game(), opts), "week");
  runner(w)(7);
  const r = w.recruitment!,
    e = r.events[0];
  const entries = e.process!.entries;
  const t = r.candidates[e.candidateIds![0]];
  const example = entries[t.id];
  for (let i = 0; i < 100; i++)
    entries["fixture-" + i] = { ...example, personal: true, pass: false };
  r.events.push({ ...e, id: "repeat" });
  expect(insight(w)).toBe(false);
  entries.extra = { ...example, personal: false, pass: true };
  expect(insight(w)).toBe(false);
  entries.extra.personal = true;
  expect(insight(w)).toBe(true);
  const planned = command(command(w, e.id, { type: "dismiss" }), e.id, {
    type: "plan",
    personal: [t.id],
    accompany: false,
  });
  const started = command(planned, e.id, { type: "start", id: t.id });
  const performed = command(started, e.id, { type: "act", action: "舞蹈表演" });
  const range =
    performed.recruitment!.events[0].process!.entries[t.id].estimates[1];
  expect(range[1] - range[0]).toBe(10);
  expect(reportView(e, t, true).record?.insight).toBeUndefined();
  example.personal = true;
  example.pass = false;
  expect(reportView(e, t, true).record?.insight).toContain("核心天賦");
  expect(reportView(e, t, false).record?.insight).toBeUndefined();
});

test("舊版篩選中選秀只收一次費用，混合委派保留親自決定，無人通過直接結案", () => {
  const old = launch(game(), opts);
  const task = old.clock!.agenda.find((a) => a.id.endsWith(":report"))!;
  task.actions = ["已完成"];
  const current = migrate(old);
  expect(migrate(current)).toBe(current);
  expect(task.actions).toEqual(["已完成"]);
  const w = begin(current, "week");
  runner(w)(7);
  const e = w.recruitment!.events[0];
  const ids = e.candidateIds!;
  const start = command(w, e.id, { type: "dismiss" });
  const mixed = command(start, e.id, {
    type: "plan",
    personal: [ids[0], ids.at(-1)!],
    accompany: false,
  });
  const active = command(mixed, e.id, { type: "start", id: ids[0] });
  expect(() =>
    command(active, e.id, { type: "act", action: "實力評估" }),
  ).toThrow();
  expect(() =>
    command(active, e.id, { type: "act", action: "緊張程度" }),
  ).toThrow();
  const decided = command(active, e.id, { type: "decide", pass: false });
  const delegated = command(decided, e.id, { type: "delegate" });
  expect(delegated.recruitment!.events[0].process!.entries[ids[0]].pass).toBe(
    false,
  );
  const personal = command(start, e.id, {
    type: "plan",
    personal: ids,
    accompany: false,
  });
  let final = personal;
  for (const day of personal.recruitment!.events[0].process!.days!) {
    if (final.gameDate !== day.date) {
      const step = begin(final, "week");
      runner(step)(7);
      expect(step.gameDate).toBe(day.date);
      expect(step.clock.target).toBeUndefined();
      final = migrate(step);
    }
    final = command(final, e.id, { type: "start", id: day.ids[0] });
    for (const id of day.ids) {
      expect(final.recruitment!.events[0].process!.active).toBe(id);
      final = command(final, e.id, { type: "decide", pass: false });
    }
  }
  const result = begin(final, "week");
  expect(runner(result)(7)).toBe("blocked");
  expect(result.recruitment!.events[0].process!.closed).toBe("2020-01-17");
  expect(report(result).rows.filter((x) => x.item === "公開選秀")).toHaveLength(
    1,
  );
  expect(project(result).tasks.find((x) => x.id === task.id)?.status).toBe(
    "已完成",
  );
  validate(result);
});

test("公開選秀意願分界連續，保留拒絕及接受機會", () => {
  expect([0, 40, 50, 60, 70, 100].map(publicAcceptance)).toEqual([
    5, 20, 45, 75, 90, 99,
  ]);
  for (let x = 1; x <= 100; x++)
    expect(publicAcceptance(x)).toBeGreaterThan(publicAcceptance(x - 1));
});

test("匯入 V0.2.1.2 待回覆邀約保留舊紀錄", async ({ page }) => {
  const initial = begin(launch(game(), opts), "week");
  runner(initial)(7);
  const event = initial.recruitment!.events[0];
  const id = event.candidateIds![0];
  let world = command(initial, event.id, { type: "dismiss" });
  const run = (c: Parameters<typeof command>[2]) =>
    (world = command(world, event.id, c));
  run({ type: "plan", personal: [id], accompany: false });
  run({ type: "start", id });
  run({ type: "act", action: "團隊合作觀念" });
  run({ type: "decide", pass: true });
  for (let i = 0; i < 5; i++) {
    const draft = begin(world, "day");
    runner(draft)(1);
    world = draft;
  }
  run({ type: "dismiss" });
  run({ type: "invite", ids: [id], allowance: 500000 });
  const entries = world.recruitment!.events[0].process!.entries;
  for (const entry of Object.values(entries)) {
    delete entry.publicCurve;
    if (entry.pass) entry.interest = [45, 50, 55];
  }
  entries[id].log.興趣 = "跟著影片學舞";
  const file = {
    format: "idol-empire/save",
    version: 1,
    gameVersion: "0.2.1.2",
    schemaVersion: 1,
    name: "舊邀約",
    world,
    exportedAt: new Date().toISOString(),
    checksum: createHash("sha256").update(JSON.stringify(world)).digest("hex"),
  };
  await page.goto("./");
  await page.locator("input[type=file]").setInputFiles({
    name: "legacy.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(file)),
  });
  await page.getByRole("button", { name: "讀取存檔" }).click();
  await page.locator(".datebar").waitFor();
  await page.evaluate((h) => (location.hash = h), href("人才招募/" + event.id));
  const card = page.locator(".applicant").filter({ hasText: "等待回覆" });
  await card.locator("summary").first().click();
  await expect(card).not.toContainText("跟著影片學舞");
  const log = await page.evaluate(
    (id) =>
      new Promise((resolve, reject) => {
        const request = indexedDB.open("idol-empire", 1);
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const db = request.result;
          const store = db.transaction("games").objectStore("games");
          const index = store.get("saves");
          index.onsuccess = () => {
            const saved = store.get(index.result[0].current.key);
            saved.onsuccess = () =>
              resolve(
                saved.result.recruitment.events[0].process.entries[id].log,
              );
            db.close();
          };
        };
      }),
    id,
  );
  expect(log).toEqual(entries[id].log);
  await expect(card).toContainText("猶豫");
});

test("自選項目固定，表現力與魅力按互動累積，舊檔不重抽", () => {
  expect(combine([42, 52], [40, 50])).toEqual([42, 50]);
  const start = begin(launch(game(), { ...opts, focus: "不限" }), "week");
  runner(start)(7);
  const e = start.recruitment!.events[0],
    id = e.candidateIds![0];
  const plan = command(command(start, e.id, { type: "dismiss" }), e.id, {
    type: "plan",
    personal: [id],
    accompany: false,
  });
  const original = command(plan, e.id, { type: "start", id });
  let w = original;
  const entry = () => w.recruitment!.events[0].process!.entries[id];
  const act = (action: string) => {
    w = command(w, e.id, { type: "act", action });
  };
  const prepared = entry().prepared!;
  expect([0, 1, 2]).toContain(prepared);
  const skill = skills[prepared];
  act("自由表演");
  expect(entry().log.自由表演).toContain(skill);
  const free = entry().estimates[prepared];
  expect(entry().estimates[3]).toBeDefined();
  expect(entry().estimates[4]).toBeDefined();
  const saved = structuredClone(entry());
  w = migrate(JSON.parse(JSON.stringify(w)));
  expect(entry()).toEqual(saved);
  expect(() => act("自由表演")).toThrow();
  w = structuredClone(original);
  delete entry().prepared;
  w = migrate(w);
  act(skill + "表演");
  const width = (i: number) =>
    entry().estimates[i][1] - entry().estimates[i][0];
  expect(() => act("興趣")).toThrow();
  const initial = width(3);
  expect(initial).toBe(15);
  act("個人魅力");
  const charm = width(4);
  act("團隊合作觀念");
  expect(width(4)).toBe(charm);
  expect(() => act("長期練習生生活")).toThrow();
  const first = entry().estimates[prepared];
  const prior = entry().log[skill + "表演"];
  act("自由表演");
  expect(entry().log.自由表演).toContain(skill);
  expect(entry().estimates[prepared]).toEqual(
    combine(
      first,
      free,
      entry().lowest![prepared],
      w.recruitment!.candidates[id].skills[prepared],
    ),
  );
  expect(entry().log[skill + "表演"]).toBe(prior);
  expect(entry().log.自由表演).toContain(
    "預估 " + entry().estimates[prepared].join("–"),
  );
  expect(width(3)).toBeLessThan(initial);
  const before = structuredClone(entry());
  w = command(w, e.id, { type: "decide", pass: true });
  const view = reportView(
    w.recruitment!.events[0],
    w.recruitment!.candidates[id],
    false,
  ).record!;
  expect(view.estimates).toEqual(before.estimates);
  expect(view.log).toEqual({});
  expect(entry().log).toEqual(before.log);
  expect(view).not.toHaveProperty("prepared");
});

test("三種試鏡日程平均分配，部門逐日判定、到期才公布", () => {
  const base = game();
  // Keep this schedule fixture free of rival signings before the last audition day.
  for (const scout of base.intake!.scouts) scout.paused = true;
  for (const [size, count, expected] of [
    ["小型", 8, [3, 3, 2]],
    ["中型", 16, [4, 3, 3, 3, 3]],
    ["大型", 39, [6, 6, 6, 6, 5, 5, 5]],
  ] as const) {
    expect(
      distribute(
        Array.from({ length: count }, (_, i) => String(i)),
        expected.length,
        base.gameDate,
        [],
      ).map((d) => d.ids.length),
    ).toEqual(expected);
    const w = begin(
      launch(base, { ...opts, size, region: "國內", gender: "不限" }),
      "week",
    );
    runner(w)(7);
    const id = w.recruitment!.events[0].id;
    let state = command(command(w, id, { type: "dismiss" }), id, {
      type: "plan",
      personal: [],
      accompany: false,
    });
    const process = () => state.recruitment!.events[0].process!;
    let done = 0;
    for (const day of process().days!) {
      expect(process().result).toBeUndefined();
      expect(
        Object.values(process().entries).filter((a) => a.decided),
      ).toHaveLength(done);
      expect(
        project(state).recruitment.events[0].candidates!.every(
          (t) => t.record?.pass === undefined,
        ),
      ).toBe(true);
      expect(
        project(state).recruitment.events[0].candidates!.filter(
          (t) => t.record?.awaitingResult,
        ),
      ).toHaveLength(done);
      const d = begin(state, "day");
      runner(d)(1);
      state = d;
      done += day.ids.length;
    }
    expect(process().popup).toBe("試鏡結果");
    for (const a of Object.values(process().entries)) {
      expect(a.grades).toHaveLength(Object.keys(a.estimates).length);
      expect(a.log.個性評估).toBeTruthy();
      expect(
        Object.keys(a.log).some(
          (k) => k.includes("代辦") || k === "主管綜合評語",
        ),
      ).toBe(true);
    }
    validate(state);
  }
});

test("有效表演含真值與最低分，洞察縮窄，邊界平移", () => {
  for (const width of [10, 15, 30, 35])
    for (const value of [0, 4, 45, 98, 100])
      for (const loss of [0, 3, 20]) {
        const score = Math.max(0, value - loss);
        for (const u of [0, 0.5, 1]) {
          const [l, h] = observed(value, score, width, u);
          expect(l >= 0 && l <= score && h >= value && h <= 100).toBe(true);
          expect(h - l).toBe(Math.max(width, value - score));
        }
      }
  expect(combine([35, 50], [40, 55], 42, 45)).toEqual([40, 50]);
  expect(combine([40, 50], [44, 54], 42, 45)).toEqual([42, 50]);
  expect(combine([30, 45], [45, 60], 45, 45)).toEqual([42, 48]);
});

test("部門僅依觀察資料判斷五種例外，專項限指定方向", () => {
  const base = ["低", "低", "低", "低", "低"];
  const weak: Record<number, [number, number]> = {
    0: [0, 10],
    1: [0, 10],
    2: [0, 10],
    3: [0, 10],
    4: [0, 10],
  };
  expect(recommend("不限", weak, base, 30, 50).pass).toBe(false);
  expect(recommend("不限", { ...weak, 3: [80, 90] }, base, 30, 50).pass).toBe(
    true,
  );
  expect(
    recommend("不限", { ...weak, 5: [75, 85] }, [...base, "低"], 30, 50).pass,
  ).toBe(true);
  expect(recommend("不限", { ...weak, 4: [65, 75] }, base, 90, 50).pass).toBe(
    true,
  );
  expect(
    recommend(
      "不限",
      { ...weak, 1: [60, 60] },
      ["極高", "高", "高", "低", "低"],
      30,
      50,
    ).pass,
  ).toBe(true);
  expect(
    recommend("均衡", weak, ["極高", "極高", "低", "低", "低"], 30, 50).pass,
  ).toBe(false);
  for (const focus of ["Dance", "不限", "均衡"] as const)
    expect(recommend(focus, { ...weak, 1: [75, 85] }, base, 30, 50).pass).toBe(
      focus === "Dance",
    );
});

test("舊版已交辦的決定與原公布日不因更新而重算", () => {
  const w = begin(launch(game(), opts), "week");
  runner(w)(7);
  const e = w.recruitment!.events[0],
    key = e.id;
  const planned = command(command(w, key, { type: "dismiss" }), key, {
    type: "plan",
    personal: [],
    accompany: false,
  });
  const p = planned.recruitment!.events[0].process!;
  delete p.days;
  planned.clock!.agenda = planned.clock!.agenda.filter(
    (a) => !a.id.startsWith(key + ":trial:"),
  );
  for (const a of Object.values(p.entries)) {
    a.pass = false;
    a.personal = false;
    a.decided = planned.gameDate;
    a.log.部門試鏡 = "依個別實力區間評選";
  }
  const old = migrate(JSON.parse(JSON.stringify(planned)));
  const week = begin(old, "week");
  runner(week)(7);
  const released = week.recruitment!.events[0].process!;
  expect(released.entries).toEqual(p.entries);
  expect(released.result).toBe(p.end);
  validate(week);
});

test("部門潛力換算使用六級區間中間值", () => {
  expect(
    ["極低", "低", "普通", "良好", "高", "極高"].map(gradeMidpoint),
  ).toEqual([19.5, 49.5, 64.5, 74.5, 84.5, 95]);
});

test("新人才採五類抽樣，保留外貌和後續亂數，魅力獨立生成", () => {
  for (const years of [12, 15, 18]) {
    const counts = [0, 0, 0, 0, 0];
    for (let i = 1; i <= 1000; i++) counts[talentBand(years, i)]++;
    const d = years - 15;
    expect(counts).toEqual([400 - 10 * d, 370 + 5 * d, 180 + 5 * d, 40, 10]);
  }
  const old = random(42),
    next = random(42);
  for (let i = 0; i < 24; i++) {
    const prior = sampleSkills(
      old.int,
      "",
      appearance(old.int, false),
      0,
      null,
    );
    const now = talentSkills(next.int, 12 + (i % 7));
    expect(now[4]).toBe(prior[4]);
    expect(now[5]).toBeGreaterThanOrEqual(0);
    expect(now[5]).toBeLessThanOrEqual(99);
    expect(
      now.slice(0, 4).every((x) => Number.isInteger(x) && x >= 0 && x <= 99),
    ).toBe(true);
    expect(next.state()).toBe(old.state());
  }
});

test("舊人才不重抽，跨月只為新增人才生成新能力", () => {
  const w = game(),
    r = w.recruitment!;
  const survivor = r.pool.at(-1)!;
  survivor.skills.splice(0, 4, 31, 20, 16, 43);
  const restored = migrate(JSON.parse(JSON.stringify(w)));
  const advance = () => {
    const draft = structuredClone(restored);
    draft.gameDate = "2020-02-01";
    recruitmentDay(draft);
    return draft.recruitment!;
  };
  const next = advance();
  expect(next.pool.find((t) => t.id === survivor.id)).toEqual(survivor);
  expect(next.serial).toBe(r.serial + 24);
  const added = next.pool.slice(-24);
  expect(added).toEqual(advance().pool.slice(-24));
  expect(added.some((t) => Math.max(...t.skills.slice(0, 4)) >= 60)).toBe(true);
  expect(added.every((t) => !("band" in t))).toBe(true);
});

test("舊版進行中試鏡保留紀錄，無創作或未徵詢主管不阻擋直接決定", async ({
  page,
}) => {
  const base = game();
  base.recruitment!.supervisor = 80;
  const w = begin(
    launch(base, { ...opts, focus: "不限", region: "國內", gender: "不限" }),
    "week",
  );
  runner(w)(7);
  const e = w.recruitment!.events[0],
    ids = e.candidateIds!,
    pool = w.recruitment!.candidates;
  const no = ids.find((id) => pool[id].creation === null)!,
    yes = ids.find((id) => pool[id].creation !== null)!;
  e.candidateIds = [no, yes, ...ids.filter((id) => id !== no && id !== yes)];
  const plan = command(command(w, e.id, { type: "dismiss" }), e.id, {
    type: "plan",
    personal: [no, yes],
    accompany: true,
  });
  let world = command(plan, e.id, { type: "start", id: no });
  for (const action of [...actions.表演, ...actions.觀察]) {
    const rec = reportView(
      world.recruitment!.events[0],
      pool[no],
      false,
    ).record!;
    if (rec.available.includes(action))
      world = command(world, e.id, { type: "act", action });
  }
  await page.setViewportSize({ width: 390, height: 720 });
  await page.goto("./");
  const file = {
    format: "idol-empire/save",
    version: 1,
    gameVersion: "0.2.1.2.9",
    schemaVersion: 1,
    name: "試鏡中",
    world,
    exportedAt: new Date().toISOString(),
    checksum: createHash("sha256").update(JSON.stringify(world)).digest("hex"),
  };
  await page.locator("input[type=file]").setInputFiles({
    name: "world.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(file)),
  });
  await page.getByRole("button", { name: "讀取存檔" }).click();
  const trial = page.getByRole("dialog", { name: "正式試鏡" });
  const perform = page.getByRole("dialog", { name: "要求表演" });
  await expect(trial.locator(".assessment")).toContainText(/創作\s*無/);
  await trial.getByText("要求表演").click();
  await expect(perform.getByText("展示創作作品")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await trial.getByText("通過試鏡", { exact: true }).click();
  await expect(trial).toContainText("今日第 2 / 2 位");
  await expect(trial.locator(".assessment")).toContainText(/創作\s*未知/);
  await trial.getByText("要求表演").click();
  await perform.getByText("展示創作作品").click();
  await expect(trial.locator(".latest")).toContainText("創作");
  await trial.getByText("徵詢意見").click();
  await page
    .getByRole("dialog", { name: "徵詢意見" })
    .getByText("潛力評估")
    .click();
  await expect(trial.locator(".latest")).toContainText("潛力");
  await expect(trial.locator(".assessment")).toContainText("潛力預估 · ");
});

test("報名抽樣固定且不讀實力，名單不足時不補人", () => {
  const base = game();
  const domestic = base.recruitment!.pool.filter((t) => t.residence === "韓國");
  for (const [size, min, max] of [
    ["小型", 25, 50],
    ["中型", 60, 120],
    ["大型", 150, 250],
  ] as const) {
    const started = launch(base, {
      ...opts,
      region: "國內",
      gender: "不限",
      size,
    });
    const e = started.recruitment!.events[0];
    const ids = sampleApplicants(started, e, domestic);
    expect(ids.size).toBeGreaterThanOrEqual(Math.min(min, domestic.length));
    expect(ids.size).toBeLessThanOrEqual(max);
    expect(
      sampleApplicants(
        started,
        e,
        domestic.map((t) => ({ ...t, skills: t.skills.map(() => 0) })),
      ),
    ).toEqual(ids);
  }
  // Isolate the first application batch from the January scarcity fixture.
  expect(base.intake!.reports).toHaveLength(0);
  let february = structuredClone(base);
  for (let i = 0; i < 4; i++) february = advanceDeadline(february, "week");
  expect(february.gameDate).toBe("2020-02-02");
  validate(february);
  const application = february.intake!.reports.find(
    (l) =>
      l.source === "自主報名" &&
      l.date === february.gameDate &&
      february.recruitment!.pool.some((t) => t.id === l.talent),
  );
  expect(application).toBeDefined();
  const referenced = application!.talent;
  const broken = structuredClone(february);
  broken.recruitment!.pool = broken.recruitment!.pool.filter(
    (t) => t.id !== referenced,
  );
  expect(() => migrate(broken)).toThrow("招募資料異常");

  // Only two domestic candidates remain eligible at the January screening.
  for (const t of domestic.slice(2)) t.until = plusDays(base.gameDate, 7);
  const w = begin(
    launch(base, { ...opts, region: "國內", gender: "不限" }),
    "week",
  );
  runner(w)(7);
  const ids = w.recruitment!.events[0].candidateIds!;
  expect(new Set(ids)).toEqual(new Set(domestic.slice(0, 2).map((t) => t.id)));
  expect(
    migrate(JSON.parse(JSON.stringify(w))).recruitment!.events[0].candidateIds,
  ).toEqual(ids);
});

test("優勢回答可重現，六項評語各有八段及兩種表達", () => {
  const talent = game().recruitment!.pool[0];
  const reply = (v: number) =>
    interview(
      talent,
      { style: "沉穩", n: 1, best: 0, team: true },
      16,
      "晨星",
      0,
      v,
    )[2];
  const lines = Array.from({ length: 6 }, (_, i) => reply(i));
  expect(lines).toEqual(lines.map((_, i) => reply(i)));
  expect(new Set(lines).size).toBeGreaterThanOrEqual(3);
  for (const i of [0, 1, 2, 3, 4, 5]) {
    const text = [7, 10, 25, 40, 55, 70, 85, 95].flatMap((score) =>
      [0, 1].map((v) => describePerformance(i, score, 0, 0, v)),
    );
    expect(new Set(text).size).toBe(16);
  }
  expect(describePerformance(2, 7, 0, 0, 0)).toContain("全程脫拍");
  expect(combine([39, 54], [38, 53], 39, 49)).toEqual([39, 53]);
});

test("部門 70、65 分及潛力與現有能力雙門檻", () => {
  const ranges = (...xs: number[]) => xs.map((x): [number, number] => [x, x]);
  const labels = (g: string) => Array(5).fill(g);
  const general = (looks: number) =>
    recommend("不限", ranges(70, 70, 70, 70, 70), labels("良好"), looks, 70);
  expect(general(62.5).pass).toBe(true);
  expect(general(62.5).comment).not.toMatch(/一般錄取|酌情錄取|特殊錄取/);
  expect(general(62).pass).toBe(false);
  const discretionary = (attitude: number) =>
    recommend("不限", ranges(75, 75, 75, 75, 50), labels("低"), 70, attitude);
  expect(discretionary(67.5).pass).toBe(true);
  expect(discretionary(67.5).comment).not.toMatch(/一般錄取|酌情錄取|特殊錄取/);
  expect(discretionary(67).pass).toBe(false);
  const future = (best: number, g: string) =>
    recommend("不限", ranges(best, 59, 59, 59, 70), labels(g), 60, 70);
  expect(future(60, "高").pass).toBe(true);
  expect(future(59, "高").pass).toBe(false);
  expect(future(60, "良好").pass).toBe(false);
  for (const min of [54, 55])
    expect(
      recommend("均衡", ranges(min, 55, 55, 55, 70), labels("良好"), 89, 80)
        .pass,
    ).toBe(min === 55);
  const special = (x: number) =>
    recommend(
      "均衡",
      ranges(x, x, x, x, 10),
      ["極高", "極高", "低", "低", "低"],
      10,
      20,
    );
  expect(special(50).pass).toBe(true);
  expect(special(50).comment).not.toMatch(/一般錄取|酌情錄取|特殊錄取/);
  expect(special(49).pass).toBe(false);
});

test("試鏡呈現只用當次紀錄，分隔評語與縮窄後的估值", async () => {
  const { interactionLines } = await import("../src/platform/Audition");
  for (const text of ["預估縮窄至", "預估範圍縮窄至", "預估範圍縮小至"]) {
    expect(interactionLines("站姿放鬆。 · 魅力" + text + "47–53")).toEqual([
      "站姿放鬆。",
      "魅力預估範圍縮小至47–53",
    ]);
  }
  expect(
    interactionLines(
      "「我來試試。」 Rap 41 分 · 預估 39–48 · 節奏穩定。 · Rap預估範圍已縮窄：38–50 → 39–48 · 表現力預估 57–66 · 表現力預估範圍已縮窄：56–67 → 57–66",
    ),
  ).toEqual([
    "「我來試試。」",
    "Rap 41 分",
    "Rap預估範圍縮小至39–48",
    "節奏穩定。",
    "表現力預估範圍縮小至57–66",
  ]);
});

test("全權委派轉親自，維持日表、鎖定及公布前保密", () => {
  const draft = begin(launch(game(), opts), "week");
  runner(draft)(7);
  const id = draft.recruitment!.events[0].id;
  let w = command(command(draft, id, { type: "dismiss" }), id, {
    type: "plan",
    personal: [],
    accompany: false,
  });
  const event = () => w.recruitment!.events[0];
  const days = event().process!.days!;
  const today = days[0].ids[0],
    later = days[2].ids[0];
  w = migrate(
    JSON.parse(
      JSON.stringify(command(w, id, { type: "take", ids: [later, today] })),
    ),
  );
  validate(w);
  expect(
    event().process!.days!.map(({ ids, date }) => ({ ids, date })),
  ).toEqual(days.map(({ ids, date }) => ({ ids, date })));
  expect(() => begin(w, "day")).toThrow();
  w = command(command(w, id, { type: "start", id: today }), id, {
    type: "decide",
    pass: true,
  });
  expect(() => command(w, id, { type: "take", ids: [today] })).toThrow();
  const mid = begin(w, "week");
  runner(mid)(7);
  w = mid;
  expect(w.gameDate).toBe(days[2].date);
  const waiting = project(w).recruitment.events[0].candidates!.find(
    (x) => x.id === days[1].ids[0],
  )!.record!;
  expect(waiting.awaitingResult).toBe(true);
  expect(waiting.grades.length).toBeGreaterThanOrEqual(5);
  expect(waiting.pass).toBeUndefined();
  expect(waiting.comment).toBeUndefined();
  expect(waiting.log).toEqual({});
  const end = begin(command(w, id, { type: "delegate" }), "week");
  runner(end)(7);
  w = end;
  expect(event().process!.result).toBe(event().process!.end);
  for (const t of project(w).recruitment.events[0].candidates!) {
    const a = t.record!;
    if (t.id === today) {
      expect(a.comment).toBeUndefined();
      continue;
    }
    expect(a.comment).toBeTruthy();
    expect(a.comment!.includes("不建議")).toBe(!a.pass);
    for (const [i, [l]] of Object.entries(a.estimates)) {
      const max = [39, 59, 69, 79, 89, 100][
        ["極低", "低", "普通", "良好", "高", "極高"].indexOf(a.grades[+i])
      ];
      expect(max).toBeGreaterThanOrEqual(l);
    }
  }
  validate(w);
});

test("新人才能力不超過各項潛力，受訓履歷豁免主管預估下限", () => {
  const base = game();
  expect(
    base.recruitment!.pool.every(
      (t) =>
        [...t.skills.slice(0, 4), t.skills[5]].every(
          (v, i) => v <= t.potentials[i],
        ) &&
        (t.creation === null || t.creation <= t.creationPotential!),
    ),
  ).toBe(true);
  const draft = begin(launch(base, opts), "week");
  runner(draft)(7);
  const e = draft.recruitment!.events[0],
    id = e.candidateIds![0];
  const t = draft.recruitment!.candidates[id];
  t.skills[0] = 95;
  t.potentials[0] = 5;
  e.process!.manager = 100;
  for (const trainedOn of [undefined, "2020-01-05"]) {
    t.trainedOn = trainedOn;
    let w = command(command(draft, e.id, { type: "dismiss" }), e.id, {
      type: "plan",
      personal: [id],
      accompany: true,
    });
    w = command(w, e.id, { type: "start", id });
    for (const action of ["潛力評估", "實力評估"])
      w = command(w, e.id, { type: "act", action });
    const a = w.recruitment!.events[0].process!.entries[id];
    expect(a.grades[0]).toBe(
      trainedOn ? "極低" : a.estimates[0][0] >= 90 ? "極高" : "高",
    );
    expect(t.potentials[0]).toBe(5);
  }
});

test("表演與觀察各自提供證據，主管先後順序不改變累積結果", () => {
  const base = game();
  base.recruitment!.supervisor = 95;
  const w = begin(launch(base, { ...opts, focus: "不限" }), "week");
  runner(w)(7);
  const e = w.recruitment!.events[0],
    id = e.candidateIds!.find(
      (id) => w.recruitment!.candidates[id].creation !== null,
    )!;
  const plan = command(command(w, e.id, { type: "dismiss" }), e.id, {
    type: "plan",
    personal: [id],
    accompany: true,
  });
  const start = command(plan, e.id, { type: "start", id });
  function review(...steps: string[]) {
    let world = start;
    for (const action of steps)
      world = command(world, e.id, { type: "act", action });
    return world.recruitment!.events[0].process!.entries[id].estimates;
  }
  for (const action of ["肢體語言", "個人魅力"]) {
    const a = review(action);
    expect(a[4]).toBeDefined();
    expect(a[3]).toBeUndefined();
  }
  expect(review("自身優勢", "個性與態度", "展示創作作品", "緊張程度")).toEqual({
    5: expect.any(Array),
  });
  const steps = [
    "歌唱表演",
    "舞蹈表演",
    "Rap表演",
    "肢體語言",
    "個人魅力",
    "實力評估",
  ];
  const first = review(...steps),
    last = review(...steps.reverse());
  for (const i of [3, 4]) {
    expect(first[i]).toEqual(last[i]);
    expect(first[i][1] - first[i][0]).toBeGreaterThanOrEqual(6);
  }
});
test("部門署名僅保存實際指派者，主管更換不改歷史", () => {
  const base = game(),
    staff = Object.values(base.contracts).find(
      (c) =>
        c.companyId === base.playerCompanyId &&
        c.kind === "staff" &&
        c.status === "active",
    )!;
  base.recruitment!.supervisor = 80;
  base.recruitment!.supervisorId = staff.personId;
  const w = begin(launch(base, opts), "week");
  runner(w)(7);
  const key = w.recruitment!.events[0].id;
  const run = begin(
    command(command(w, key, { type: "dismiss" }), key, {
      type: "plan",
      personal: [],
      accompany: false,
    }),
    "week",
  );
  runner(run)(7);
  const name = run.people[staff.personId].legalName;
  delete run.recruitment!.supervisorId;
  const restored = migrate(JSON.parse(JSON.stringify(run)));
  const event = restored.recruitment!.events[0],
    t = restored.recruitment!.candidates[event.candidateIds![0]];
  expect(reportView(event, t, false).record!.evaluator).toEqual({
    id: staff.personId,
    name,
  });
  delete event.process!.entries[t.id].evaluator;
  expect(reportView(event, t, false).record!.evaluator).toBeUndefined();
  const log = event.process!.entries[t.id].log;
  log.主管綜合評語 = "整體評估符合培育條件，一般錄取。";
  expect(reportView(event, t, false).record!.comment).toBe(
    "整體評估符合培育條件，建議培養。",
  );
  expect(log.主管綜合評語).toContain("一般錄取");
});

test("V0.2.1.2.11 匯入後選單互斥且保留背景篩選與團體排序", async ({ page }) => {
  const world = game();
  const file = {
    format: "idol-empire/save",
    version: 1,
    gameVersion: "0.2.1.2.11",
    schemaVersion: 1,
    name: "前版",
    world,
    exportedAt: new Date().toISOString(),
    checksum: createHash("sha256").update(JSON.stringify(world)).digest("hex"),
  };
  await page.setViewportSize({ width: 390, height: 760 });
  await page.goto("./");
  await page.locator("input[type=file]").setInputFiles({
    name: "previous.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(file)),
  });
  await page.getByRole("button", { name: "讀取存檔" }).click();
  await page.locator(".datebar").waitFor();
  await page.evaluate((h) => (location.hash = h), href("團體資料庫"));
  await page.getByLabel("排序", { exact: true }).selectOption("人氣等級");
  await expect(page.locator(".groupItem .identity a").first()).toHaveText(
    "BTS",
  );
  await expect(page.locator(".groupItem .avatar,.filters .pair")).toHaveCount(
    0,
  );
  await page.locator(".groupFilters summary").click();
  await page.getByLabel("團體性別").selectOption("女團");
  await page.getByLabel("展開功能選單").click();
  const menu = page.locator("dialog .sideLinks");
  async function exercise(side: typeof menu) {
    const trigger = side.locator("summary").filter({ hasText: "新人培育" });
    const database = side.locator("summary").filter({ hasText: "產業資料庫" });
    const opened = side.locator("details[open] > summary");
    await expect(opened).toHaveText(["產業資料庫"]);
    await trigger.press("Enter");
    await expect(opened).toHaveText(["新人培育"]);
    await expect(side.getByText("招募中心")).toBeVisible();
    await trigger.press("Enter");
    await expect(opened).toHaveCount(0);
    await trigger.press("Space");
    await expect(opened).toHaveText(["新人培育"]);
    await trigger.press("Space");
    await expect(opened).toHaveCount(0);
    await database.click();
    await expect(opened).toHaveText(["產業資料庫"]);
    await database.click();
    await expect(opened).toHaveCount(0);
    await database.click();
    await trigger.click();
    await expect(opened).toHaveText(["新人培育"]);
  }
  await exercise(menu);
  await menu.getByText("招募中心").click();
  await expect(page.locator(".pageTitle h2")).toHaveText("招募中心");
  await page.getByLabel("返回上一頁").click();
  await expect(page.getByLabel("團體性別")).toBeVisible();
  await expect(page.getByLabel("團體性別")).toHaveValue("女團");
  await expect(page.getByLabel("排序", { exact: true })).toHaveValue(
    "人氣等級",
  );
  await page.setViewportSize({width:1440,height:900});
  await exercise(page.locator("aside .sideLinks"));
  await expect(page.getByLabel("團體性別")).toHaveValue("女團");
  await expect(page.getByLabel("排序", {exact:true})).toHaveValue("人氣等級");
});

test("390px 招募中心卡片全寬、垂直排列與單線分隔", async ({ page }, info) => {
  const initial = begin(launch(game(), opts), "week");
  runner(initial)(7);
  const event = initial.recruitment!.events[0];
  const id = event.candidateIds![0];
  let world = command(initial, event.id, { type: "dismiss" });
  const run = (c: Parameters<typeof command>[2]) =>
    (world = command(world, event.id, c));
  run({ type: "plan", personal: [id], accompany: false });
  run({ type: "start", id });
  run({ type: "act", action: "團隊合作觀念" });
  run({ type: "decide", pass: true });
  for (let i = 0; i < 5; i++) {
    const draft = begin(world, "day");
    runner(draft)(1);
    world = draft;
  }
  run({ type: "dismiss" });
  const file = {
    format: "idol-empire/save",
    version: 1,
    gameVersion: "0.2.1.2.12",
    schemaVersion: 1,
    name: "前版",
    world,
    exportedAt: new Date().toISOString(),
    checksum: createHash("sha256").update(JSON.stringify(world)).digest("hex"),
  };
  await page.setViewportSize({ width: 390, height: 760 });
  await page.goto("./");
  await page.locator("input[type=file]").setInputFiles({
    name: "previous.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(file)),
  });
  await page.getByRole("button", { name: "讀取存檔" }).click();
  await page.locator(".datebar").waitFor();

  await page.evaluate((h) => (location.hash = h), href("人才招募"));
  for (const theme of ["light", "dark"]) {
    await page.evaluate(
      (t) => localStorage.setItem("idol-empire.theme", t),
      theme,
    );
    await page.reload();
    await expect(page.locator(".managed")).toHaveAttribute("data-theme", theme);
    const hub = page.locator(".recruitHub");
    await expect(hub.locator(".hubTask")).toContainText("期限");
    await hub.screenshot({ path: info.outputPath(theme + ".png") });
    for (const panel of await hub.locator(".hubPanel").all()) {
      const metrics = await panel.evaluate((el) => {
        const header = el.querySelector("header")!;
        const rows = [...el.querySelectorAll("a")];
        return {
          headerBorder: getComputedStyle(header).borderBottomWidth,
          lines: [...el.children]
            .slice(1)
            .map((row) => getComputedStyle(row).borderTopWidth),
          full: rows.every(
            (a) =>
              Math.abs(
                a.getBoundingClientRect().width -
                  header.getBoundingClientRect().width,
              ) < 1,
          ),
          stacked: rows.every(
            (a, i) =>
              !i ||
              a.getBoundingClientRect().top >=
                rows[i - 1].getBoundingClientRect().bottom,
          ),
          fits: el.scrollWidth <= el.clientWidth,
        };
      });
      expect(metrics).toEqual({
        headerBorder: "0px",
        lines: Array(metrics.lines.length).fill("1px"),
        full: true,
        stacked: true,
        fits: true,
      });
    }
    await expect(hub.locator(".hubPanel")).toHaveCount(2);
    await expect(hub.locator(".hubAction")).toHaveCSS("height", "44px");
    await expect(hub.locator(".hubManage")).toHaveCSS(
      "justify-content",
      "center",
    );
  }
});

function advanceDeadline(
  w: ReturnType<typeof game>,
  mode: "day" | "week" = "day",
) {
  const next = begin(w, mode);
  runner(next)(7);
  return next;
}
function deadlineFixture() {
  const w = advanceDeadline(launch(game(), opts), "week");
  const id = w.recruitment!.events[0].id;
  return command(command(w, id, { type: "dismiss" }), id, {
    type: "plan",
    personal: [],
    accompany: false,
  });
}

test("簽約期限只於有效日提醒，略過續推、部分邀約、同日回覆及舊檔", () => {
  const result = advanceDeadline(deadlineFixture(), "week");
  const id = result.recruitment!.events[0].id;
  const start = advanceDeadline(
    command(result, id, { type: "dismiss" }),
    "week",
  );
  const pause = advanceDeadline(start, "week");
  expect(pause.gameDate).toBe("2020-01-23");
  expect(pause.clock?.signingTarget).toBe("2020-01-26");
  validate(pause);
  const due = signingDeadline(pause)!;
  expect(due.ids.length).toBeGreaterThan(1);
  const resume = () =>
    begin(resolveSigning(migrate(JSON.parse(JSON.stringify(pause))), id, true));
  const next = resume();
  runner(next)(7);
  validate(next);
  expect(next.gameDate).toBe("2020-01-26");
  for (const key of due.ids)
    expect(next.recruitment!.events[0].process!.entries[key].waived).toBe(
      pause.gameDate,
    );
  const urgent = resume();
  urgent.clock.agenda.push({
    id: "urgent",
    title: "決策",
    level: 1,
    date: "2020-01-24",
  });
  runner(urgent)(7);
  expect(urgent.gameDate).toBe("2020-01-24");
  expect(urgent.clock.pending).toBe("urgent");
  const prior = advanceDeadline(advanceDeadline(advanceDeadline(start)));
  const day = advanceDeadline(prior);
  expect(day.clock.signingTarget).toBe(day.gameDate);
  const skip = resolveSigning(day, id, true);
  expect(skip.gameDate).toBe(day.gameDate);
  expect(skip.clock?.target).toBeUndefined();
  delete day.clock.signingTarget;
  const legacy = advanceDeadline(day);
  expect(legacy.gameDate).toBe(day.gameDate);
  const handled = migrate(resolveSigning(legacy, id, false));
  expect(signingDeadline(handled)).toBeUndefined();
  const invite = (w: typeof handled, ids: string[]) =>
    command(w, id, { type: "invite", ids, allowance: 500000 });
  const partial = advanceDeadline(invite(handled, [due.ids[0]]));
  expect(partial.gameDate).toBe("2020-01-24");
  expect(
    partial.recruitment!.events[0].process!.entries[due.ids[1]].waived,
  ).toBe(partial.gameDate);
  expect(
    advanceDeadline(invite(prior, due.ids)).clock.signingTarget,
  ).toBeUndefined();
  const replies = advanceDeadline(invite(prior, [due.ids[0]]));
  expect(signingDeadline(replies)?.ids).toEqual(due.ids.slice(1));
  expect(() => resolveSigning(replies, id, true)).toThrow();
  const done = resolveSigning(
    command(replies, id, { type: "closeReplies" }),
    id,
    true,
  );
  expect(
    done.recruitment!.events[0].process!.entries[due.ids[0]].offer?.reply,
  ).toBeTruthy();
  validate(done);
});

test("390px 簽約期限與待辦分頁、試鏡返回、明暗模式及 .13 匯入", async ({
  page,
}) => {
  const world = deadlineFixture();
  const file = {
    format: "idol-empire/save",
    version: 1,
    gameVersion: "0.2.1.2.13",
    schemaVersion: 1,
    name: "前版",
    world,
    exportedAt: new Date().toISOString(),
    checksum: createHash("sha256").update(JSON.stringify(world)).digest("hex"),
  };
  await page.setViewportSize({ width: 390, height: 760 });
  await page.goto("./");
  await page.locator("input[type=file]").setInputFiles({
    name: "previous.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(file)),
  });
  await page.getByRole("button", { name: "讀取存檔" }).click();
  await page.locator(".datebar").waitFor();

  const theme = async (t: string) => {
    await page.evaluate((t) => localStorage.setItem("idol-empire.theme", t), t);
    await page.reload();
    await expect(page.locator(".managed")).toHaveAttribute("data-theme", t);
  };
  for (const t of ["light", "dark"]) {
    await theme(t);
    await page.evaluate((h) => (location.hash = h), href("待辦事項"));
    const card = page.locator(".taskCard").first();
    await expect(card.locator(".taskDates")).toHaveCSS(
      "border-top-width",
      "1px",
    );
    const link = card.locator(".hubAction");
    await expect(link).toHaveCSS("height", "44px");
    expect(
      await link.evaluate((el) => {
        const p = el.parentElement!;
        return (
          p.clientWidth -
          2 * parseFloat(getComputedStyle(p).paddingLeft) -
          el.getBoundingClientRect().width
        );
      }),
    ).toBeCloseTo(0, 0);
    await link.click();
    await expect(page.locator(".pageTitle h2")).toHaveText("試鏡安排");
    await expect(page.locator(".pageTitle")).toContainText("新人培育");
    await page.locator(".pageTitle button").click();
    await expect(page.locator(".pageTitle h2")).toHaveText("招募中心");
  }
  const week = page.getByRole("button", { name: "推進至下週日" });
  await week.click();
  await page.getByRole("dialog").getByText("邀請簽約").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await week.click();
  await expect(page.locator(".datebar time")).toContainText("2020.01.19");
  await week.click();
  const buttons = page.locator(".deadlineActions button");
  await expect(buttons.first()).toHaveText("略過並繼續推進");
  await expect(page.getByRole("dialog")).not.toContainText("略過將放棄");
  for (const t of ["dark", "light"]) {
    if (t === "light") await theme(t);
    await expect(buttons).toHaveCount(2);
    const size = await buttons.evaluateAll((ns) =>
      ns.map((n) => [
        n.clientWidth,
        n.getBoundingClientRect().height,
        n.getBoundingClientRect().top,
      ]),
    );
    expect(size[0]).toEqual(size[1]);
    expect(size[0][1]).toBe(44);
    expect(await buttons.evaluateAll(ns => ns.every(n => n.scrollWidth <= n.clientWidth && getComputedStyle(n).whiteSpace === "nowrap"))).toBe(true);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(390);
  }
  await buttons.first().click();
  await expect(page.locator(".datebar time")).toContainText("2020.01.26");
});
