import { test, expect } from "@playwright/test";
import { createHash } from "node:crypto";
import { generate } from "../src/engine/world";
import { companySizes } from "../src/engine/companySize";
import { scenarios } from "../src/data/balance";
import { months } from "../src/engine/calendar";
import { migrate } from "../src/engine/migration";
import { command, blockingAudition } from "../src/engine/audition";
import { intakeCommand, canInvite } from "../src/engine/intake";
import { launch } from "../src/engine/recruitment";
import { begin, runner } from "../src/engine/time";

const game = (seed: number, mode: number) =>
  generate(
    { name: "晨星", ceo: "青", difficulty: "normal", mode, color: "#128578" },
    seed,
  );
type World = ReturnType<typeof game>;
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
test("各規模開局四項專業能力、實際資歷及存檔保留", () => {
  const groups = companySizes.map(() => [] as number[][]);
  const players = scenarios.map(() => [] as number[]);
  for (let seed = 41; seed <= 50; seed++) {
    const mode = seed % 5,
      w = game(seed, mode);
    for (const c of Object.values(w.contracts)) {
      if (c.kind !== "trainee") continue;
      const own = c.companyId === w.playerCompanyId;
      const tier = own
        ? [0, 0, 0, 1, 3][mode]
        : companySizes.indexOf(w.companies[c.companyId].profile!.size!);
      const p = w.people[c.personId];
      if (months(p.trainingStartOn!, w.gameDate) !== 12)
        throw Error("資歷改變");
      const row = p.profile!.skills.slice(0, 4);
      groups[tier].push(row);
      if (own) players[mode].push(mean(row));
    }
    if (seed === 44) {
      const old = Object.values(w.contracts).find(
        (c) => c.kind === "trainee",
      )!.personId;
      w.people[old].profile!.skills[0] = 23;
      expect(migrate(structuredClone(w)).people[old]).toEqual(w.people[old]);
    }
  }
  for (const [i, g] of groups.entries()) {
    const values = g.map(mean),
      avg = mean(values);
    console.log(
      companySizes[i],
      g.length,
      [0, 1, 2, 3].map((j) => mean(g.map((x) => x[j])).toFixed(2)),
      avg,
      Math.sqrt(mean(values.map((v) => (v - avg) ** 2))),
      Math.min(...values),
      Math.max(...values),
      g.filter((x) => Math.max(...x) - Math.min(...x) >= 30).length,
      values.filter((v) => v >= 75).length,
    );
    expect(avg).toBeGreaterThanOrEqual([56, 60, 62, 64][i]);
    expect(avg).toBeLessThanOrEqual([64, 67, 68.5, 70][i]);
    expect(Math.max(...values) - Math.min(...values)).toBeGreaterThan(20);
  }
  for (const [i, v] of players.entries()) {
    expect(v.length).toBe(2 * scenarios[i].trainees);
    console.log(scenarios[i].name, v.length, v.length ? mean(v) : "—");
  }
});
function advance(w: World, mode: "day" | "week" = "day") {
  const d = begin(w, mode);
  runner(d)(7);
  return d;
}
for (const source of ["公開選秀", "星探發掘", "自主報名"])
  test(source + "全員未通過僅顯示通知，關閉後沒有時間鎖", async ({ page }) => {
    let w = game(43, 4);
    if (source === "公開選秀") {
      w = advance(
        launch(w, {
          size: "小型",
          region: "國內",
          gender: "不限",
          focus: "不限",
        }),
        "week",
      );
      const e = blockingAudition(w)!;
      w = command(command(w, e.id, { type: "dismiss" }), e.id, {
        type: "plan",
        personal: e.candidateIds!,
        accompany: false,
      });
    } else {
      w = advance(w, "week");
      if (source === "自主報名")
        for (let i = 0; i < 3; i++) w = advance(w, "week");
      const lead = w.intake!.reports.find(
        (l) =>
          l.company === w.playerCompanyId &&
          l.source === source &&
          canInvite(w, l),
      )!;
      lead.chance = 100;
      w = advance(intakeCommand(w, { op: "invite", ids: [lead.id] }));
      w = advance(
        intakeCommand(w, {
          op: "schedule",
          id: lead.id,
          personal: true,
          days: 1,
        }),
      );
    }
    while (w.intake!.alerts.length) w = intakeCommand(w, { op: "seen" });
    for (let i = 0; i < 4; i++) {
      const e = blockingAudition(w)!;
      const today = e.process!.days!.find((d) => d.date === w.gameDate)!;
      w = command(w, e.id, { type: "start", id: today.personal[0] });
      for (const id of today.personal)
        w = command(w, e.id, { type: "decide", id, pass: false });
      if (e.source) break;
      w = advance(w);
      if (blockingAudition(w)?.process?.result) break;
    }
    const file = {
      format: "idol-empire/save",
      version: 1,
      gameVersion: "0.2.1.3",
      schemaVersion: 1,
      name: source,
      world: w,
      exportedAt: new Date().toISOString(),
      checksum: createHash("sha256").update(JSON.stringify(w)).digest("hex"),
    };
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("./");
    await page
      .locator("input[type=file]")
      .setInputFiles({
        name: "failed.json",
        mimeType: "application/json",
        buffer: Buffer.from(JSON.stringify(file)),
      });
    await page
      .getByRole("button", { name: "讀取存檔" })
      .click({ timeout: 5000 });
    const dialog = page.getByRole("dialog", { name: /試鏡結果/ });
    await expect(dialog).toContainText("未通過");
    await expect(
      dialog.getByRole("button", { name: /稍後處理|邀請簽約|查看試鏡結果/ }),
    ).toHaveCount(0);
    await dialog.getByRole("button", { name: "關閉" }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page.getByRole("button", { name: "推進一日" })).toBeEnabled();
  });
