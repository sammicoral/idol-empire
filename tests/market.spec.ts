import { resolveSigning } from "../src/engine/signingDeadline";
import { test, expect } from "@playwright/test";
import { generate } from "../src/engine/world";
import { migrate } from "../src/engine/migration";
import { validate } from "../src/engine/summary";
import { age, plusMonths, plusDays } from "../src/engine/calendar";
import {
  midpoint,
  experience,
  exits,
  contact,
  availableMarket,
  marketWeek,
  marketDay,
  protectedTrial,
  cooldown,
  marketChannel,
  rankOffers,
  retireTrainees,
} from "../src/engine/market";
import {
  ownedInsight,
  pairPotential,
  releaseTrainee,
  trainedSkill,
} from "../src/engine/recruitment";
import { intakeCommand } from "../src/engine/intake";
import { intakeView } from "../src/platform/intakeView";
import { begin, runner } from "../src/engine/time";
import {
  progress,
  draw,
  nervesFactor,
  guardianRefusal,
  command,
} from "../src/engine/audition";
import { createHash } from "node:crypto";
import { href } from "../src/platform/routes";
const game = (seed = 42) =>
  generate(
    {
      name: "晨星",
      ceo: "青",
      mode: 1,
      difficulty: "normal",
      color: "#128578",
    },
    seed,
  );
type W = ReturnType<typeof game>;
function day(w: W) {
  const d = begin(w, "day");
  runner(d)(1);
  validate(d);
  return d as W;
}
const entries = (w: W) => w.recruitment!.market!.entries;
const ids = (w: W) => Object.keys(entries(w));
const leads = (w: W) =>
  w.intake!.reports.filter((l) => l.source === marketChannel);
