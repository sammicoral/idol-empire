import { test, expect } from "@playwright/test";
import { generate } from "../src/engine/world";
import { answer, closeWeek } from "../src/engine/office";
import { begin, runner, resolveDecision } from "../src/engine/time";
import { daysBetween } from "../src/engine/calendar";
import { migrate } from "../src/engine/migration";
import { project } from "../src/platform/view";
import { visibleNotices } from "../src/platform/officeView";
import { archiveFinance, postOperation, forecast } from "../src/engine/finance";
const game = (mode = 1) =>
  generate(
    { mode, difficulty: "normal", ceo: "金", name: "晨星", color: "#C15C8C" },
    42,
  );
test("日曆按實際資源預估，不公開其他公司資料", () => {
  const w = game(0);
  expect(forecast(w, w.gameDate, "2020-01-31").map((x) => x.name)).toEqual([
    "水電與行政",
  ]);
  const other = Object.values(w.contracts).find(
    (c) => c.companyId !== w.playerCompanyId && c.kind === "trainee",
  )!;
  w.clock!.reminders.push({
    personId: other.personId,
    date: w.gameDate,
    days: 30,
  });
  w.clock!.agenda.push(
    {
      id: "hidden",
      companyId: "company-1",
      title: "秘密",
      date: w.gameDate,
      level: 1,
    },
    {
      id: "note",
      title: "清單",
      date: w.gameDate,
      source: "備忘",
      level: 4,
      repeat: { everyWeeks: 1, until: "2020-01-20" },
    },
  );
  const v = project(w),
    items = v.calendar(w.gameDate, "2020-01-31");
  expect(items.filter((x) => x.title === "清單").map((x) => x.date)).toEqual([
    "2020-01-05",
    "2020-01-12",
    "2020-01-19",
  ]);
  expect(items.some((x) => x.category === "生日")).toBe(false);
  expect(JSON.stringify([items, v.messages, v.tasks])).not.toContain("秘密");
  const next = begin(w, "week");
  expect(runner(next)(7)).toBe("done");
  expect(next.office.reports[0].activities).toEqual([]);
  expect(next.office.reports[0].events).toEqual([]);
  expect(JSON.stringify(next.office)).not.toContain("秘密");
  const staffed = game();
  const predictions = forecast(staffed, staffed.gameDate, "2020-01-31");
  expect(predictions.filter((x) => x.name === "培育與管理")).toHaveLength(3);
  expect(predictions.find((x) => x.name === "人事薪資")!.date).toBe(
    "2020-01-25",
  );
  const draft = begin(staffed, "week");
  runner(draft)(7);
  expect(draft.office.reports[0].expense).toBe(predictions[0].amount);
});
test("通知清理僅移除已讀一般資訊，閱讀不結案或解除中斷", () => {
  const w = game();
  w.clock!.agenda.push(
    { id: "block", title: "緊急", date: w.gameDate, level: 1 },
    {
      id: "choice",
      title: "確認",
      date: w.gameDate,
      level: 2,
      actions: ["已拒絕"],
      deadline: w.gameDate,
    },
    { id: "news", level: 3, date: w.gameDate, title: "重要" },
    { id: "info", level: 4, date: w.gameDate, title: "一般" },
  );
  const draft = begin(w, "day");
  expect(runner(draft)(1)).toBe("blocked");
  const v = project(draft);
  const ids = v.messages.filter((n) => n.id !== "created").map((n) => n.id);
  expect(
    visibleNotices(v.messages, ids, "2020-04-04")
      .map((n) => n.level)
      .sort(),
  ).toEqual([1, 2, 3, 4]);
  expect(visibleNotices(v.messages, ids, "2020-04-03")).toHaveLength(5);
  expect(draft.clock.pending).toBe("block");
  expect(() => answer(draft, "block", "已完成")).toThrow();
  const next = begin(resolveDecision(migrate(draft), "block"), "day");
  runner(next)(1);
  expect(project(next).tasks.map((t) => t.status)).toEqual([
    "已完成",
    "已逾期",
  ]);
  expect(() => answer(next, "choice", "已拒絕")).toThrow();
  expect(project(answer(w, "choice", "已拒絕")).tasks[1].status).toBe("已拒絕");
  expect(w.clock!.agenda[1].response).toBeUndefined();
});
test("週中啟用、跨年週報與封存後摘要一致", () => {
  const w = game(0);
  w.gameDate = "2020-12-30";
  w.weekIndex = Math.floor(daysBetween(w.clock!.start, w.gameDate) / 7);
  const old = migrate(w);
  expect(migrate(old)).toBe(old);
  const next = begin(old, "week");
  const run = runner(next);
  postOperation(
    next,
    next.playerCompanyId,
    "sale",
    { category: "營業收入", amount: 100000, item: "收入", refs: [] },
    "測試",
  );
  run(2);
  postOperation(
    next,
    next.playerCompanyId,
    "cost",
    { category: "專案支出", amount: 1000, item: "支出", refs: [] },
    "測試",
  );
  run(2);
  expect(next.gameDate).toBe("2021-01-03");
  expect(next.office.reports).toHaveLength(1);
  const r = next.office.reports[0];
  expect(r).toMatchObject({
    start: "2020-12-30",
    end: "2021-01-02",
    partial: true,
    opening: 8e8,
    income: 100000,
    expense: 1000 + Math.round((300000 * 2) / 31),
    closing: next.companies[next.playerCompanyId].cashKRW,
  });
  const snapshot = structuredClone(r);
  next.gameDate = r.end;
  closeWeek(next);
  expect(next.office.reports).toHaveLength(1);
  next.gameDate = "2022-03-01";
  archiveFinance(next);
  expect(next.finance.accounts[next.playerCompanyId].rows).toHaveLength(0);
  expect(r).toEqual(snapshot);
  expect(w.office).toBeUndefined();
});
test("旗下生日、合約與年齡提醒按人員去重，取消事項不執行", () => {
  const w = game();
  const c = Object.values(w.contracts).find(
    (x) => x.companyId === w.playerCompanyId && x.kind === "trainee",
  )!;
  w.people[c.personId].birthDate = "2000-02-04";
  c.endOn = "2020-02-05";
  w.clock!.reminders.push({ personId: c.personId, date: w.gameDate, days: 30 });
  w.clock!.agenda.push({
    id: "cancel",
    level: 2,
    date: w.gameDate,
    outcome: "取消",
    title: "已取消會議",
  });
  const v = project(w);
  expect(v.messages.filter((n) => n.page === c.personId)).toHaveLength(1);
  expect(
    v
      .calendar(w.gameDate, "2020-02-06")
      .filter((x) => x.person === c.personId)
      .map((x) => x.category),
  ).toEqual(["培育", "生日", "合約"]);
  expect(v.tasks[0].status).toBe("已取消");
  const draft = begin(w, "week");
  const run = runner(draft, (_, step) => expect(step).not.toBe("appointment"));
  run(2);
  expect(run(1, true)).toBe("stopped");
  expect(draft.gameDate).toBe("2020-01-07");
  expect(draft.office.reports).toHaveLength(0);
  const next = begin(draft, "week");
  runner(next)(7);
  expect(next.office.reports[0]).toMatchObject({
    start: "2020-01-05",
    end: "2020-01-11",
    partial: false,
  });
  expect(next.office.reports[0].events).toHaveLength(1);
});
