import { test, expect } from "@playwright/test";
import { createHash } from "node:crypto";
import { generate } from "../src/engine/world";
import { validate } from "../src/engine/summary";
import { migrate } from "../src/engine/migration";
import {
  bodyView,
  figureNoise,
  refreshBodies,
  updateFigure,
  type Figure,
} from "../src/engine/physique";
import { begin, runner } from "../src/engine/time";
import { command, blockingAudition } from "../src/engine/audition";
import {
  intakeCommand,
  canInvite,
  processIntake,
  lockLead,
  seats,
  talentById,
} from "../src/engine/intake";
import { automatic } from "../src/engine/intakeSelection";
import { staffOffers } from "../src/engine/scouts";
import { project } from "../src/platform/view";
import { href } from "../src/platform/routes";
import { plusDays } from "../src/engine/calendar";
const game = (seed = 42, mode = 1) =>
  generate(
    { name: "晨星", ceo: "青", difficulty: "normal", mode, color: "#128578" },
    seed,
  );
type W = ReturnType<typeof game>;
const own = (w: W) =>
  w.intake!.reports.filter((l) => l.company === w.playerCompanyId);
function advance(w: W, mode: "day" | "week" = "day"): W {
  const d = begin(w, mode);
  runner(d)(7);
  validate(d);
  return d;
}
test("生日修正、分類緩衝、隱藏資料與舊檔補全", () => {
  const b = { kind: "height", adult: 199, curve: 2 } as const;
  expect(bodyView(b, "2002-05-05", "2020-05-04", 100).actual).toBe(100);
  expect(bodyView(b, "2002-05-05", "2020-05-05", 100)).toMatchObject({
    detail: "199 cm",
    actual: 103,
  });
  const f: Figure = {
    kind: "figure",
    index: 39.99,
    category: 1,
    build: 4,
    stability: 0,
    month: "2020-01",
  };
  const m = updateFigure(f, "2020-02");
  expect(m.index - f.index).toBeLessThanOrEqual(5.4);
  expect(m.pending).toBe(2);
  expect(m.category).toBe(1);
  expect(updateFigure(m, "2020-02")).toBe(m);
  expect(updateFigure(JSON.parse(JSON.stringify(m)), "2020-03").category).toBe(
    2,
  );
  expect(bodyView(f, "2004-05-05", "2020-05-04", 98).actual).toBe(98);
  expect(bodyView(f, "2004-05-05", "2020-05-05", 98).actual).toBe(103);
  const old = game();
  delete old.intake;
  delete old.bodies;
  old.clock!.agenda = old.clock!.agenda.filter(
    (a) => !a.id.startsWith("intake:"),
  );
  const updated = migrate(old);
  expect(updated.people).toBe(old.people);
  expect(updated.rngState).toBe(old.rngState);
  expect(migrate(structuredClone(updated)).bodies).toEqual(updated.bodies);
  expect(updated.intake!.reports).toEqual([]);
  const view = project(updated);
  for (const a of view.lists.藝人資料庫)
    if (a.company !== view.owner) expect(a.facts?.身材).toBeUndefined();
});
function february(seed = 42) {
  let w = game(seed, 3);
  for (const s of w.intake!.scouts.filter(
    (s) => s.company === w.playerCompanyId,
  ))
    w = intakeCommand(w, { op: "assign", id: s.person, paused: true });
  for (let i = 0; i < 4; i++) w = advance(w, "week");
  expect(w.gameDate).toBe("2020-02-02");
  return w;
}
test("自主報名翌日接受、同日合併、試鏡證據與期限", () => {
  let w = february();
  const applications = own(w).filter(
    (l) => l.source === "自主報名" && canInvite(w, l),
  );
  expect(applications.length).toBeGreaterThan(1);
  const ids = applications.slice(0, 2).map((l) => l.id);
  for (const l of applications) {
    const t = talentById(w, l.talent)!;
    expect(l.until).toBe("2020-02-15");
    expect(l.chance).toBe(100);
    expect(Object.values(l.estimates)).toHaveLength(
      t.creation === null ? 1 : 2,
    );
    expect(Object.values(l.estimates).every(([lo, hi]) => hi - lo === 35)).toBe(
      true,
    );
  }
  expect(() =>
    intakeCommand(w, { op: "invite", ids: [ids[0], ids[0]] }),
  ).toThrow();
  w = intakeCommand(w, { op: "invite", ids });
  w = advance(w, "week");
  expect(w.gameDate).toBe("2020-02-03");
  expect(
    w.intake!.alerts.find((x) => x.title === "試鏡邀請已接受")?.count,
  ).toBe(2);
  expect(() => begin(w, "day")).toThrow();
  w = migrate(structuredClone(w));
  for (const id of ids)
    w = intakeCommand(w, {
      op: "schedule",
      id,
      days: 1,
      personal: id === ids[0],
    });
  expect(lockLead(w)).toBeUndefined();
  w = advance(w, "week");
  const e = blockingAudition(w)!;
  expect(w.gameDate).toBe("2020-02-04");
  const id = applications[0].talent;
  expect(e.process!.entries[id].estimates).toEqual(applications[0].estimates);
  w = command(w, e.id, { type: "start", id });
  w = command(w, e.id, { type: "act", action: "歌唱表演" });
  w = command(w, e.id, { type: "decide", pass: true });
  validate(w);
  const decided = w.recruitment!.events.find((x) => x.id === e.id)!.process!;
  expect(decided.result).toBe(w.gameDate);
  expect(decided.deadline).toBe("2020-02-10");
  expect(decided.entries[id].log).toHaveProperty("歌唱表演");
  expect(
    project(w).recruitment.events.find((x) => x.id === e.id)!.candidates![0]
      .record!.log,
  ).toEqual({});
  w = command(w, e.id, { type: "invite", ids: [id], allowance: 500000 });
  w = advance(w, "week");
  expect(w.gameDate).toBe("2020-02-05");
  expect(blockingAudition(w)).toBeUndefined();
  expect(w.intake!.alerts.find((x) => x.title === "試鏡結果公布")?.count).toBe(
    1,
  );
  expect(
    w.recruitment!.events.find(
      (x) =>
        x.candidateIds?.includes(applications[1].talent) &&
        x.companyId === w.playerCompanyId,
    )?.process?.result,
  ).toBe(w.gameDate);
  expect(
    w.recruitment!.events.find((x) => x.id === e.id)!.process!.entries[id].offer
      ?.reply,
  ).toBeTruthy();
});
test("星探聘用、地區、暫停與每月首個週日", () => {
  let w = game(43);
  const initial = own(w).length;
  const offers = staffOffers(w);
  const taken = new Set(Object.values(w.people).map((p) => p.legalName));
  for (const o of offers) {
    expect(taken.has(o.legal)).toBe(false);
    taken.add(o.legal);
  }
  for (const o of offers.slice(0, 2)) {
    expect(staffOffers(w)).toContainEqual(o);
    w = intakeCommand(w, { op: "hire", id: o.id });
  }
  validate(w);
  const [s, s2] = w.intake!.scouts.filter(
    (s) => s.company === w.playerCompanyId,
  );
  expect(() =>
    intakeCommand(w, { op: "assign", id: s.person, region: s2.region }),
  ).toThrow();
  expect(() => intakeCommand(w, { op: "hire", id: offers[2].id })).toThrow();
  w = intakeCommand(w, { op: "assign", id: s.person, paused: true });
  w = intakeCommand(w, { op: "fire", id: s2.person });
  validate(w);
  const count = w.intake!.reports.length;
  processIntake(w);
  expect(w.intake!.reports.length).toBe(count);
  w.recruitment!.supervisor = 95;
  w = intakeCommand(w, {
    op: "auto",
    value: { gender: "不限", focus: "不限" },
  });
  expect(own(w).filter((l) => l.auto)).toHaveLength(0);
  for (let n = 0; n < 3; n++) w = advance(w, "week");
  for (let day = 0; day < 6; day++) w = advance(w);
  for (const t of [
    ...w.recruitment!.pool,
    ...Object.values(w.recruitment!.candidates),
  ]) {
    t.skills.fill(80, 0, 3);
    if (t.creation !== null) t.creation = 80;
  }
  w = advance(w, "week");
  expect(w.gameDate).toBe("2020-02-02");
  expect(own(w).filter((l) => l.source === "星探發掘")).toHaveLength(0);
  expect(
    own(w)
      .slice(0, initial)
      .every((l) => l.status === "已到期" || l.status === "另簽他社"),
  ).toBe(true);
  const feb = own(w).filter((l) => l.date === w.gameDate);
  expect(feb.length).toBe(2);
  expect(feb.some((l) => l.auto)).toBe(true);
  expect(feb.every((l) => l.until === "2020-02-15")).toBe(true);
  expect(
    automatic({ estimates: { 0: [70, 80] } }, "女", {
      gender: "不限",
      focus: "Dance",
    }),
  ).toBe(false);
  w = advance(w);
  expect(lockLead(w)).toBeUndefined();
  expect(
    own(w)
      .filter((l) => l.auto)
      .every((l) => l.status === "已安排"),
  ).toBe(true);
});
test("390px 星探發掘及自主報名實際渲染", async ({ page }, info) => {
  const world = february();
  const file = {
    format: "idol-empire/save",
    version: 1,
    gameVersion: "0.2.1.3",
    schemaVersion: 1,
    name: "招募",
    world,
    exportedAt: new Date().toISOString(),
    checksum: createHash("sha256").update(JSON.stringify(world)).digest("hex"),
  };
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./");
  await page.locator("input[type=file]").setInputFiles({
    name: "channel.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(file)),
  });
  await page.getByRole("button", { name: "讀取存檔" }).click();
  await page.locator(".datebar").waitFor();
  for (const theme of ["light", "dark"]) {
    await page.evaluate(
      (t) => localStorage.setItem("idol-empire.theme", t),
      theme,
    );
    await page.reload();
    await expect(page.locator(".managed")).toHaveAttribute("data-theme", theme);
    const dialog = page.getByRole("dialog", { name: "新星探報告" });
    if (await dialog.count()) await dialog.getByText("稍後處理").click();
    for (const channel of ["星探發掘", "自主報名"]) {
      await page.evaluate(
        (h) => (location.hash = h),
        href("人才招募/" + channel),
      );
      await expect(page.locator(".pageTitle h2")).toHaveText(channel);
      if (channel === "星探發掘")
        await page.getByRole("button", { name: "星探管理" }).click();
      else await page.locator(".intake article input").first().check();
      await expect(page.locator(".intake article").first()).toBeVisible();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(390);
      expect(
        await page
          .locator(".intake article button")
          .evaluateAll((ns) =>
            ns.every(
              (n) => n.scrollWidth <= n.clientWidth && n.clientHeight >= 42,
            ),
          ),
      ).toBe(true);
      await page.screenshot({
        path: info.outputPath(theme + channel + ".png"),
      });
    }
  }
});
test("十個固定種子開局及身材一年變化、共享名額", () => {
  test.setTimeout(75000);
  const stats = [0, 0, 0, 0, 0],
    after = stats.slice();
  const volumes = [0, 0],
    reports = [0, 0],
    quality = [0, 0],
    sample = [0, 0];
  let men = 0;
  for (let seed = 41; seed <= 50; seed++) {
    const group = seed % 2;
    const w = game(seed, group ? 4 : 1);
    validate(w);
    for (const [id, b] of Object.entries(w.bodies!)) {
      if (b.kind === "height") {
        men++;
        if (
          b.adult > 199 ||
          (w.people[id as keyof W["people"]]?.debutOn && b.adult < 165)
        )
          throw Error("height");
      } else {
        stats[b.category]++;
        let f = b;
        for (let m = 1; m <= 12; m++)
          f = updateFigure(
            f,
            "2021-" + String(m).padStart(2, "0"),
            undefined,
            figureNoise(seed, id, "2021-" + String(m).padStart(2, "0")),
          );
        after[f.category]++;
      }
    }
    const monthly = {
      ...w,
      gameDate: "2020-02-02",
      clock: structuredClone(w.clock),
      intake: { ...w.intake!, scouts: [] },
    };
    processIntake(monthly);
    const head = own(monthly).filter((l) => l.source === "自主報名");
    volumes[group] += head.length;
    expect(own(w)).toHaveLength(0);
    if (head.length) {
      const l = head[0];
      const a = monthly.intake!.reports;
      const original = a.length;
      for (const company of ["company-1", "company-2", "company-3"] as const)
        a.push({ ...l, company, status: "待安排" });
      expect(seats(monthly, l.talent).size).toBeGreaterThanOrEqual(3);
      expect(canInvite(monthly, l)).toBe(false);
      a.length = original;
    }
    for (const ability of [20, 95]) {
      const i = Number(ability === 95);
      const d = {
        ...w,
        gameDate: "2020-01-12",
        intake: {
          ...w.intake!,
          last: undefined,
          reports: [],
          scouts: [
            {
              person: "person-1" as const,
              ability,
              region: "國內" as const,
              gender: "不限" as const,
              paused: false,
              company: w.playerCompanyId,
            },
          ],
        },
        clock: structuredClone(w.clock!),
      };
      processIntake(d);
      const l = own(d).find((l) => l.source === "星探發掘");
      if (l) {
        expect(l.until).toBe("2020-01-18");
        reports[i]++;
        const t = talentById(d, l.talent)!;
        quality[i] += t.skills.slice(0, 4).reduce((a, b) => a + b, 0) / 4;
        const dropped = intakeCommand(d, { op: "drop", ids: [l.id] });
        expect(own(dropped).find((x) => x.id === l.id)?.coolUntil).toBe(
          plusDays(d.gameDate, 90),
        );
      }
      const apps = head;
      if (i === 0)
        for (const a of apps)
          sample[group] += Math.max(
            ...talentById(d, a.talent)!.skills.slice(0, 3),
          );
    }
  }
  console.log({ men, stats, after, volumes, reports, quality, sample });
  expect(men).toBeGreaterThan(0);
  expect(reports[1]).toBeGreaterThanOrEqual(reports[0]);
});