test("自由市場固定種子履歷、年齡、能力與實際分布", () => {
  const sizes: number[] = [],
    ages = Array(8).fill(0),
    quality = Array(5).fill(0),
    reasons = Array(5).fill(0),
    senior = Array(5).fill(0),
    duration = Array(5).fill(0),
    strength = Array(5).fill(0),
    groups: number[][] = Array.from({ length: 7 }, () => []);
  let multi = 0;
  for (let seed = 41; seed <= 70; seed++) {
    const w = game(seed);
    validate(w);
    const size = ids(w).length;
    sizes.push(size);
    expect(size >= 30 && size <= 50).toBe(true);
    for (const [id, l] of Object.entries(entries(w))) {
      const t = w.recruitment!.candidates[id],
        n = experience(l),
        years = age(t.birth, w.gameDate);
      if (years < 12 || years >= 20 || n < 1) throw Error("年齡或資歷不符");
      if (t.creation !== null && t.creation < 50) throw Error("創作資格異常");
      if (l.history.length > 1) multi++;
      ages[years - 12]++;
      quality[l.quality!]++;
      const avg = t.skills.slice(0, 4).reduce((a, b) => a + b / 4, 0);
      groups[[6, 12, 24, 36, 48, 60, Infinity].findIndex((b) => n < b)].push(
        avg,
      );
      const reason = exits.indexOf(l.history.at(-1)!.reason);
      if (n >= 36) senior[reason]++;
      duration[reason] += n;
      strength[reason] += avg;
      for (const [i, p] of l.history.entries()) {
        if (
          p.start < w.companies[p.company].foundedOn ||
          age(t.birth, p.start) < 12 ||
          p.end > w.gameDate ||
          p.start >= p.end ||
          (i && l.history[i - 1].end > p.start) ||
          (p.reason === exits[3] && plusMonths(p.start, 36) !== p.end)
        )
          throw Error(JSON.stringify(p));
        if (i === l.history.length - 1) reasons[exits.indexOf(p.reason)]++;
      }
    }
  }
  expect(reasons[4]).toBe(0);
  expect(multi).toBeGreaterThan(0);
  expect(senior[3]).toBe(reasons[3]);
  for (const count of senior.slice(0, 4)) expect(count).toBeGreaterThan(0);
  expect(duration[1] / reasons[1]).toBeGreaterThan(duration[0] / reasons[0]);
  expect(strength[1] / reasons[1]).toBeGreaterThan(strength[0] / reasons[0]);
  const targets = [
    [48, 60],
    [57, 67],
    [65, 75],
    [71, 81],
    [76, 86],
    [79, 89],
    [81, 91],
  ];
  groups.forEach((values, i) => {
    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    expect(mean).toBeGreaterThanOrEqual(targets[i][0]);
    expect(mean).toBeLessThanOrEqual(targets[i][1]);
  });
  console.log(
    JSON.stringify({
      sizes,
      ages,
      quality,
      reasons,
      senior,
      duration,
      strength,
      multi,
      tenure: groups.map((g) => [
        g.length,
        +(g.reduce((a, b) => a + b, 0) / g.length).toFixed(2),
      ]),
    }),
  );
});
test("舊檔僅初始化一次，投影與他社接觸隔離，舊主管設定失效", () => {
  const w = game();
  for (const id of ids(w)) {
    delete w.recruitment!.candidates[id];
    delete w.bodies![id];
  }
  delete w.recruitment!.market;
  const next = migrate(w);
  expect(migrate(structuredClone(next)).recruitment!.market).toEqual(
    next.recruitment!.market,
  );
  const before = intakeView(next).market;
  const female = before.find((x) => x.gender === "女")!;
  expect(female).not.toHaveProperty("height");
  expect(female.body).toMatch(/^(過輕|苗條|適中|微肉|肥胖)$/);
  const male = before.find((x) => x.gender === "男")!;
  expect(male.body).toBe(male.height + " cm");
  expect(JSON.stringify(entries(next))).not.toContain("femaleHeight");
  const legacy = structuredClone(next);
  Object.assign(entries(legacy)[female.id], { femaleHeight: 168 });
  const clean = migrate(legacy);
  expect(entries(legacy)[female.id]).toHaveProperty("femaleHeight", 168);
  expect(entries(clean)).toEqual(entries(next));
  expect(clean.bodies).toEqual(next.bodies);
  expect(intakeView(migrate(clean)).market).toEqual(before);
  contact(next, ids(next)[0], "company-1", true);
  expect(intakeView(next).market).toEqual(before);
  expect(JSON.stringify(before)).not.toMatch(
    /potentials|skills|support|quality|chance|health|drive|coreGift/,
  );
  next.recruitment!.supervisor = 60;
  next.recruitment!.market!.auto = { gender: "不限", minimum: 0 };
  const off = migrate(next);
  expect(off.recruitment!.market!.auto).toBeUndefined();
  for (const v of [next, off]) {
    marketWeek(v);
    expect(
      leads(v).filter((l) => l.company === v.playerCompanyId),
    ).toHaveLength(0);
  }
});
function scheduled() {
  let w = game();
  const id = ids(w).find((i) => w.recruitment!.candidates[i].support >= 3)!;
  w = intakeCommand(w, { op: "market", ids: [id] });
  const lead = leads(w)[0];
  lead.chance = 100;
  expect(protectedTrial(w, id)).toBe(false);
  w = day(w);
  w = intakeCommand(w, { op: "seen" });
  w = intakeCommand(w, {
    op: "schedule",
    id: lead.id,
    days: 1,
    personal: true,
  });
  expect(protectedTrial(w, id)).toBe(true);
  w = day(w);
  const key = leads(w)[0].event!;
  return { w: command(w, key, { type: "start", id }), key, id };
}
test("試鏡、放棄、拒絕與簽約冷卻，跨公司年資及有限保護", () => {
  const { w, key, id } = scheduled();
  const decline = command(w, key, { type: "decide", pass: false });
  expect(protectedTrial(decline, id)).toBe(false);
  expect(() =>
    command(decline, key, { type: "invite", ids: [id], allowance: 500000 }),
  ).toThrow();
  expect(cooldown(decline, leads(decline)[0])).toBe(plusDays(w.gameDate, 90));
  expect(availableMarket(decline, id, "company-1")).toBe(true);
  const pass = command(w, key, { type: "decide", pass: true });
  expect(protectedTrial(pass, id)).toBe(true);
  const waive = command(pass, key, { type: "waive", id });
  expect(cooldown(waive, leads(waive)[0])).toBe(plusDays(w.gameDate, 30));
  const invited = command(intakeCommand(pass, { op: "seen" }), key, {
    type: "invite",
    ids: [id],
    allowance: 500000,
  });
  const a = invited.recruitment!.events.find((e) => e.id === key)!.process!
    .entries[id];
  a.interest![1] = 0;
  const rejected = day(invited);
  expect(cooldown(rejected, leads(rejected)[0])).toBe(
    plusDays(rejected.gameDate, 60),
  );
  a.interest![1] = 100;
  const signed = day(invited);
  expect(signed.people[id as keyof W["people"]].profile!.skills).toEqual(
    w.recruitment!.candidates[id].skills,
  );
  expect(entries(signed)[id].state).toBe("簽約");
  expect(availableMarket(signed, id)).toBe(false);
  const c = Object.values(signed.contracts).find((c) => c.personId === id)!;
  expect(c.endOn).toBe(plusMonths(c.startOn, 36));
  const after = day(signed);
  const original = structuredClone(after.recruitment!.candidates[id]);
  const history = structuredClone(entries(after)[id].history);
  for (const reason of exits.slice(0, 3)) {
    const copy = { ...after };
    releaseTrainee(copy, c.id, reason);
    expect(copy.recruitment!.candidates[id]).toEqual({
      ...original,
      until: copy.gameDate,
    });
    expect(entries(copy)[id].history).toEqual([
      ...history,
      { company: c.companyId, start: c.startOn, end: copy.gameDate, reason },
    ]);
  }
  releaseTrainee(after, c.id, "自願離開");
  validate(after);
  expect(entries(after)[id].history.length).toBe(
    entries(w)[id].history.length + 1,
  );
  expect(after.recruitment!.candidates[id].potentials).toEqual(
    w.recruitment!.candidates[id].potentials,
  );
});
test("批次邀請、拒絕冷卻與滿二十歲結案", () => {
  let w = game();
  const list = ids(w).slice(0, 2);
  w = intakeCommand(w, { op: "market", ids: list });
  expect(() => intakeCommand(w, { op: "market", ids: list })).toThrow();
  leads(w)[0].chance = 0;
  w.recruitment!.candidates[list[1]].birth = plusMonths(
    plusDays(w.gameDate, 1),
    -240,
  );
  w = day(w);
  expect(leads(w)[0].coolUntil).toBe(plusDays(w.gameDate, 30));
  expect(entries(w)[list[1]].state).toBe("退出");
  expect(leads(w)[1].status).toBe("已失效");
});
test("手機自由市場履歷、多選及邀請", async ({ page }) => {
  test.setTimeout(90000);
  const world = game();
  const candidate = intakeView(world)
    .market.filter((x) => midpoint(x.estimates[0]) >= 40)
    .sort((a, b) => b.last.end.localeCompare(a.last.end))
    .find((x) => {
      const draft = intakeCommand(world, { op: "market", ids: [x.id] });
      return day(draft).intake!.reports.some((l) => l.status === "待安排");
    })!;
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./");
  const file = {
    format: "idol-empire/save",
    version: 1,
    gameVersion: "0.2.1.4",
    schemaVersion: 1,
    name: "自由市場",
    world,
    exportedAt: new Date().toISOString(),
    checksum: createHash("sha256").update(JSON.stringify(world)).digest("hex"),
  };
  await page.locator("input[type=file]").setInputFiles({
    name: "market.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(file)),
  });
  await page.getByRole("button", { name: "讀取存檔", exact: true }).click();
  await page.locator(".datebar").waitFor();
  await page.evaluate(
    (h) => (location.hash = h),
    href("人才招募/" + marketChannel),
  );
  const card = page.locator(".freeMarket article").first();
  await card.locator("summary").click();
  await expect(card).toContainText("正式培訓履歷");
  await page.getByText("篩選 ·", { exact: false }).first().click();
  const female = intakeView(world).market.find((x) => x.gender === "女")!;
  const girl = page
    .locator(".freeMarket article")
    .filter({ hasText: female.name })
    .first();
  if (
    !(await girl
      .locator("details")
      .first()
      .evaluate((d) => d.hasAttribute("open")))
  )
    await girl.locator("summary").click();
  await expect(girl.locator("dt")).toHaveText([
    "出生日期",
    "出生地／成長地",
    "母語",
    "現居地",
    "身材",
  ]);
  await expect(girl.locator("dd").last()).toHaveText(female.body!);
  await expect(girl.locator("summary")).toContainText(
    "外貌 " + female.looks.text,
  );
  await expect(
    page.locator(".freeMarket .leadSort option", { hasText: "身高" }),
  ).toHaveCount(0);
  await expect(page.locator(".freeMarket .autoInvite")).toHaveCount(0);
  for (const width of [320, 1280, 390]) {
    await page.setViewportSize({ width, height: 800 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }
  await expect(girl).not.toContainText(/身高| cm/);
  await page.getByLabel("身高上限").fill("199");
  await expect(girl).toHaveCount(0);
  await page.getByLabel("身高上限").clear();
  await page.getByLabel("歌唱下限").fill("40");
  await expect(page.locator(".freeMarket article").first()).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await page.getByLabel("搜尋姓名").fill(candidate.name);
  await card.getByRole("checkbox").check();
  await page.getByText("邀請試鏡（1）", { exact: true }).click();
  await expect(card).toContainText("招募進行中");
  await page.getByRole("button", { name: "試鏡與簽約", exact: true }).click();
  const first = page.locator(".intake article").first();
  await expect(first).toContainText("待回覆");
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click({ timeout: 8000 });
  await click("推進一日");
  await page.locator("dialog").getByText("安排試鏡", { exact: true }).click();
  await click("親自試鏡");
  await page.locator(".leadWeek button").first().click();
  await click("確認日期");
  await expect(first).toContainText("已安排試鏡");
  await click("推進一日");
  await page.locator("dialog").getByText("前往試鏡").click();
  await click("開始試鏡");
  await click("通過試鏡");
  await click("確定通過");
  await click("邀請簽約");
  await expect(first).toContainText("待簽約決策");
  await click("發出簽約邀約");
  await expect(first).toContainText("等待簽約回覆");
  await click("推進一日");
  await click("查看詳細結果");
  await expect(first).toContainText(/正式簽約|拒絕簽約/);
});
test("同日多家公司競爭以意願決定順序，玩家試鏡保護至回覆", () => {
  const { w, key, id } = scheduled();
  let next = command(w, key, { type: "decide", pass: true });
  next = intakeCommand(next, { op: "seen" });
  next = command(next, key, { type: "invite", ids: [id], allowance: 500000 });
  for (const company of ["company-1", "company-2"] as const)
    rival(next, key, id, company);
  const due = { ...next, gameDate: plusDays(w.gameDate, 1) };
  const events = next.recruitment!.events.filter(
    (e) => e.source === marketChannel,
  );
  expect(rankOffers(due, events).map((e) => e.id)).toEqual(
    rankOffers(due, events.slice().reverse()).map((e) => e.id),
  );
  const outcome = day(next);
  expect(
    Object.values(outcome.contracts)
      .filter((c) => c.personId === id)
      .map((c) => c.companyId),
  ).toEqual([w.playerCompanyId]);
  expect(
    outcome.recruitment!.events.filter(
      (e) => e.source === marketChannel && e.process?.closed,
    ),
  ).toHaveLength(3);
  expect(protectedTrial(outcome, id)).toBe(false);
});
test("實際離社、暫退回歸及永久退出，週期不補員", () => {
  const w = game();
  const c = Object.values(w.contracts).find(
    (c) => c.companyId === w.playerCompanyId && c.kind === "trainee",
  )!;
  const prior = structuredClone(w.people[c.personId]);
  const insight = ownedInsight(w, prior);
  releaseTrainee(w, c.id, "出道企劃取消");
  const returned = w.recruitment!.candidates[prior.id];
  expect(returned).toMatchObject({
    id: prior.id,
    identity: prior.identity,
    birth: prior.birthDate,
    legal: prior.legalName,
    creation: prior.profile!.creation ?? null,
    trainedOn: c.startOn,
  });
  expect(ownedInsight(w, prior)).toEqual(insight);
  expect(entries(w)[prior.id].history).toEqual([
    {
      company: c.companyId,
      start: c.startOn,
      end: w.gameDate,
      reason: "出道企劃取消",
    },
  ]);
  validate(w);
  expect(w.recruitment!.candidates[c.personId].skills).toEqual(
    prior.profile!.skills,
  );
  expect(w.people[c.personId]).toEqual(prior);
  const [id, other] = ids(w);
  entries(w)[id].state = "暫退";
  entries(w)[other].state = "退出";
  const before = ids(w);
  for (let i = 1; i <= 12; i++) {
    w.gameDate = plusMonths("2020-01-01", i);
    marketDay(w);
    if (entries(w)[id].state === "公開") break;
  }
  expect(entries(w)[id].state).toBe("公開");
  expect(entries(w)[other].state).toBe("退出");
  expect(ids(w)).toEqual(before);
});
test("NPC 低頻選才、無接觸不通知，安排中滿二十歲結案", () => {
  const w = game();
  for (let i = 0; i < 8 && !leads(w).length; i++) {
    w.gameDate = plusDays(w.gameDate, 7);
    marketWeek(w);
  }
  expect(leads(w).length).toBeGreaterThan(0);
  expect(intakeView(w).reports).toHaveLength(0);
  const x = scheduled();
  x.w.recruitment!.candidates[x.id].birth = plusMonths(
    plusDays(x.w.gameDate, 1),
    -240,
  );
  const passed = command(x.w, x.key, { type: "decide", pass: true });
  const out = day(intakeCommand(passed, { op: "seen" }));
  expect(entries(out)[x.id].state).toBe("退出");
  expect(protectedTrial(out, x.id)).toBe(false);
  expect(availableMarket(out, x.id)).toBe(false);
});
test("市場簽約滿二十歲停止合約且不刪除人物，未邀者期限後解除保護", () => {
  const { w, key, id } = scheduled();
  const pass = intakeCommand(command(w, key, { type: "decide", pass: true }), {
    op: "seen",
  });
  const invited = command(pass, key, {
    type: "invite",
    ids: [id],
    allowance: 500000,
  });
  invited.recruitment!.events.find((e) => e.id === key)!.process!.entries[
    id
  ].interest![1] = 100;
  const t = invited.recruitment!.candidates[id];
  t.birth = plusMonths(plusDays(invited.gameDate, 2), -240);
  const signed = day(invited);
  const ended = day(signed);
  expect(entries(ended)[id].state).toBe("退出");
  expect(
    Object.values(ended.contracts).find((c) => c.personId === id)?.status,
  ).toBe("ended");
  expect(ended.people[t.id].legalName).toBe(t.legal);
  const second = scheduled();
  let waiting: W = intakeCommand(
    command(second.w, second.key, { type: "decide", pass: true }),
    { op: "seen" },
  );
  for (let i = 0; i < 6; i++) waiting = day(waiting);
  expect(protectedTrial(waiting, second.id)).toBe(true);
  expect(waiting.clock!.signingTarget).toBeTruthy();
  expect(
    protectedTrial(day(resolveSigning(waiting, second.key, false)), second.id),
  ).toBe(false);
});

function rival(
  next: W,
  key: string,
  id: string,
  company: "company-1" | "company-2",
) {
  const original = next.recruitment!.events.find((e) => e.id === key)!;
  original.process!.entries[id].interest![1] = 100;

  const l = structuredClone(leads(next)[0]),
    e = structuredClone(original);
  l.id = "lead-market-" + ++next.recruitment!.market!.serial;
  l.company = e.companyId = company;
  l.event = e.id = "direct:" + company + ":" + l.id;
  e.process!.entries[id].offer!.id = e.id + ":offer:" + id;
  next.intake!.reports.push(l);
  next.recruitment!.events.push(e);
  for (const a of next.clock!.agenda.filter((a) => a.id.startsWith(key + ":")))
    next.clock!.agenda.push({
      ...a,
      id: a.id.replace(key, e.id),
      companyId: company,
    });

  return e.id;
}
test("保護只暫緩其他公司邀約，解除後按原意願判斷且只簽一次", () => {
  const { w, key, id } = scheduled();
  const pass = intakeCommand(command(w, key, { type: "decide", pass: true }), {
    op: "seen",
  });
  const next = command(pass, key, {
    type: "invite",
    ids: [id],
    allowance: 500000,
  });
  const other = rival(next, key, id, "company-1");
  const process = (v: W, k: string) =>
    v.recruitment!.events.find((e) => e.id === k)!.process!;
  const offer = (v: W) => process(v, other).entries[id].offer!;
  // Only the rival has issued an offer. The player has not decided.
  delete process(next, key).entries[id].offer;
  delete process(next, key).allowance;
  next.clock!.agenda = next.clock!.agenda.filter(
    (a) => !a.id.startsWith(key + ":answers:"),
  );
  const due = offer(next).due;
  const held = day(next);
  expect(offer(held)).toMatchObject({ deferred: true, due });
  expect(offer(held).reply).toBeUndefined();
  expect(offer(held).guardian).toBeUndefined();
  const saved = migrate(JSON.parse(JSON.stringify(held)));
  const waiting = day(saved);
  expect(offer(waiting).reply).toBeUndefined();
  const released = command(waiting, key, { type: "waive", id });
  expect(protectedTrial(released, id)).toBe(false);
  for (const interest of [0, 100]) {
    process(released, other).entries[id].interest![1] = interest;
    const result = day(released);
    expect(offer(result)).toMatchObject({
      due,
      decisionOn: result.gameDate,
      reply: interest ? "接受" : "拒絕",
    });
    expect(offer(result).deferred).toBeUndefined();
    const end = day(migrate(result));
    expect(
      Object.values(end.contracts).filter((c) => c.personId === id),
    ).toHaveLength(interest ? 1 : 0);
  }
});
test("玩家與 NPC 各管道在生日免責退訓，已出道者不受影響", () => {
  const w = game();
  for (const own of [true, false]) {
    const c = Object.values(w.contracts).find(
      (c) =>
        c.kind === "trainee" && (c.companyId === w.playerCompanyId) === own,
    )!;
    const p = w.people[c.personId];
    p.birthDate = plusMonths(plusDays(w.gameDate, 1), -240);
    for (const source of [
      undefined,
      "公開選秀",
      "星探發掘",
      "自主報名",
      marketChannel,
    ]) {
      const item = {
        ...c,
        terms: source
          ? {
              source,
              allowance: 500000,
              dorm: true as const,
              dating: false as const,
              guaranteed: false as const,
            }
          : undefined,
      };
      const current = { ...w, contracts: { [c.id]: item } };
      expect(retireTrainees(current)).toBe(current.contracts);
      const birthday = { ...current, gameDate: plusDays(w.gameDate, 1) };
      const ended = retireTrainees(birthday);
      expect(ended[c.id]).toEqual({
        ...item,
        status: "ended",
        endOn: birthday.gameDate,
      });
      expect(retireTrainees({ ...birthday, contracts: ended })).toBe(ended);
      expect(
        retireTrainees({
          ...birthday,
          people: { [p.id]: { ...p, debutOn: w.gameDate } },
        }),
      ).toBe(current.contracts);
    }
  }
  const result = day(w);
  const legacy = { ...result, contracts: w.contracts };
  const loaded = migrate(legacy);
  expect(loaded.contracts).toEqual(result.contracts);
  expect(loaded.finance).toEqual(result.finance);
  validate(loaded);
});
test("效率跨段連續遞減且不是硬上限", () => {
  expect(
    [55, 60, 72, 90, 150, 400, 600].map((n) => trainedSkill(n, 60)),
  ).toEqual([55, 60, 63, 65, 69, 74, 77]);
});

test("未受訓者無可配對對象時保留原潛力、天賦及外貌", () => {
  const pool = game().recruitment!.pool;
  expect(
    pool.every(
      (t) =>
        t.creation === null ||
        (t.creation >= 50 && t.creation <= t.creationPotential!),
    ),
  ).toBe(true);
  const t = pool[0];
  t.skills = [98, 42, 70, 80, 100, 90];
  t.potentials = [95, 55, 60, 80, 72];
  t.coreGift = 0;
  t.creation = 75;
  t.creationPotential = 55;
  const original = structuredClone(t);
  pairPotential([t]);
  expect(t).toEqual({
    ...original,
    skills: [95, 42, 60, 80, 100, 72],
    creation: 55,
  });
});

test("市場提問沿用操作鍵、依履歷作答，緊張及監護機率邊界", () => {
  expect([0, 5, 6, 11, 12, 23, 24, 35, 36, 70].map(nervesFactor)).toEqual([
    0.85, 0.85, 0.7, 0.7, 0.55, 0.55, 0.4, 0.4, 0.3, 0.3,
  ]);
  expect([0, 1, 2, 3, 4].map(guardianRefusal)).toEqual([0.5, 0.5, 0.5, 0, 0]);
  const { w, id, key } = scheduled();
  const action = "選擇公司的原因";
  for (const [i, reason] of exits.entries()) {
    const last = entries(w)[id].history.at(-1)!;
    last.reason = reason;
    const answer = () =>
      command(w, key, { type: "act", action }).recruitment!.events.find(
        (e) => e.id === key,
      )!.process!.entries[id].log[action];
    expect(answer()).toMatch(
      [/公司|留下來/, /企劃|計畫/, /自己|主動/, /續|合約/, /停業|營運/][i],
    );
    expect(answer()).toBe(answer());
  }
});

test("四管道及兩種公司共用監護條件，本人仍可拒簽", () => {
  const { w, key, id } = scheduled();
  const next = command(
    intakeCommand(command(w, key, { type: "decide", pass: true }), {
      op: "seen",
    }),
    key,
    { type: "invite", ids: [id], allowance: 500000 },
  );
  const original = next.recruitment!.events.find((e) => e.id === key)!;
  next.gameDate = plusDays(next.gameDate, 1);
  const t = next.recruitment!.candidates[id];
  for (const source of [
    undefined,
    "星探發掘",
    "自主報名",
    marketChannel,
  ] as const)
    for (const companyId of [next.playerCompanyId, "company-1"] as const)
      for (const years of [18, 19])
        for (const support of [2, 3]) {
          const e = { ...structuredClone(original), source, companyId };
          const a = e.process!.entries[id];
          delete a.publicCurve;
          a.interest![1] = 0;
          t.birth = plusMonths(next.gameDate, -years * 12);
          t.support = support;
          next.recruitment!.events = [e];
          progress(next, e);
          expect(a.offer!.guardian).toBe(
            years === 19
              ? undefined
              : support === 3 || draw(next, key + id + "/監護人")(1, 100) > 50,
          );
          expect(a.offer!.reply).toBe("拒絕");
        }
});
test("舊市場自動邀請已送出者保留，停用後仍能委派", () => {
  const w = game();
  const id = ids(w)[0];
  contact(w, id, w.playerCompanyId, true);
  leads(w)[0].chance = 100;
  w.recruitment!.market!.auto = { minimum: 0, gender: "不限" };
  w.recruitment!.supervisor = 60;
  const old = migrate(w);
  expect(leads(old)[0].status).toBe("待回覆");
  const accepted = day(old);
  expect(leads(accepted)[0].status).toBe("已安排");
  expect(
    accepted.recruitment!.events.find((e) => e.id === leads(accepted)[0].event)!
      .process!.days![0].personal,
  ).toEqual([]);
});
