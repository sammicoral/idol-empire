import assert from "node:assert/strict";
import {
  appearance,
  balanceInitial,
  sampleSkills,
} from "../src/engine/initialSkills";
import { random } from "../src/engine/random";
import { policies } from "../src/data/content/business";
import { skillLabels, core } from "../src/data/content/core";
import type { World, Person } from "../src/engine/model";
import { key, near } from "../src/engine/identity";
const data = new Map<string, number[][]>();
const counts = new Map<string, number>();
const companies: string[] = [],
  examples: string[] = [];
const seen = new Set<string>();
const fixed = new Set(
  core.flatMap((g) =>
    g[9].filter((m) => m.skills || m.stage === "YUNFEI").map((m) => m.stage),
  ),
);
let eligible = 0,
  perfect = 0,
  active = 0,
  activePerfect = 0;
function collect(type: string, values: number[]) {
  if (!data.has(type))
    data.set(
      type,
      skillLabels.map(() => Array(101).fill(0)),
    );
  values.forEach((v, i) => {
    assert(Number.isInteger(v) && v >= 0 && v <= (i === 4 ? 100 : 99));
    data.get(type)![i][v]++;
  });
}
const pct = (n: number, d: number) => ((100 * n) / d).toFixed(4) + "%";
export function inspect(w: World, seed: number) {
  const groups = Object.values(w.groups).filter((g) => !g.brand?.disbandedOn);
  const solos = Object.values(w.contracts).filter((c) => c.kind === "solo");
  for (const policy of policies) {
    const c = w.companies[policy.id],
      g = groups.filter((g) => g.companyId === policy.id).length,
      s = solos.filter((p) => p.companyId === policy.id).length;
    assert(
      policy.group < 40 ? s > g : policy.group >= 60 ? g > s : g + s > 0,
      c.name,
    );
    if (!seed)
      companies.push(
        [
          c.name,
          c.profile!.focus,
          policy.group,
          policy.solo,
          g,
          s,
          policy.group < 40
            ? "符合，Solo 優先"
            : policy.group >= 60
              ? "符合，團體優先"
              : "符合，混合經營",
        ].join(" | "),
      );
  }
  const aliases = new Set(core.flatMap((g) => g[9].map((m) => key(m.stage))));
  for (const [index, p] of Object.values(w.people).entries()) {
    if (!p.profile) continue;
    const v = p.profile.skills,
      id = p.identity!;
    collect(index < 93 ? "核心名單" : "程序生成", v);
    if (index >= 93 && p.debutOn) {
      const stage = key(id.stage);
      assert(!near(stage, aliases), stage);
      aliases.add(stage);
    }
    if (p.archived) continue;
    collect(
      !p.debutOn ? "練習生" : p.roles.includes("soloist") ? "Solo" : "團體成員",
      v,
    );
    if (index >= 93 || !fixed.has(id.stage)) {
      eligible++;
      perfect += Number(v[4] === 100);
      if (p.debutOn) {
        active++;
        activePerfect += Number(v[4] === 100);
      }
    }
  }
  for (const g of groups) {
    const mode = g.naming;
    if (!mode) continue;
    counts.set(mode, (counts.get(mode) ?? 0) + 1);
    const members = g.membershipIds.map(
      (id) => w.people[w.memberships[id].personId],
    );
    const row = members.map((p) => {
      const id = p.identity!,
        stage = id.stage;
      const native = /\p{Script=Han}/u.test(p.legalName);
      if (mode === "名字型" && native) assert(/\p{Script=Han}/u.test(stage));
      if (mode === "全名型" && native) assert.equal(stage, p.legalName);
      if (mode === "全英文型" || !native)
        assert(/^[a-z]+$/i.test(stage), stage);
      if (mode !== "全名型" && /\p{Script=Han}/u.test(stage))
        assert(stage !== p.legalName && p.legalName.endsWith(stage));
      return p.legalName + "／" + stage + "（" + id.background + "）";
    });
    const tags = [
      mode,
      g.brand!.gender,
      String(g.brand!.generation),
      ...members.map((p) => p.identity!.ancestry),
    ];
    if (tags.some((x) => !seen.has(x)) || examples.length < 20) {
      tags.forEach((x) => seen.add(x));
      examples.push(
        [
          seed,
          g.name,
          g.brand!.gender,
          g.brand!.generation,
          mode,
          row.join("、"),
        ].join(" | "),
      );
    }
  }
}
export function report() {
  const int = random(733132).int,
    look = random(1341).int;
  let before = 0,
    after = 0;
  const n = 100000;
  for (let j = 0; j < n; j++) {
    const position = ["主唱", "主舞", "主Rapper", "門面", "Center"][j % 5];
    const x = appearance(look, position === "門面");
    const skills = sampleSkills(int, position, x, 0, null);
    collect("未訓練獨立樣本", skills);
    assert(Math.max(...skills.slice(0, 4)) < 98);
    const mature = sampleSkills(int, position, x, 3, 8);
    collect("成熟獨立樣本", mature);
    before += Number(x === 100);
    balanceInitial(
      { profile: { skills: mature, position } } as Person,
      80,
      j % 6,
    );
    assert.equal(mature[4], x);
    assert(mature.reduce((a, b) => a + b, 0) >= 480);
    after += Number(mature[4] === 100);
  }
  assert(before === after && Math.abs(before - 200) < 57);
  assert.equal(counts.size, 4);
  const lines = [
    "## F　單項分布",
    "各列統計重疊。核心含歷史成員，程序生成含練習生。獨立測試以種子 1341 與 733132 生成十萬個外貌樣本，分別配對未訓練和訓練三年、職涯八年的能力，五種定位輪替。成熟欄列校準前數據。中位數取兩中央值平均。各分段為人次。",
    "類別 | 能力 | 人次 | 平均 | 中位 | <60 | 60–69 | 70–79 | 80–89 | 90–94 | 95–97 | ≥90 | ≥95 | 95 | 96 | 97 | 98 | 99 | 100\n" +
      Array(19).fill("---").join("|"),
  ];
  const rows = [];
  for (const [label, columns] of data)
    for (const [i, h] of columns.entries()) {
      const sum = (a = 0, b = 101) => h.slice(a, b).reduce((x, y) => x + y, 0);
      const size = sum(),
        mid = (k: number) => h.findIndex((_, j) => sum(0, j + 1) > k);
      rows.push(
        [
          label,
          skillLabels[i],
          size,
          (h.reduce((a, v, i) => a + v * i, 0) / size).toFixed(2),
          (mid((size - 1) >> 1) + mid(size >> 1)) / 2,
          sum(0, 60),
          sum(60, 70),
          sum(70, 80),
          sum(80, 90),
          sum(90, 95),
          sum(95, 98),
          ...[sum(90), sum(95), h[95], h[96], h[97], h[98], h[99], h[100]].map(
            (x) => pct(x, size),
          ),
        ].join(" | "),
      );
    }
  lines[2] += "\n" + rows.join("\n");
  const total = [...counts.values()].reduce((a, b) => a + b, 0);
  return [
    ...lines,
    "生成參數見 GAME_BALANCE.md。獨立外貌滿分目標 0.2%，十萬人預期 200，約三個標準差為 158–242。校準前 " +
      before +
      "，校準後 " +
      after +
      "（" +
      pct(after, n) +
      "），全部樣本逐一核對外貌不變。回歸測試採四個標準差容差。手動指定滿分為 RUNE、YUNFEI 共兩人。世界內排除 S&K、BTS、YUNFEI 指定外貌後，全體含練習生 " +
      perfect +
      "／" +
      eligible +
      "（" +
      pct(perfect, eligible) +
      "），現役 " +
      activePerfect +
      "／" +
      active +
      "（" +
      pct(activePerfect, active) +
      "）。沒有依外貌淘汰候選人。",
    "## G　種子 0 公司事業結構",
    "只計現役事業，VANTA 不含已解散的 WILD CARD。四大沿用固定團體。混合經營允許單一事業。2019 年新公司不安排更早的 Solo。",
    "公司 | 定位 | 團體權重 | Solo 權重 | 團體 | Solo | 核對\n---|---|---|---|---|---|---\n" +
      companies.join("\n"),
    "## H　團體命名",
    [...counts]
      .map(([k, v]) => k + " " + v + "／" + total + "（" + pct(v, total) + "）")
      .join("、") +
      "。程序團體逐人檢查漢字全名、短名、英文及正規化重名及近似拼法。非漢字背景由名字取短形式。生成時保留核心藝名並排除近似拼法。",
    "種子 | 團體 | 性別 | 世代 | 策略 | 本名／藝名（背景）\n---|---|---|---|---|---\n" +
      examples.join("\n"),
  ].join("\n\n");
}