test("同日競爭邀約只簽一次，其他流程終止且身分不重抽", () => {
  let w = february(43);
  const lead = own(w).find((l) => l.source === "自主報名" && canInvite(w, l))!;
  const id = lead.talent;
  const t = talentById(w, id)!;
  t.support = 4;
  w = advance(intakeCommand(w, { op: "invite", ids: [lead.id] }));
  w = intakeCommand(w, {
    op: "schedule",
    id: lead.id,
    days: 1,
    personal: true,
  });
  w = advance(w);
  const key = blockingAudition(w)!.id;
  w = command(w, key, { type: "start", id });
  w = advance(command(w, key, { type: "decide", pass: true }));
  w = command(w, key, { type: "invite", ids: [id], allowance: 500000 });
  const event = w.recruitment!.events.find((x) => x.id === key)!;
  event.process!.entries[id].interest![1] = 100;
  // Mirror a concurrent offer, preserving separate employer, agenda and lead IDs.
  const rival = structuredClone(event);
  const copy = structuredClone(own(w).find((l) => l.id === lead.id)!);
  copy.id = "lead-" + ++w.intake!.serial;
  copy.company = rival.companyId = "company-1";
  copy.event = rival.id = "direct:company-1:" + copy.id;
  rival.process!.entries[id].offer!.id = rival.id + ":offer:" + id;
  w.intake!.reports.push(copy);
  w.recruitment!.events.push(rival);
  for (const a of w.clock!.agenda.filter((a) => a.id.startsWith(key + ":")))
    w.clock!.agenda.push({
      ...a,
      id: a.id.replace(key, rival.id),
      companyId: copy.company,
    });
  const next = advance(w);
  expect(
    Object.values(next.contracts).filter((c) => c.personId === id),
  ).toHaveLength(1);
  expect(next.people[id].legalName).toBe(t.legal);
  expect(next.bodies![id]).toEqual(w.bodies![id]);
  expect(
    next.recruitment!.events.find((e) => e.id === rival.id)?.process?.entries[
      id
    ].lost,
  ).toBe(next.gameDate);
  expect(migrate(structuredClone(next)).intake).toEqual(next.intake);
});

