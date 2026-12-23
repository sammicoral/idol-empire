import { inspect, report } from "./distributions";
import { generate } from "../src/engine/world";
import { validate } from "../src/engine/summary";
import {
  initialMinimum,
  strength,
  relativePopularity,
} from "../src/engine/ability";
import { koreanHeritage } from "../src/engine/roster";
import { ancestry } from "../src/engine/identity";
import { rank } from "../src/data/content/core";
import { writeFileSync } from "node:fs";
import assert from "node:assert/strict";
const dist = new Map<string, number[]>(),
  origins = ancestry.map(() => 0),
  eras = Array.from({ length: 4 }, () => [0, 0]);
const below = [0, 0, 0, 0],
  applicable = [0, 0, 0, 0];
let npc = 0,
  eligible = 0,
  foreign = 0,
  young = 0,
  onlyYoung = 0,
  allForeign = 0,
  noLeader = 0;
const tables: string[] = [];
const coreRows: string[] = [];
const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
const f = (x: number) => x.toFixed(1);
const percent = (n: number, d: number) => ((100 * n) / d).toFixed(2) + "%";
for (let seed = 0; seed < 100; seed++) {
  const w = generate(
    {
      mode: seed % 5,
      ceo: "林青",
      difficulty: "normal",
      color: "#C15C8C",
      name: "星空",
    },
    seed,
  );
  validate(w);
  inspect(w, seed);
  for (const c of Object.values(w.contracts)) {
    const p = w.people[c.personId];
    if (!p.debutOn || p.archived || p.retired) continue;
    const company = w.companies[c.companyId],
      g = c.groupId ? w.groups[c.groupId] : undefined,
      grade = g?.brand?.grade ?? p.profile!.soloGrade!;
    const score = strength(p.profile!.skills);
    origins[ancestry.indexOf(p.identity!.ancestry)]++;
    const checks = [
      true,
      !!g &&
        company.debutPolicy?.homegrownGroupMinimum === 75 &&
        p.trainedBy === p.debutCompanyId,
      !!g && rank(grade) >= rank("S"),
      !g && rank(grade) >= rank("S"),
    ];
    checks.forEach((ok, i) => {
      if (ok) {
        applicable[i]++;
        if (score < [65, 75, 80, 80][i]) below[i]++;
      }
    });
    for (const label of [
      company.profile?.size ?? "玩家公司",
      g ? "團體 " + grade : "Solo " + grade,
    ]) {
      if (!dist.has(label)) dist.set(label, []);
      dist.get(label)!.push(score);
    }
  }
  for (const [i, g] of Object.values(w.groups).entries()) {
    const ms = g.membershipIds.map((id) => w.memberships[id]),
      ps = ms.map((m) => w.people[m.personId]),
      brand = g.brand!,
      company = w.companies[g.companyId];
    const values = ps.map((p) => strength(p.profile!.skills));
    if (!seed && i < 15) {
      coreRows.push(
        [
          g.name,
          company.name,
          brand.grade,
          brand.activity,
          initialMinimum(ps[0], company, brand.grade) || "免驗",
          f(mean(values)),
          f(Math.min(...values)),
          f(Math.max(...values)),
          brand.disbandedOn
            ? "歷史，免驗"
            : ps.every(
                  (p, j) =>
                    values[j] >= initialMinimum(p, company, brand.grade),
                )
              ? "符合"
              : "未達",
        ].join(" | "),
      );
      if (["BTS", "TWICE"].includes(g.name)) {
        const shares = ps.map((p) => p.profile!.share!),
          looks = ps.map((p) => p.profile!.skills[4]);
        tables.push(
          "## " +
            (g.name === "BTS" ? "A" : "B") +
            "　" +
            g.name +
            "\n\n藝名 | 歌唱 | 舞蹈 | Rap | 舞台表現力 | 外貌 | 魅力 | 綜合實力 | 占比 | 人氣排名 | 外貌排名\n" +
            Array(11).fill("---").join("|") +
            "\n" +
            ps
              .map((p, j) =>
                [
                  p.identity!.stage,
                  ...p.profile!.skills,
                  f(values[j]),
                  shares[j] + "%",
                  relativePopularity(shares[j], shares).rank,
                  relativePopularity(looks[j], looks).rank,
                ].join(" | "),
              )
              .join("\n"),
        );
      }
    }
    if (brand.disbandedOn) continue;
    const bucket = "團平均 " + brand.grade;
    if (!dist.has(bucket)) dist.set(bucket, []);
    dist.get(bucket)!.push(mean(values));
    const era = eras[brand.generation - 1];
    era[0] += ps.length;
    era[1] += ps.filter((p) => p.identity!.ancestry !== "韓裔").length;
    if (g.companyId === w.playerCompanyId) continue;
    if (i < 15) {
      if (!ms.some((m) => m.leaderFlag)) noLeader++;
      continue;
    }
    npc++;
    const leader = ps[ms.findIndex((m) => m.leaderFlag)],
      local = ps.filter(koreanHeritage);
    if (local.length) {
      eligible++;
      if (!koreanHeritage(leader)) foreign++;
    } else allForeign++;
    if (leader.profile!.position.includes("忙內")) {
      young++;
      if (local.length === 1 && local[0] === leader) onlyYoung++;
    }
  }
}
const order = [
  "四大娛樂公司",
  "中大型公司",
  "中型公司",
  "小型及獨立公司",
  "玩家公司",
  ...["團平均", "團體", "Solo"].flatMap((t) =>
    ["SSS", "SS", "S", "A", "B", "C", "D", "E", "F"].map((g) => t + " " + g),
  ),
];
const sections = [
  "# V0.1.3.3 開局驗收\n\n使用種子 0–99，每種開局 20 次。A–C 取種子 0，並列採競賽排名。能力以原值驗收，表格顯示一位小數。執行 npm run audit:world 重新產生。",
  ...tables.reverse(),
  "## C　核心團體\n\n團名 | 公司 | 等級 | 活動 | 門檻 | 平均 | 最低 | 最高 | 初始標準\n---|---|---|---|---|---|---|---|---\n" +
    coreRows.join("\n"),
  "## D　現役能力分布\n\n適用條件 | 樣本 | 未達人次\n---|---|---\n" +
    ["現役 65", "四大自行培育團員 75", "S 以上團員 80", "S 以上 Solo 80"]
      .map((s, i) => [s, applicable[i], below[i]].join(" | "))
      .join("\n"),
  "每名藝人按公司及事業各計一次。四大公司包含不適用 75 分團員門檻的 Solo。分位數採排序後向下取整索引。玩家公司獨立列示。沒有樣本的等級略去。\n\n分類 | 人次 | 最低 | 第 25 百分位 | 中位數 | 第 75 百分位 | 最高 | 平均\n---|---|---|---|---|---|---|---\n" +
    [...dist]
      .sort(([a], [b]) => order.indexOf(a) - order.indexOf(b))
      .map(([key, v]) => {
        v.sort((a, b) => a - b);
        return [
          key,
          v.length,
          ...[0, 0.25, 0.5, 0.75, 1].map((q) =>
            f(v[Math.floor((v.length - 1) * q)]),
          ),
          f(mean(v)),
        ].join(" | ");
      })
      .join("\n"),
  "## E　現役背景及隊長\n\n背景 | 人次 | 比例\n---|---|---\n" +
    ancestry
      .map((s, i) =>
        [s, origins[i], percent(origins[i], applicable[0])].join(" | "),
      )
      .join("\n"),
  "各代現役團員的非韓裔分類包含另列的混血，含固定核心及玩家團體。\n\n世代 | 團員 | 非韓裔分類 | 比例\n---|---|---|---\n" +
    eras
      .map(([n, x], i) => [i + 1, n, x, percent(x, n)].join(" | "))
      .join("\n"),
  `任命只統計程序生成的 NPC 團體。韓裔含有韓國血統的混血。在 ${eligible} 組有韓裔候選者的團體中，非韓裔隊長 ${foreign} 人（${percent(foreign, eligible)}）。另有 ${allForeign} 組無韓裔候選者。忙內隊長 ${young}／${npc}（${percent(young, npc)}），其中 ${onlyYoung} 次為唯一韓裔候選者。其餘忙內例外來自小機率開放競選。非韓裔例外包括唯一韓裔為忙內且成熟評估不足的情況。固定核心保留指定結果，未指定隊長的現役核心團體合計 ${noLeader} 組次，不擅自補任。`,
];
console.log(sections.slice(-3).join("\n\n"), applicable, below);
assert.deepEqual(below, [0, 0, 0, 0]);
assert.equal(applicable[0], 45000);
assert(foreign / eligible <= 0.01 && young / npc <= 0.01);
assert(
  eras.every(([n, x], i) => i === 0 || x / n > eras[i - 1][1] / eras[i - 1][0]),
);
writeFileSync(
  "docs/ACCEPTANCE_0.1.3.3.md",
  [...sections, report()].join("\n\n") + "\n",
);
