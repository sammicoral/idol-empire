import {
  daily,
  archiveFinance,
  detailStart,
  report,
  postOperation,
  financeDraft,
} from "../src/engine/finance";
import { href } from "../src/platform/routes";
import { scenarios, unit } from "../src/data/balance";
import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { generate } from "../src/engine/world";
import type { World } from "../src/engine/model";
import {
  begin,
  runner,
  resolveDecision,
  destination,
} from "../src/engine/time";
import { daysBetween, age, plusMonths, week } from "../src/engine/calendar";
import { validate } from "../src/engine/summary";
import { migrate } from "../src/engine/migration";
const game = (
  mode = 1,
  difficulty: World["settings"]["difficulty"] = "normal",
) =>
  generate({ mode, difficulty, ceo: "金", name: "晨星", color: "#C15C8C" }, 42);
test.setTimeout(90000);
test("五種開局及三種難度使用同一星期日", () => {
  for (const mode of [0, 1, 2, 3, 4]) {
    const w = game(mode, (["easy", "normal", "hard"] as const)[mode % 3]);
    validate(w);
    expect(w.gameDate).toBe("2020-01-05");
    const plan = report(w);
    expect(plan.rows).toHaveLength(0);
    expect(w.companies[w.playerCompanyId].cashKRW).toBe(
      scenarios[mode].cash * unit,
    );
    expect(w.finance).toBeUndefined();
    expect(Object.keys(w.songs)).toHaveLength(3500);
  }
});
test("推進至下週日只結算到週六，跨月及跨年仍抵達星期日", () => {
  const w = game();
  let current = w;
  for (let i = 0; i < 7; i++) {
    const draft = begin(current, "week"),
      ends: string[] = [];
    runner(draft, (_, step) => ends.push(step))(7);
    expect(draft.gameDate).toBe("2020-01-12");
    expect(ends.filter((s) => s === "day:end")).toHaveLength(7 - i);
    expect(ends.filter((s) => s === "week:end")).toHaveLength(1);
    const day = begin(current, "day");
    runner(day)(1);
    current = day;
  }
  expect(destination(current, "week")).toBe("2020-01-19");
  for (const [gameDate, target] of [
    ["2020-01-31", "2020-02-02"],
    ["2020-12-31", "2021-01-03"],
  ]) {
    expect(destination({ ...w, gameDate }, "week")).toBe(target);
  }
});
test("拒絕已取消指令，舊長期目標只完成當日且保留未決事件", () => {
  const w = game();
  w.clock!.agenda = [
    { id: "existing", date: w.gameDate, level: 1, title: "測試" },
    {
      id: "scheduled",
      date: "2020-01-07",
      level: 3,
      important: true,
      title: "行程",
    },
  ];
  for (const mode of [
    "next",
    "month",
    { date: "2020-01-06" },
    { date: "2021-01-01" },
  ]) {
    // @ts-expect-error simulate unsupported commands from an older client
    expect(() => begin(w, mode)).toThrow("不支援此推進方式");
  }
  w.clock!.target = "2020-04-10";
  const draft = begin(w);
  expect(draft.clock.target).toBe("2020-01-06");
  expect(runner(draft)(7)).toBe("blocked");
  draft.clock.target = "2020-04-10";
  const old = migrate(draft);
  expect(old.clock?.pending).toBe("existing");
  const resumed = begin(resolveDecision(old, "existing"), "day");
  const steps: string[] = [];
  runner(resumed, (_, step) => steps.push(step))(7);
  expect(steps).toEqual(["day:end"]);
  expect(resumed.gameDate).toBe("2020-01-06");
  expect(resumed.clock.agenda[1].completed).toBeUndefined();
  expect(old.clock?.target).toBeUndefined();
  expect(draft.clock.target).toBe("2020-04-10");
});
function advanceUntil(w: World, end: string, steps?: string[]) {
  let current = w;
  while (current.gameDate < end) {
    let draft = begin(
      current,
      destination(current, "week") <= end ? "week" : "day",
    );
    const hook = (v: World, key: string) => steps?.push(v.gameDate + key);
    let result = runner(draft, hook)(7);
    for (let i = 0; result === "blocked" && i < 7; i++) {
      expect(draft.clock.pending).toMatch(/^payment:/);
      draft = begin(resolveDecision(draft, draft.clock.pending!), "day");
      result = runner(draft, hook)(7);
    }
    expect(result).toBe("done");
    current = draft;
  }
  return current;
}
test("星期日逐日推進七次等同推進至下週日，跨年結算不重複", () => {
  const w = game(),
    weekly = begin(w, "week");
  runner(weekly)(7);
  let daily = w;
  for (let i = 0; i < 7; i++) {
    const next = begin(daily, "day");
    runner(next)(1);
    daily = next;
  }
  expect(daily.clock).toEqual(weekly.clock);
  expect(daily.npc).toEqual(weekly.npc);
  expect(daily.office).toEqual(weekly.office);
  expect(weekly.office.reports).toHaveLength(1);
  expect(daily.finance).toEqual(weekly.finance);
  expect(daily.companies).toEqual(weekly.companies);
  expect(daily.gameDate).toBe(weekly.gameDate);
  expect(weekly.gameDate).toBe("2020-01-12");
  expect([daily.weekIndex, weekly.weekIndex]).toEqual([1, 1]);
  expect(week("2020-01-11")[0].date).toBe(w.gameDate);
  expect(plusMonths("2020-01-31", 1)).toBe("2020-02-29");
  expect(plusMonths("2021-01-31", 1)).toBe("2021-02-28");
  expect(age("2000-01-06", w.gameDate)).toBe(19);
  w.clock!.agenda = [
    {
      id: "year",
      title: "測試",
      date: "2021-01-01",
      important: true,
      level: 3,
    },
  ];
  const steps: string[] = [];
  const year = advanceUntil(w, "2021-01-01", steps);
  expect(steps.filter((s) => s.endsWith("day:end"))).toHaveLength(362);
  expect(steps.filter((s) => s.endsWith("month:end"))).toHaveLength(12);
  expect(steps.filter((s) => s.endsWith("quarter:end"))).toHaveLength(4);
  expect(steps.filter((s) => s.startsWith("2020-02-29"))).toEqual([
    "2020-02-29day:start",
    "2020-02-29day:end",
    "2020-02-29week:end",
    "2020-02-29month:end",
  ]);
  expect(steps.slice(-4)).toEqual(
    ["day", "month", "quarter", "year"].map((k) => "2020-12-31" + k + ":end"),
  );
  expect(new Set(steps).size).toBe(steps.length);
  expect(year.annualHits).toBe(w.annualHits);
  validate(year);
});
test("行程中斷與決策存檔均可續行，不重複結算", () => {
  const w = game();
  w.clock!.agenda = [1, 2, 3].map((k, i) => ({
    id: String(k),
    date: "2020-01-11",
    title: "測試",
    level: i === 1 ? 1 : 3,
  }));

  const draft = begin(w, "week"),
    log: string[] = [];
  const hook = (s: World, key: string) => log.push(s.gameDate + key);
  expect(runner(draft, hook)(7)).toBe("blocked");
  expect(draft.gameDate).toBe("2020-01-11");
  const saved = migrate(structuredClone(draft));
  expect(() => begin(saved, "week")).toThrow();
  const decision = resolveDecision(saved, "2");
  expect(() => resolveDecision(decision, "2")).toThrow();
  const resumed = begin(migrate(structuredClone(decision)), "day");
  runner(resumed, hook)(7);
  expect(resumed.gameDate).toBe("2020-01-12");
  expect(log.filter((s) => s.endsWith("day:start"))).toHaveLength(7);
  expect(log.filter((s) => s.endsWith("appointment"))).toHaveLength(2);
  expect(log.filter((s) => s.endsWith("week:end"))).toHaveLength(1);
  const uninterrupted = begin(game(), "week");
  runner(uninterrupted)(7);
  expect(resumed.office.reports).toHaveLength(1);
  expect(resumed.office.reports[0].events).toHaveLength(3);
  expect(resumed.npc).toEqual(uninterrupted.npc);
  expect(resumed.finance).toEqual(uninterrupted.finance);
  validate(resumed);
});
test("安全停止、跨年提醒一次且滿二十歲退訓", () => {
  const w = game();
  w.clock!.agenda = [
    {
      id: "future",
      title: "測試",
      date: "2030-01-05",
      important: true,
      level: 3,
    },
  ];
  const draft = begin(w, "week"),
    step = runner(draft);
  step(3);
  expect(step(4, true)).toBe("stopped");
  expect(draft.gameDate).toBe("2020-01-08");
  expect(draft.clock.target).toBeUndefined();
  const restarted = advanceUntil(migrate(draft), "2030-01-05");
  expect(restarted.clock!.reminders).toHaveLength(36);
  expect(
    new Set(restarted.clock!.reminders.map((r) => r.personId + r.days)),
  ).toHaveProperty("size", 36);
  for (const person of Object.values(w.people))
    expect(restarted.people[person.id]).toEqual(person);
  for (const c of Object.values(w.contracts).filter(
    (c) => c.kind === "trainee",
  ))
    expect(restarted.contracts[c.id]).toEqual({
      ...c,
      status: "ended",
      endOn: plusMonths(w.people[c.personId].birthDate, 240),
    });
  const additions = Object.values(restarted.people).filter(
    (p) => !w.people[p.id],
  );
  expect(additions.length).toBeGreaterThan(0);
  for (const p of additions) {
    expect(p.roles).toEqual(["trainee"]);
    const contracts = Object.values(restarted.contracts).filter(
      (c) => c.personId === p.id,
    );
    expect(contracts).toHaveLength(1);
    const [c] = contracts;
    expect(c.companyId).not.toBe(w.playerCompanyId);
    expect(c.kind).toBe("trainee");
    const event = restarted.recruitment!.events.find(
      (e) => e.id === c.terms?.source,
    )!;
    expect(event.companyId).toBe(c.companyId);
    expect(["星探發掘", "自主報名", "自由練習生市場"]).toContain(event.source);
    expect(event.process!.entries[p.id].offer).toMatchObject({
      reply: "接受",
      ...(event.source === "自由練習生市場" &&
      event.process!.entries[p.id].offer!.decisionOn
        ? { decisionOn: c.startOn }
        : { due: c.startOn }),
    });
    expect(
      restarted.intake!.reports.some(
        (l) =>
          l.event === event.id &&
          l.company === c.companyId &&
          l.talent === p.id,
      ),
    ).toBe(true);
  }
  validate(restarted);
});
test("V0.1.3.5 舊檔讀取及跨週", () => {
  const w: World = process.env.OLD135
    ? JSON.parse(readFileSync(process.env.OLD135, "utf8"))
    : game();
  if (!process.env.OLD135) {
    delete w.npc;
    for (const c of Object.values(w.companies))
      if (c.id !== w.playerCompanyId) c.cashKRW = null;
    delete w.clock;
    w.gameDate = "2020-01-01";
    for (const c of Object.values(w.contracts))
      if (c.startOn === "2020-01-05") c.startOn = w.gameDate;
  }
  const before = JSON.stringify(w),
    old = migrate(w);
  expect(JSON.stringify(w) === before).toBe(true);
  expect(old.gameDate).toBe(w.gameDate);
  expect(old.companies[w.playerCompanyId]).toEqual(
    w.companies[w.playerCompanyId],
  );
  expect(migrate(old)).toBe(old);
  const advanced = begin(old, "week");
  runner(advanced)(7);
  expect(advanced.gameDate).toBe("2020-01-05");
  expect(advanced.weekIndex).toBe(1);
  validate(advanced);
  expect(advanced.songs).toBe(w.songs);
});
async function loadMobile(page: import("@playwright/test").Page, w: World) {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./");
  await page.getByText("開始新遊戲").waitFor();
  await page.evaluate(
    (w) =>
      new Promise<void>((ok, no) => {
        const r = indexedDB.open("idol-empire", 1);
        r.onsuccess = () => {
          const tx = r.result.transaction("games", "readwrite");
          tx.objectStore("games").put(w, "initial");
          tx.oncomplete = () => {
            r.result.close();
            ok();
          };
          tx.onabort = () => no();
        };
      }),
    w,
  );
  await page.reload();
  await page.getByText("繼續遊戲").click();
  await page.locator(".datebar").waitFor();
}
test("手機明暗模式日期列只有兩個操作且不溢出", async ({ page }) => {
  await loadMobile(page, game());
  for (const theme of ["light", "dark"]) {
    await page.evaluate(
      (t) => localStorage.setItem("idol-empire.theme", t),
      theme,
    );
    await page.reload();
    for (const width of [320, 390]) {
      await page.setViewportSize({ width, height: 640 });
      await expect(page.locator(".managed")).toHaveAttribute(
        "data-theme",
        theme,
      );
      await expect(
        page.getByRole("button", { name: "推進至下週日" }),
      ).toBeVisible();
      const actions = page.locator(".timeActions button");
      await expect(actions).toHaveText(["推進一日", "推進至下週日"]);
      expect(
        await actions.evaluateAll(
          (buttons) =>
            buttons.every(
              (b) =>
                b.getBoundingClientRect().width >= 44 &&
                b.getBoundingClientRect().height >= 44 &&
                b.scrollWidth <= b.clientWidth,
            ) && document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      await page.getByLabel("展開功能選單").click();
      const close = page
        .getByRole("dialog")
        .getByRole("button", { name: "關閉" });
      await expect(close.locator("svg")).toBeVisible();
      await close.click();
    }
  }
});
test("390px 推進一日、雙擊防護、重載及寫入失敗", async ({ page }) => {
  await loadMobile(page, game());
  const bar = page.locator(".datebar time"),
    button = (name: string) => page.getByRole("button", { name, exact: true });
  await expect(bar).toContainText("2020.01.05");
  await button("推進一日").click();
  await expect(bar).toContainText("2020.01.06", { timeout: 15000 });
  await button("推進至下週日").evaluate((el) => {
    (el as HTMLButtonElement).click();
    (el as HTMLButtonElement).click();
  });
  await expect(bar).toContainText("2020.01.12", { timeout: 15000 });
  await page.reload();
  await expect(bar).toContainText("第 2 週");
  const stopped = await bar.innerText();
  await page.evaluate(() => {
    IDBObjectStore.prototype.put = function () {
      this.transaction.abort();
      throw Error("test");
    };
  });
  await button("推進至下週日").click();
  await expect(page.getByRole("alert")).toContainText("未開始推進");
  expect(await bar.innerText()).toBe(stopped);
});

test("緊急事件在 IndexedDB 重載後保留事件並重新選擇目標", async ({ page }) => {
  const w = game();
  w.clock!.agenda = [
    { id: "preview", title: "測試決策", date: "2020-01-08", level: 1 },
  ];
  await loadMobile(page, w);
  await page.getByRole("button", { name: "推進至下週日" }).click();
  const dialog = page.getByRole("dialog", { name: "時間推進已中斷" });
  await expect(dialog).toContainText("2020.01.12", { timeout: 15000 });
  await page.reload();
  await expect(dialog).toContainText("測試決策");
  await page.getByText("確認處理", { exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.locator(".datebar time")).toContainText("2020.01.08");
  await page.getByRole("button", { name: "推進至下週日" }).click();
  const bar = page.locator(".datebar time");
  await expect(bar).toContainText("2020.01.12", { timeout: 15000 });
  await page.reload();
  await expect(bar).toContainText("2020.01.12");
});
test("財務首週、首月、閏月、跨月及資源計費", () => {
  const w = game(1, "normal"),
    id = w.playerCompanyId;
  const staff = Object.values(w.contracts).filter(
    (c) => c.companyId === id && c.kind === "staff",
  );
  for (const s of staff) s.salaryKRW = 3100000;
  w.companies[id].operations = {
    facilities: [
      { id: "office", kind: "微型辦公室", owned: false },
      { id: "studio", kind: "錄音室", owned: true },
    ],
  };
  const first = advanceUntil(w, "2020-01-12");
  expect(report(first).current.expense).toBe(12 * 50000 * 7);
  expect(report(first).rows).toHaveLength(1);
  expect(w.companies[id].cashKRW).toBe(3e9);
  const feb = advanceUntil(first, "2020-02-01");
  const jan = report(feb);
  expect(jan.history["2020-01"]).toMatchObject({
    income: 0,
    expense: 12 * 50000 * 21 + 2 * 2700000 + Math.round((1000000 * 27) / 31),
  });
  const sunday = advanceUntil(feb, "2020-02-02");
  const rows = report(sunday).rows;
  expect(
    rows
      .filter((x) => x.date === "2020-02-01")
      .map((x) => x.amount)
      .sort((a, b) => a - b),
  ).toEqual([600000, 2000000, 12 * (6 * 50000 + Math.round(1550000 / 29))]);
  expect(rows.some((x) => x.item === "錄音室租金")).toBe(false);
  expect(rows.filter((x) => x.item === "微型辦公室租金")).toHaveLength(1);
  const march = advanceUntil(sunday, "2020-03-01");
  expect(report(march).history["2020-02"].expense).toBe(
    2600000 + 6200000 + 1000000 + 12 * (6 * 50000 + 1550000),
  );
  validate(march);
  for (const n of [28, 29, 30, 31]) {
    const prefix = (
      { 28: "2021-02", 29: "2020-02", 30: "2020-04", 31: "2020-12" } as Record<
        number,
        string
      >
    )[n];
    expect(
      Array.from({ length: n }, (_, i) =>
        daily(1234567, prefix + "-" + String(i + 1).padStart(2, "0")),
      ).reduce((x, y) => x + y),
    ).toBe(1234567);
  }
  const base = report(w).monthly;
  staff[0].trainer = true;
  w.companies[id].operations.facilities!.push({
    id: "dorm",
    kind: "宿舍",
    owned: true,
  });
  expect(report(w).monthly).toBe(base - 12 * 900000 + 450000);
});
test("白手起家、舊檔啟用、不補扣及 NPC 現金與未知資金", () => {
  const w = game(0),
    id = w.playerCompanyId;
  expect(report(w).monthly).toBe(300000);
  expect(report(w).upcoming.map((x) => x.name)).toEqual(["水電與行政"]);
  const co = Object.values(w.companies).find((x) => x.id !== id)!;
  delete w.npc;
  for (const c of Object.values(w.companies)) if (c.id !== id) c.cashKRW = null;
  co.cashKRW = 1e10;
  const old = { ...w, gameDate: "2020-01-26", weekIndex: 3 };
  const next = advanceUntil(migrate(old), "2020-02-01");
  expect(report(next).rows.map((x) => x.amount)).toEqual([
    Math.round((300000 * 6) / 31),
  ]);
  const accounts = next.finance!.accounts;
  expect(accounts[co.id].rows.every((x) => x.status === "已支付")).toBe(true);
  expect(next.companies[co.id].cashKRW).toBe(
    1e10 - accounts[co.id].rows.reduce((n, x) => n + x.amount, 0),
  );
  expect(
    Object.values(accounts).some((a) =>
      a.obligations?.some((x) => x.status === "待核資"),
    ),
  ).toBe(false);
  expect(co.cashKRW).toBe(1e10);
  validate(next);
});
function legacyBooks() {
  const w = game(0),
    id = w.playerCompanyId;
  const [npc, unknown] = Object.values(w.companies).filter((c) => c.id !== id);
  delete w.npc;
  unknown.cashKRW = null;
  npc.cashKRW = 10000;
  w.finance = financeDraft(w);
  w.gameDate = "2020-03-01";
  const bill = {
    category: "專案支出" as const,
    item: "測試",
    amount: 500,
    refs: ["test"],
  };
  postOperation(
    w,
    id,
    "sale",
    { ...bill, category: "營業收入", amount: 700 },
    "三月收入",
  );
  postOperation(w, id, "paid", bill, "三月支出");
  postOperation(w, id, "asset", { ...bill, retention: "permanent" }, "資產");
  postOperation(w, id, "due", { ...bill, amount: 1e10 }, "三月欠款");
  postOperation(w, npc.id, "paid", bill, "已付");
  postOperation(w, unknown.id, "pending", bill, "待核資");
  w.gameDate = "2020-04-01";
  postOperation(w, id, "april", bill, "四月支出");
  w.gameDate = "2021-03-31";
  w.weekIndex = Math.floor(daysBetween(w.clock!.start, w.gameDate) / 7);
  for (const a of Object.values(w.finance.accounts)) {
    a.rows.push(...a.obligations!);
    delete a.obligations;
    a.last = "2021-03-30";
  }
  return { w, id, npc, unknown, bill };
}
test("交易跨月封存、永久摘要、舊檔及中斷續行", () => {
  const { w, id, npc, unknown, bill } = legacyBooks();
  expect(detailStart("2022-01-31")).toBe("2021-01");
  expect(detailStart(w.gameDate)).toBe("2020-03");
  const original = report(w);
  expect(original.rows.some((x) => x.memo === "三月支出")).toBe(true);
  w.clock!.agenda.push({
    id: "pause",
    title: "暫停",
    date: w.gameDate,
    level: 1,
  });
  const draft = begin(migrate(structuredClone(w)), "day");
  expect(runner(draft)(1)).toBe("blocked");
  const next = begin(
    resolveDecision(migrate(structuredClone(draft)), "pause"),
    "day",
  );
  expect(runner(next)(1)).toBe("done");
  expect(next.gameDate).toBe("2021-04-01");
  const accounts = next.finance.accounts,
    a = accounts[id];
  expect(w.finance!.accounts[id].archive).toBeUndefined();
  expect(a.rows.map((x) => x.memo)).toEqual(["四月支出", "水電與行政"]);
  expect(a.archive!.records.map((x) => x.memo)).toEqual(["資產"]);
  expect(a.archive!.months.at(-1)).toMatchObject({
    month: "2020-03",
    income: 700,
    expense: 1000,
    net: -300,
    unpaid: 1e10,
    byCategory: { 營業收入: 700, 專案支出: 1000 },
  });
  expect(accounts[npc.id].archive!.months.at(-1)).toMatchObject({
    opening: 10000,
    closing: 9500,
    expense: 500,
  });
  expect(accounts[npc.id].rows.some((x) => x.date === "2020-03-01")).toBe(
    false,
  );
  expect(accounts[unknown.id].obligations![0].status).toBe("待核資");
  expect(accounts[unknown.id].archive!.months.at(-1)).toMatchObject({
    pending: 500,
    expense: 0,
    closing: null,
  });
  const after = report(next);
  expect(after.years["2020"]).toEqual(original.years["2020"]);
  expect(after.history["2020-03"]).toEqual(original.history["2020-03"]);
  expect(after.outstanding).toBe(1e10);
  expect(after.olderDue.map((x) => x.memo)).toEqual(["三月欠款"]);
  expect(next.companies[id].cashKRW).toBe(w.companies[id].cashKRW! - 300000);
  const snapshot = structuredClone(next.finance);
  archiveFinance(next);
  postOperation(next, id, "paid", bill, "重試");
  expect(next.finance).toEqual(snapshot);
  validate(next);
  a.archive!.months[0].closing!++;
  expect(() => validate(next)).toThrow("財務摘要異常");
});
function lowCash() {
  const w = game(1),
    id = w.playerCompanyId;
  w.finance = financeDraft(w);
  for (let i = 0; i < 2; i++)
    postOperation(
      w,
      id,
      "fixture",
      {
        category: "專案支出",
        item: "測試",
        amount: 2999999999,
        refs: ["test"],
      },
      "測試",
    );
  return w;
}
test("支付危機不重複扣款，讀檔確認後只結算一次", () => {
  const w = lowCash(),
    draft = begin(w, "week");
  expect(runner(draft)(7)).toBe("blocked");
  expect(report(w).rows).toHaveLength(1);
  const f = report(draft);
  expect(f.outstanding).toBeGreaterThan(0);
  expect(f.current.expense).toBe(2999999999);
  const next = begin(
    resolveDecision(migrate(structuredClone(draft)), draft.clock.pending!),
    "day",
  );
  expect(runner(next)(7)).toBe("done");
  expect(next.gameDate).toBe("2020-01-12");
  expect(next.companies[next.playerCompanyId].cashKRW).toBe(1);
  expect(report(next).rows).toEqual(f.rows);
  expect(next.office.reports).toHaveLength(1);
  expect(next.office.reports[0]).toMatchObject({
    opening: 3e9,
    expense: 2999999999,
    unpaid: f.outstanding,
    closing: 1,
  });
  const tampered = structuredClone(next);
  tampered.companies[tampered.playerCompanyId].cashKRW = 2;
  expect(() => validate(tampered)).toThrow("現金與交易不符");
  validate(next);
});
test("手機財務頁、付款危機與欠款重載", async ({ page }) => {
  await loadMobile(page, lowCash());
  await page.getByRole("button", { name: "推進至下週日" }).click();
  await expect(page.getByRole("dialog")).toContainText("支付危機", {
    timeout: 15000,
  });
  await page.reload();
  await page.getByText("確認處理", { exact: true }).click();
  await page.getByRole("button", { name: "推進一日" }).click();
  await expect(page.locator(".datebar time")).toContainText("2020.01.12", {
    timeout: 15000,
  });
  for (const [width, theme] of [
    [320, "dark"],
    [390, "light"],
  ] as const) {
    await page.setViewportSize({ width, height: 720 });
    await page.evaluate(
      (t) => localStorage.setItem("idol-empire.theme", t),
      theme,
    );
    await page.reload();
    await page.evaluate((hash) => (location.hash = hash), href("財務總覽"));
    await expect(page.locator(".managed")).toHaveAttribute("data-theme", theme);
    await expect(page.getByRole("main")).toContainText("已到期未付款");
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.locator(".books summary").first().click();
    await page.getByText("查看交易紀錄", { exact: false }).click();
    await page.getByLabel("分類", { exact: true }).selectOption("培育與管理");
    await expect(page.locator(".bookLine")).toHaveCount(1);
    await expect(page.locator(".bookLine")).toContainText("未付款");
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.getByLabel("返回上一頁").click();
    await expect(page.locator(".books details").first()).toHaveJSProperty(
      "open",
      true,
    );
  }
  await page.goto("./?direct=1" + href("收入及支出"));
  await page.getByLabel("返回上一頁").click();
  await expect(page.getByText("查看交易紀錄", { exact: false })).toBeVisible();
});
test("結算後寫入失敗，重新載入保留原有現金且清除待續目標", async ({ page }) => {
  const w = game();
  await loadMobile(page, w);
  const readCheckpoint = () =>
    page.evaluate(
      () =>
        new Promise((ok, no) => {
          const db = indexedDB.open("idol-empire", 1);
          db.onerror = () => no();
          db.onsuccess = () => {
            const store = db.result.transaction("games").objectStore("games");
            const index = store.get("saves");
            index.onsuccess = () => {
              const r = store.get(index.result[0].current.key);
              r.onsuccess = () => ok([r.result.npc, r.result.office?.reports]);
              r.onerror = () => no();
            };
            db.result.close();
          };
        }),
    );
  await failSecondWrite(page);
  await page.getByRole("button", { name: "推進至下週日" }).click();
  await expect(page.getByRole("alert")).toContainText("最近一次成功存檔", {
    timeout: 15000,
  });
  expect(await readCheckpoint()).toEqual([w.npc, []]);
  await page.reload();
  await expect(page.locator(".datebar time")).toContainText("2020.01.05");
  await page.evaluate((hash) => (location.hash = hash), href("收入及支出"));
  await expect(page.getByRole("main")).toContainText("目前沒有符合條件的紀錄");
  await page.getByRole("button", { name: "推進至下週日" }).click();
  await expect(page.locator(".bookLine")).toHaveCount(1, { timeout: 15000 });
  const expected = begin(w, "week");
  runner(expected)(7);
  expect(await readCheckpoint()).toEqual([
    expected.npc,
    expected.office.reports,
  ]);
});
test("藝人週中改變活動強度按日計費，資金警告使用未取整續航", () => {
  const w = game(2, "normal");
  const managed = Object.values(w.contracts).filter(
    (c) => c.companyId === w.playerCompanyId && c.kind === "artist",
  );
  expect(managed).toHaveLength(10);
  for (const c of managed) c.intensity = "正常";
  const draft = begin(w, "week");
  const step = runner(draft);
  step(3);
  const changed = structuredClone(draft);
  for (const c of managed) changed.contracts[c.id].intensity = "休息";
  expect(runner(changed)(4)).toBe("done");
  const rows = report(changed).rows;
  expect(rows.find((x) => x.item === "藝人管理・正常")?.amount).toBe(
    10 * (Math.round((2800000 * 7) / 31) - Math.round((2800000 * 4) / 31)),
  );
  expect(rows.find((x) => x.item === "藝人管理・休息")?.amount).toBe(
    10 * (Math.round((1000000 * 11) / 31) - Math.round((1000000 * 7) / 31)),
  );
  const monthly = report(w).monthly;
  for (const [months, status] of [
    [12, "穩定"],
    [6, "注意"],
    [3, "資金緊張"],
    [2, "財務危機"],
  ] as const) {
    w.companies[w.playerCompanyId].cashKRW = monthly * months;
    expect(report(w).warning).toBe(status);
  }
});
async function failSecondWrite(page: import("@playwright/test").Page) {
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    let calls = 0;
    IDBObjectStore.prototype.put = function (...args: Parameters<typeof put>) {
      if (args[0]?.schemaVersion === 1 && ++calls === 2) {
        this.transaction.abort();
        throw Error("test");
      }
      return put.apply(this, args);
    };
  });
}
test("跨月封存寫入失敗後重載及重試", async ({ page }) => {
  await loadMobile(page, legacyBooks().w);
  await failSecondWrite(page);
  await page.getByRole("button", { name: "推進一日" }).click();
  await expect(page.getByRole("alert")).toContainText("最近一次成功存檔", {
    timeout: 15000,
  });
  await page.reload();
  await expect(page.locator(".datebar time")).toContainText("2021.03.31");
  await page.evaluate((hash) => (location.hash = hash), href("收入及支出"));
  const months = page.getByLabel("月份", { exact: true });
  await expect(months).toContainText("2020-03");
  await page.getByRole("button", { name: "推進一日" }).click();
  await expect(page.locator(".datebar time")).toContainText("2021.04.01", {
    timeout: 15000,
  });
  await page.reload();
  await expect(months).toContainText("2020-04");
  await expect(months).not.toContainText("2020-03");
  await expect(page.getByText("三月欠款", { exact: false })).toHaveCount(1);
  await expect(
    page.getByText("交易明細保留最近12個月", { exact: false }),
  ).toBeVisible();
});
test("NPC 舊檔先封存後核資，跨越核資月仍可核對現金", () => {
  const { w, unknown, npc, bill } = legacyBooks();
  archiveFinance(w);
  validate(w);
  const id = unknown.id,
    old = w.finance!.accounts[id];
  expect(old.archive!.months[0].opening).toBeNull();
  const upgraded = migrate(w);
  expect(upgraded.companies[npc.id].cashKRW).toBe(9500);
  expect(unknown.cashKRW).toBeNull();
  expect(upgraded.finance).toEqual(w.finance);
  const amount = upgraded.companies[id].cashKRW!;
  expect(upgraded.npc![id].funding).toEqual({ date: w.gameDate, amount });
  expect(migrate(upgraded)).toBe(upgraded);
  const next = begin(upgraded, "day");
  postOperation(next, id, "fresh", bill, "核資後");
  runner(next)(1);
  const account = next.finance.accounts[id];
  expect(account.obligations).toEqual(old.obligations);
  const paid = account.rows.reduce((n, x) => n + x.amount, 0);
  expect(next.companies[id].cashKRW).toBe(amount - paid);
  next.gameDate = "2022-04-01";
  next.weekIndex = Math.floor(daysBetween(next.clock.start, next.gameDate) / 7);
  for (const a of Object.values(next.finance.accounts)) a.last = "2022-03-31";
  archiveFinance(next);
  expect(account.archive!.months.at(-1)).toMatchObject({
    month: "2021-03",
    opening: null,
    closing: amount - paid,
    income: 0,
    expense: paid,
  });
  validate(next);
  next.companies[id].cashKRW!++;
  expect(() => validate(next)).toThrow("現金與交易不符");
});

test("辦公室手機日曆、通知、待辦與週報導覽", async ({ page }) => {
  page.setDefaultTimeout(8000);
  const w = game(1);
  w.clock!.agenda.push({
    id: "review",
    date: w.gameDate,
    level: 2,
    title: "確認收到計畫",
    actions: ["已完成", "已拒絕"],
    deadline: "2020-01-10",
  });
  await loadMobile(page, w);
  const go = async (name: string) => {
    await page.evaluate((hash) => (location.hash = hash), href(name));
    await expect(page.locator(".pageTitle h2")).toHaveText(name);
  };
  const fits = async () =>
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  const main = page.getByRole("main");
  for (const [width, theme] of [
    [320, "dark"],
    [390, "light"],
  ] as const) {
    await page.setViewportSize({ width, height: 740 });
    await page.evaluate(
      (t) => localStorage.setItem("idol-empire.theme", t),
      theme,
    );
    await page.reload();
    await go("公司總覽");
    await expect(page.locator(".managed")).toHaveAttribute("data-theme", theme);
    await expect(main).not.toContainText("初始資金");
    await fits();
    await main.getByText("本週行事曆", { exact: true }).click();
    await expect(page.locator(".calGrid button")).toHaveCount(31);
    await fits();
    expect(
      await page
        .locator(".calGrid button")
        .evaluateAll((bs) =>
          bs.every(
            (b) =>
              b.getBoundingClientRect().width >= 44 &&
              b.getBoundingClientRect().height >= 44,
          ),
        ),
    ).toBe(true);
    await page.getByLabel("下個月").click();
    await expect(page.locator(".calGrid button")).toHaveCount(29);
    await page.getByLabel("活動類型").selectOption("財務");
    await page.getByRole("button", { name: /2020\.02\.25/ }).click();
    await main.getByRole("link", { name: "人事薪資" }).click();
    await page.getByLabel("返回上一頁").click();
    await expect(page.getByLabel("活動類型")).toHaveValue("財務");
    await expect(main).toContainText("2020.02.25");
    await main.getByText("今天", { exact: true }).click();
    await main.getByText("週檢視").click();
    await expect(main).toContainText("2020.01.05 ～ 2020.01.11");
    await page.getByLabel("下一週", { exact: true }).click();
    await expect(main).toContainText("2020.01.12 ～ 2020.01.18");
    await fits();
    await main.getByText("列表檢視").click();
    await expect(main).toContainText("人事薪資");
    await fits();
    await expect(page.locator(".datebar time")).toContainText("2020.01.05");
  }
  await go("通知中心");
  await main.getByText("未讀通知", { exact: true }).click();
  await main.getByLabel("通知分類").selectOption("待決策");
  await main.getByText("標記已讀", { exact: true }).click();
  await expect(main.locator(".message")).toHaveCount(0);
  await main.getByText("全部標記為已讀").click();
  await page.reload();
  await expect(
    page.locator(".tools").getByLabel("通知中心，0 則未讀"),
  ).toBeVisible();
  await go("待辦事項");
  await expect(main).toContainText("待處理");
  await main.getByText("確認完成").click();
  await main.locator(".taskTabs").getByText("已完成").click();
  await expect(main.locator(".taskPast").first()).toContainText("已完成");
  await page.reload();
  await main.locator(".taskTabs").getByText("已完成").click();
  await expect(main.locator(".taskPast").first()).toContainText("已完成");
  await page.getByRole("button", { name: "推進至下週日" }).click();
  await expect(page.locator(".datebar time")).toContainText("2020.01.12", {
    timeout: 15000,
  });
  await go("營運週報");
  await main.locator("summary").click();
  await expect(main).toContainText("已完成 · 確認收到計畫");
  await fits();
});