test("自主報名按批通知、待辦及讀檔去重", () => {
  const w = february();
  const batch = own(w).filter((l) => l.source === "自主報名");
  expect(batch.length).toBeGreaterThan(1);
  const key = "intake:自主報名:batch:" + w.gameDate;
  const check = (d: W, status: string) => {
    const v = project(d);
    expect(v.messages.filter((n) => n.id === "agenda:" + key)).toMatchObject([
      {
        title: `收到 ${batch.length} 份自主報名`,
        level: 3,
        page: "人才招募/自主報名/報名資料/" + w.gameDate,
      },
    ]);
    expect(v.tasks.filter((t) => t.id === key)).toMatchObject([{ status }]);
    expect(lockLead(d)).toBeUndefined();
    expect(d.intake!.alerts.some((a) => a.page === "自主報名")).toBe(false);
  };
  check(w, "待處理");
  const restored = migrate(structuredClone(w));
  processIntake(restored);
  check(restored, "待處理");
  expect(restored.intake!.alerts).toEqual(w.intake!.alerts);
  check(
    intakeCommand(restored, { op: "drop", ids: batch.map((l) => l.id) }),
    "已完成",
  );
  const expired = advance(advance(w, "week"), "week");
  expect(expired.gameDate).toBe("2020-02-16");
  check(expired, "已完成");
  const empty = project(game(42, 1));
  expect(empty.tasks.some((t) => t.id === key)).toBe(false);
  expect(empty.messages.some((n) => n.id === "agenda:" + key)).toBe(false);
});
test("身材每月獨立雙向波動、限幅及12與36月比較", () => {
  const stats = Array.from({ length: 2 }, () =>
    [12, 36].map((month) => ({ month, bands: [0, 0, 0, 0, 0], changes: 0 })),
  );
  let sum = 0,
    n = 0,
    positive = 0;
  for (const seed of [41, 42, 43]) {
    const w = game(seed);
    const copy = migrate(structuredClone(w));
    w.gameDate = copy.gameDate = "2020-02-01";
    refreshBodies(copy, true);
    const first = structuredClone(copy.bodies);
    refreshBodies(copy, true);
    expect(copy.bodies).toEqual(first);
    for (const [id, b] of Object.entries(w.bodies!)) {
      if (b.kind !== "figure") continue;
      let pair = [b, b];
      for (let m = 1; m <= 36; m++) {
        const month = new Date(Date.UTC(2020, m, 1)).toISOString().slice(0, 7);
        const noise = figureNoise(seed, id, month);
        sum += noise;
        n++;
        if (noise > 0) positive++;
        pair = pair.map((f, i) => {
          const next = updateFigure(f, month, undefined, i ? noise : 0);
          if (
            i &&
            m === 1 &&
            JSON.stringify(first![id]) !== JSON.stringify(next)
          )
            throw Error("monthly integration");
          if (
            Math.abs(next.index - f.index) >
            [5.4, 4.2, 3, 1.8, 0.9][f.stability] + 1e-9
          )
            throw Error("monthly cap");
          if (next.category !== f.category && next.category !== f.pending)
            throw Error("confirmation");
          for (const s of stats[i]) {
            if (m <= s.month && next.category !== f.category) s.changes++;
            if (m === s.month) s.bands[next.category]++;
          }
          return next;
        });
      }
    }
  }
  console.log(JSON.stringify({ stats, mean: sum / n, positive: positive / n }));
  expect(Math.abs(sum / n)).toBeLessThan(0.005);
  expect(positive / n).toBeGreaterThan(0.45);
  expect(positive / n).toBeLessThan(0.55);
});

test("開局不收自主報名，翌週日玩家與 NPC 首次發掘且重讀不重複", () => {
  const w = game(43, 4);
  const reports = (d: W) =>
    d.intake!.reports.filter((l) => l.source === "星探發掘");
  expect(w.gameDate).toBe("2020-01-05");
  expect(w.intake!.reports).toHaveLength(0);
  expect(reports(w)).toHaveLength(0);
  expect(w.intake!.alerts).toHaveLength(0);
  const reload = (d: W) => {
    const copy = migrate(JSON.parse(JSON.stringify(d)));
    processIntake(copy);
    expect(copy.intake).toEqual(d.intake);
    expect(copy.clock!.agenda).toEqual(d.clock!.agenda);
    return copy;
  };
  let next = reload(w);
  for (let i = 0; i < 6; i++) {
    next = advance(next);
    expect(reports(next)).toHaveLength(0);
  }
  next = advance(next);
  expect(next.gameDate).toBe("2020-01-12");
  expect(reports(next).every((l) => l.date === next.gameDate)).toBe(true);
  expect(reports(next).some((l) => l.company === w.playerCompanyId)).toBe(true);
  expect(reports(next).some((l) => l.company !== w.playerCompanyId)).toBe(true);
  expect(
    next.intake!.alerts.filter((a) => a.title === "新星探報告"),
  ).toHaveLength(1);
  const restored = reload(next);
  const seen = intakeCommand(restored, { op: "seen" });
  expect(reports(reload(seen))).toEqual(reports(next));
});

import { discovery, fallback, scouting } from "../src/engine/intakeSelection";
import { draw } from "../src/engine/audition";
import { talentLooks } from "../src/engine/physique";
import { staffing, scoutSalary } from "../src/engine/scouts";
import { monthlyCost } from "../src/engine/finance";
import { toastable } from "../src/platform/NoticeToast";

test("發掘只採現場分數，空檔不得向上或突破門檻", () => {
  for (const street of [true, false]) {
    const limits = street ? [70, 75, 80, 90] : [60, 65, 75, 85];
    limits.forEach((v, i) => {
      const looks = street
        ? Math.max(80, v)
        : (v * 100 - 35 * 80 - 20 * 60 - 15 * 60) / 30;
      const charm = street ? (v * 100 - 70 * looks) / 30 : 60;
      expect(discovery(street, looks, charm, 60, 80).grade).toBe(i);
      expect(discovery(street, looks, charm - 0.01, 60, 80).grade).toBe(i - 1);
    });
  }
  for (const [looks, charm, grade] of [
    [74, 100, -1],
    [74.99, 100, -1],
    [75, 60, -1],
    [79, 100, -1],
    [79.99, 100, -1],
    [80, 50, 0],
    [80, 40, -1],
    [75, 50, -1],
    [90, 30, 0],
  ])
    expect(discovery(true, looks, charm, 0, 0).grade).toBe(grade);
  expect(discovery(true, 80, 60, 0, 0)).toEqual(
    discovery(true, 80, 60, 99, 99),
  );
  expect(discovery(false, 70, 65, 42.5, 95)).toEqual({ score: 72.5, grade: 1 });
  expect(
    discovery(false, 70, 65, (82 + 76 + 40 + 40) / 4, 76).grade,
  ).toBeGreaterThanOrEqual(0);
  expect(discovery(false, 100, 100, 93.5, 74).grade).toBe(-1);
  expect(discovery(false, 100, 100, 90, 75).grade).toBeGreaterThanOrEqual(0);
  expect(discovery(false, 20, 20, 30, 75).grade).toBe(-1);
  expect(fallback([[], [1], [], []], 3)).toBe(1);
  expect(fallback([[], [1], [], []], 0)).toBe(-1);
});
test("十個固定世界的員工合約、有效外貌與兩地同步發掘", () => {
  const samples: Record<string, number[]> = {};
  let rawLow = 0,
    specialists = 0,
    notTop = 0;
  const surnames: string[] = [];
  const traineeMeans: number[] = [];
  const poolMeans: number[] = [];
  const employees = new Map<string, Set<string>>();

  for (let seed = 41; seed <= 50; seed++) {
    const mode = seed % 5;
    let w = game(seed, mode);
    const player = w.playerCompanyId;
    if (mode === 4) expect(staffing(w, player).range).toEqual([70, 95]);
    const all = w.intake!.scouts;
    expect(all.filter((s) => s.company === player)).toHaveLength(
      [0, 0, 1, 1, 2][mode],
    );
    for (const company of Object.values(w.companies)) {
      const { count, range } = staffing(w, company.id);
      const team = all.filter((s) => s.company === company.id);
      if (
        team.length !== count ||
        team.some(
          (s, i) =>
            s.region !== (i ? "海外" : "國內") ||
            s.paused ||
            s.ability < range[0] ||
            s.ability > range[1],
        )
      )
        throw Error("初始配置");
    }
    const contracts = Object.values(w.contracts);
    for (const s of all) {
      const contract = contracts.find((c) => c.personId === s.person)!;
      if (
        contract.salaryKRW !== 1500000 + s.ability * 10000 ||
        w.people[s.person].identity?.nationality !== "韓國"
      )
        throw Error("星探合約");
    }
    const first = all[0],
      c = contracts.find((x) => x.personId === first.person)!;
    const co = w.companies[c.companyId];
    const amount = monthlyCost(w, co, [c]);
    c.salaryKRW = 1;
    const fixed = migrate(w);
    expect(monthlyCost(fixed, co, [fixed.contracts[c.id]])).toBe(amount);
    expect(amount - monthlyCost(w, co, [c])).toBe(
      scoutSalary(first.ability) - 1,
    );
    expect(fixed.finance).toEqual(w.finance);
    w = fixed;
    for (const g of Object.values(w.groups)) {
      if (g.brand?.gender !== "女" || g.brand.disbandedOn) continue;
      for (const key of g.membershipIds) {
        const p = w.people[w.memberships[key].personId],
          raw = p.profile!.skills[4];
        if (bodyView(w.bodies![p.id], p.birthDate, w.gameDate, raw).actual < 75)
          throw Error("有效外貌");
        if (raw < 75) rawLow++;
      }
    }
    for (const c of Object.values(w.contracts)) {
      if (c.kind !== "staff") continue;
      const names = employees.get(c.companyId) ?? new Set<string>();
      names.add(w.people[c.personId].legalName[0]);
      employees.set(c.companyId, names);
    }
    if (mode === 4)
      for (const t of w.recruitment!.pool)
        poolMeans.push(t.skills.slice(0, 4).reduce((a, b) => a + b) / 4);
    const offers = staffOffers(w);
    for (const month of ["2020-01-05", "2020-02-02", "2020-03-01"])
      for (const o of staffOffers({ ...w, gameDate: month }))
        surnames.push(o.legal[0]);
    if (mode === 4)
      for (const c of Object.values(w.contracts))
        if (c.companyId === player && c.kind === "trainee")
          traineeMeans.push(
            w.people[c.personId]
              .profile!.skills.slice(0, 4)
              .reduce((a, b) => a + b) / 4,
          );
    for (const o of offers.slice(
      0,
      2 - all.filter((s) => s.company === player).length,
    ))
      w = intakeCommand(w, { op: "hire", id: o.id });
    for (const s of w.intake!.scouts.filter((s) => s.company === player))
      w = intakeCommand(w, {
        op: "assign",
        id: s.person,
        gender: s.region === "國內" ? "男" : "女",
      });
    const copy = migrate(JSON.parse(JSON.stringify(w)));
    expect(copy.intake!.scouts).toEqual(w.intake!.scouts);
    copy.gameDate = "2020-01-12";
    processIntake(copy);
    for (const s of copy.intake!.scouts) {
      const i = [40, 60, 80, 90, 101].findIndex((x) => s.ability < x);
      const sample = (samples[i] ??= Array(11).fill(0));
      sample[0]++;
      const rng = draw(copy, s.company + copy.gameDate + s.person);
      const l = copy.intake!.reports.find((l) => l.discovery?.id === s.person);
      if (rng(1, 100) > scouting[i][0]) {
        if (l) throw Error("未通過成功率");
        continue;
      }
      const street = rng(0, 1) === 0;
      if (!l) {
        sample[street ? 1 : 2]++;
        continue;
      }
      const t = talentById(copy, l.talent)!;
      if (
        (t.residence === "韓國") !== (s.region === "國內") ||
        (s.gender !== "不限" && s.gender !== t.identity.gender)
      )
        throw Error("地區性別");
      const k = ["聲樂|歌唱", "舞蹈", "Rap|饒舌"].findIndex((re) =>
        new RegExp(re).test(l.discovery!.place),
      );
      if (!street) {
        expect(k).toBeGreaterThanOrEqual(0);
        expect(t.skills[k]).toBeGreaterThanOrEqual(75);
        if (Math.min(...t.skills.slice(0, 4)) <= t.skills[k] - 30)
          specialists++;
        if (Math.max(...t.skills.slice(0, 4)) > t.skills[k]) notTop++;
      }
      const { grade } = discovery(
        street,
        talentLooks(copy, t).actual,
        t.skills[5],
        t.skills.slice(0, 4).reduce((a, b) => a + b) / 4,
        t.skills[k] ?? 0,
      );
      if (grade < 0 || street !== (l.method === "街頭發掘"))
        throw Error("門檻");
      sample[(street ? 3 : 7) + grade]++;
    }
  }
  console.log(
    "能力檔：總判定、街/專缺人、街頭四級、專業四級",
    JSON.stringify(samples),
    rawLow,
  );
  const mean = (values: number[]) =>
    values.reduce((a, b) => a + b) / values.length;
  expect(mean(traineeMeans)).toBeGreaterThan(mean(poolMeans));
  expect(
    [...employees.values()].filter((set) => set.size > 1).length,
  ).toBeGreaterThan(1);
  console.log({
    poolMean: mean(poolMeans),
    specialists,
    notTop,
    common: surnames.filter((x) => "金李朴".includes(x)).length,
    total: surnames.length,
    traineeMean: traineeMeans.reduce((a, b) => a + b) / traineeMeans.length,
  });
  expect(new Set(surnames).size).toBeGreaterThan(10);
  expect(rawLow).toBeGreaterThan(0);
});
test("拒試回覆固定保存，重要提示排除已有結果彈窗", () => {
  const w = february();
  const l = own(w)[0];
  l.source = "星探發掘";
  l.until = plusDays(l.date, 6);
  l.chance = 0;
  const next = advance(intakeCommand(w, { op: "invite", ids: [l.id] }));
  const report = own(next)[0];
  expect(report.refusal).toBeTruthy();
  const notice = project(next).messages.find((m) =>
    m.title.includes(report.refusal!),
  )!;
  expect(toastable(notice)).toBe(true);
  expect(
    toastable({ ...notice, id: "agenda:direct:company-0:lead-1:result" }),
  ).toBe(false);
  expect(migrate(structuredClone(next)).intake).toEqual(next.intake);
});

test("手機報名全選與半選、安排日期及原分頁完成試鏡和邀約", async ({ page }) => {
  const world = february();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./");
  const file = {
    format: "idol-empire/save",
    version: 1,
    gameVersion: "0.2.1.3",
    schemaVersion: 1,
    name: "試鏡",
    world,
    exportedAt: new Date().toISOString(),
    checksum: createHash("sha256").update(JSON.stringify(world)).digest("hex"),
  };
  await page.locator("input[type=file]").setInputFiles({
    name: "lead.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(file)),
  });
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button("讀取存檔").click();
  await page.locator(".datebar").waitFor();
  await expect(page.locator(".noticeToast")).toHaveCount(0);
  await page.evaluate((h) => (location.hash = h), href("人才招募/自主報名"));
  await expect(page.getByLabel("報名排序").locator("option")).toHaveText([
    "年齡",
    "外貌",
  ]);
  await expect(page.getByLabel("報名排序")).toHaveValue("年齡");
  const all = page.locator(".leadCheck input").first();
  const first = page.locator(".intake article").first();
  await first.locator("input").check();
  await expect(all).toHaveJSProperty("indeterminate", true);
  await all.check();
  await expect(page.locator(".intake article input:checked")).toHaveCount(
    own(world).length,
  );
  await all.uncheck();
  await expect(page.locator(".intake article input:checked")).toHaveCount(0);
  await first.locator("summary").click();
  await expect(first).toContainText("自我介紹");
  await expect(first.locator(".leadWork").first()).toBeVisible();
  await first.getByText("邀請試鏡", { exact: true }).click();
  await button("推進一日").click();
  await page.locator("dialog").getByText("安排試鏡", { exact: true }).click();
  await expect(button("交由部門")).toBeEnabled();
  await button("親自試鏡").click();
  await page.locator(".leadWeek button").first().click();
  await button("確認日期").click();
  await expect(first).toContainText("已安排試鏡");
  await button("推進一日").click();
  await page.locator("dialog").getByText("前往試鏡").click();
  await button("開始試鏡").click();
  await button("通過試鏡").click();
  await button("確定通過").click();
  await button("邀請簽約").click();
  await expect(first).toContainText("待簽約決策");
  await expect(button("發出簽約邀約")).toBeEnabled();
  await button("發出簽約邀約").click();
  await expect(first).toContainText("等待簽約回覆");
  await button("推進一日").click();
  await button("查看詳細結果").click();
  await expect(first).toContainText(/正式簽約|拒絕簽約/);
  await expect(page.locator(".intake")).toBeVisible();
});

import { streetEligible, trialChance } from "../src/engine/intakeSelection";
import { closeRivals } from "../src/engine/intake";
test("街頭資格邊界、星探意願曲線", () => {
  const w = game();
  const t = w.recruitment!.pool[0];
  t.birth = "2008-01-05";
  w.bodies![t.id] = {
    kind: "figure",
    category: 4,
    index: 0,
    build: 1,
    stability: 1,
    month: "2020-01",
  };
  expect(streetEligible(w, t)).toBe(false);
  w.bodies![t.id] = { kind: "height", adult: 169, curve: 0 };
  t.birth = "2002-01-06";
  expect(streetEligible(w, t)).toBe(true);
  t.birth = "2002-01-05";
  expect(streetEligible(w, t)).toBe(false);
  w.bodies![t.id] = { kind: "height", adult: 170, curve: 0 };
  expect(streetEligible(w, t)).toBe(true);
  expect([0, 45, 55, 65, 100].map(trialChance)).toEqual([5, 55, 70.5, 86, 98]);
});
test("不指定日期委派、期限清除及他社通知定位", () => {
  let w = february();
  const l = own(w)[0];
  const deadline = (x: W) =>
    project(x)
      .calendar(l.until, l.until)
      .filter((a) => a.category === "決策期限" && a.page?.includes("自主報名"));
  expect(deadline(w)).toHaveLength(1);
  w = intakeCommand(w, { op: "invite", ids: own(w).map((x) => x.id) });
  expect(deadline(w)).toHaveLength(0);
  w = advance(w);
  for (const r of own(w))
    w = intakeCommand(w, { op: "schedule", personal: false, id: r.id });
  expect(lockLead(w)).toBeUndefined();
  const event = w.recruitment!.events.find(
    (x) =>
      x.candidateIds?.includes(l.talent) && x.companyId === w.playerCompanyId,
  )!;
  const d = event.process!.days![0].date;
  expect(d > w.gameDate && d <= plusDays(w.gameDate, 7)).toBe(true);
  validate(w);
  // Simulate ownership changing before this trial, without generating another world.
  Object.assign(w.people, { [l.talent]: Object.values(w.people)[0] });
  closeRivals(w);
  const msg = project(w).messages.find((x) =>
    x.title.includes("已與其他公司簽約"),
  );
  expect(msg?.page).toBe("人才招募/" + event.id + "/lost-" + l.talent);
});

import { appeal } from "../src/engine/intakeSelection";
test("首週星探實例反應共用意願，舊報告維持原機率", () => {
  const w = advance(game(43, 4), "week");
  const reports = w.intake!.reports.filter((l) => l.discovery);
  expect(reports.length).toBeGreaterThan(0);
  let before = 0,
    after = 0;
  for (const l of reports) {
    const t = talentById(w, l.talent)!;
    const scout = w.intake!.scouts.find((s) => s.person === l.discovery!.id)!;
    const score =
      0.4 * draw(w, t.id + "/idol")(0, 100) +
      0.25 * appeal(w, l.company).reputation +
      0.15 * t.support * 25 +
      0.1 * draw(w, l.company + t.id + "/preference")(0, 100) +
      0.1 * scout.ability;
    expect(l.chance).toBeCloseTo(trialChance(score));
    expect(l.reaction).toMatch(
      score >= 65 ? /很想|很感興趣/ : score >= 45 ? /先了解|聽聽/ : /猶豫|把握/,
    );
    before += score;
    after += l.chance;
  }
  console.log(
    "Reports / old / new",
    reports.length,
    before / reports.length,
    after / reports.length,
  );
  reports[0].chance = 33;
  expect(migrate(structuredClone(w)).intake).toEqual(w.intake);
});

test("自主報名最後一天只提示一次，逐日與跨週不中斷", () => {
  const base = advance(february(), "week");
  const due = own(base).filter(
    (l) => l.source === "自主報名" && l.status === "待處理",
  );
  expect(due.length).toBeGreaterThan(0);
  const alerts = (w: W) =>
    project(w).messages.filter((n) =>
      n.id.startsWith("agenda:intake:自主報名:ending:"),
    );
  const week = advance(base, "week");
  expect(week.gameDate).toBe("2020-02-16");
  expect(alerts(week)).toMatchObject([
    {
      date: "2020-02-15",
      level: 3,
      title: `自主報名將於今日到期，尚有 ${due.length} 位報名者未處理。`,
    },
  ]);
  expect(toastable(alerts(week)[0])).toBe(true);
  let day = base;
  for (let i = 0; i < 6; i++) day = advance(day);
  expect(day.gameDate).toBe("2020-02-15");
  processIntake(day);
  expect(alerts(migrate(structuredClone(day)))).toEqual(alerts(week));
  const dropped = intakeCommand(base, {
    op: "drop",
    ids: due.map((l) => l.id),
  });
  expect(alerts(advance(dropped, "week"))).toHaveLength(0);
});

test("星探捷徑直接試鏡並於當日顯示結果及簽約入口", async ({ page }) => {
  let world = advance(game(43, 4), "week");
  const l = own(world).find((a) => a.discovery && canInvite(world, a))!;
  l.chance = 100;
  world = advance(intakeCommand(world, { op: "invite", ids: [l.id] }));
  while (world.intake!.alerts.length)
    world = intakeCommand(world, { op: "seen" });
  world = advance(
    intakeCommand(world, { op: "schedule", id: l.id, days: 1, personal: true }),
  );
  const e = blockingAudition(world)!;
  const failed = command(
    command(world, e.id, { type: "start", id: l.talent }),
    e.id,
    { type: "decide", pass: false },
  );
  expect(failed.intake!.alerts).toMatchObject([{ title: "星探試鏡結果公布" }]);
  expect(world.intake!.alerts).toHaveLength(0);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./");
  const file = {
    format: "idol-empire/save",
    version: 1,
    gameVersion: "0.2.1.3",
    schemaVersion: 1,
    name: "星探",
    world,
    exportedAt: new Date().toISOString(),
    checksum: createHash("sha256").update(JSON.stringify(world)).digest("hex"),
  };
  await page.locator("input[type=file]").setInputFiles({
    name: "scout.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(file)),
  });
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click({ timeout: 8000 });
  await click("讀取存檔");
  await click("前往試鏡");
  const pass = page.getByRole("button", { name: "通過試鏡", exact: true });
  await expect(pass).toBeVisible();
  expect((await pass.boundingBox())!.x).toBeGreaterThan(
    (await page
      .getByRole("button", { name: "未通過試鏡", exact: true })
      .boundingBox())!.x,
  );
  await click("通過試鏡");
  await click("確定通過");
  await expect(
    page.getByRole("dialog", { name: "星探試鏡結果公布" }),
  ).toContainText("通過 1 位");
  await click("邀請簽約");
  await expect(
    page.getByRole("button", { name: "發出簽約邀約" }),
  ).toBeEnabled();
  await expect(page.getByRole("button", { name: "推進一日" })).toBeEnabled();
});

test("街頭看修正後外貌，男女加扣分標示與專業門檻獨立", () => {
  const figure = {
    kind: "figure",
    index: 35,
    category: 1,
    build: 4,
    stability: 0,
    month: "2020-01",
  } as const;
  const height = { kind: "height", adult: 190, curve: 2 } as const;
  for (const [body, raw, text, actual] of [
    [figure, 75, "75（身材額外+5）", 80],
    [{ ...figure, category: 3 }, 84, "84（身材額外−5）", 79],
    [height, 75, "75（身高額外+5）", 80],
    [{ ...height, adult: 172 }, 83, "83（身高額外−4）", 79],
    [{ ...height, adult: 176 }, 80, 80, 80],
    [{ ...figure, category: 2 }, 79, 79, 79],
  ] as const) {
    const v = bodyView(body, "2001-01-01", "2020-01-05", raw);
    expect(v).toMatchObject({ actual, text });
    expect(discovery(true, v.actual, 100, 100, 100).grade >= 0).toBe(
      actual >= 80,
    );
  }
});
