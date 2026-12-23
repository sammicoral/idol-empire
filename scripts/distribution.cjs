// Pass compiled engine directories in order: PR 40544c6, 985a7a9 (archived comparison only), main 97be553.
const [before, after, legacy] = process.argv.slice(2);
const assert = require("node:assert/strict");
const { historicalInputs, score, hitPolicy } = require(after + "/hits");
const { coreTargets, yearsBand, baseline, high } = require(
  after + "/discography",
);
const { migrate } = require(after + "/migration");
const { summary, validate } = require(after + "/summary");
const { companySize } = require(after + "/companySize");
const counts = [{}, {}],
  years = [{}, {}],
  sample = [],
  credits = {},
  members = {},
  totals = [],
  short = [],
  seeds = [];
const inc = (m, k, v = 1) => (m[k] = (m[k] ?? 0) + v);
const add = (m, k, x) => (m[k] ??= []).push(x);
const avg = (a) => a.reduce((s, x) => s + x, 0) / a.length;
const pct = (n, d) => ((100 * n) / d).toFixed(2) + "%";
function dist(a) {
  const v = a.slice().sort((a, b) => a - b),
    i = v.length >> 1;
  return [
    v[0],
    avg(v).toFixed(2),
    (v[i] + v[(v.length - 1) >> 1]) / 2,
    v.at(-1),
  ].join(" / ");
}
function table(head, rows) {
  console.log(
    "\n" +
      head +
      "\n" +
      head
        .split("|")
        .map(() => "---")
        .join("|") +
      "\n" +
      rows.map((x) => x.join(" | ")).join("\n") +
      "\n",
  );
}
for (let seed = 0; seed < 100; seed++) {
  const setup = {
    name: "星空",
    mode: seed % 5,
    color: "#C15C8C",
    difficulty: "normal",
    ceo: "韓青",
  };
  const old = require(legacy + "/world").generate(setup, seed);
  const converted = migrate(old);
  assert.equal(converted, migrate(converted));
  assert.deepEqual(Object.keys(converted.songs), Object.keys(old.songs));
  for (const s of Object.values(old.songs)) {
    const t = converted.songs[s.id];
    assert.equal(s.title, t.title);
    assert.equal(s.releasedOn, t.releasedOn);
  }
  assert.deepEqual(old.companies, converted.companies);
  for (const [j, path] of [before, after].entries()) {
    const w = require(path + "/world").generate(setup, seed);
    validate(w);
    if (!j) {
      const orig = JSON.stringify(w);
      assert.equal(JSON.stringify(migrate(w)) === orig, true);
    }
    assert.deepEqual(Object.values(summary(w).stats), [
      35,
      80,
      450,
      40,
      300,
      150,
      2000 + j * 1000,
    ]);
    const albums = Object.values(w.albums),
      byAct = {},
      stats = counts[j];
    if (j) totals.push(albums.length);
    for (const a of albums) add(byAct, a.performerId, a);
    let top = 0,
      thin = 0,
      low = 0,
      lowHigh = 0;
    for (const [id, items] of Object.entries(byAct)) {
      const g = w.groups[id],
        p = w.people[id],
        profile = w.companies[items[0].companyId].profile;
      const age =
        (Date.parse(g?.brand.disbandedOn ?? "2019-12-31") -
          Date.parse(g?.debutOn ?? p.debutOn)) /
        86400000 /
        365.25;
      const name = g?.name,
        grade = g?.brand.grade ?? p.profile.soloGrade,
        band = yearsBand(age);
      const songs = items.flatMap((a) => a.tracks.map((t) => w.songs[t])),
        n = songs.length,
        full = items.filter((a) => a.type === "Full Album").length;
      if (grade.startsWith("S")) {
        top += n;
        assert(
          name === "Stray Kids"
            ? n >= 15 && n <= 20 && full >= 1
            : n >= 30 && full >= 2,
        );
        if (n < high[band]) lowHigh++;
      }
      if (age > 4 && n <= 3) thin++;
      if (n < baseline[band]) low++;
      for (const key of [
        "年資 " + ["<1", "1–2", "2–4", "4–7", "7–10", "10–15", "15+"][band],
        "等級 " + grade,
        "規模 " + (companySize(profile?.size) || "玩家公司"),
        g ? "團體" : "Solo",
        g?.brand.disbandedOn ? "歷史" : "現役",
      ])
        add(stats, key, n);
      add(stats, "正規專輯數", full);
      if (!coreTargets[name]) continue;
      add(stats, name, n);
      add(stats, name + "正規", full);
      if (j && seed === 0) {
        const y = {};
        for (const a of items) inc(y, a.releasedOn.slice(0, 4));
        sample.push([
          name,
          counts[0][name][0],
          n,
          full,
          items.length - full,
          Object.entries(y)
            .map(([k, v]) => k + "×" + v)
            .join("、"),
        ]);
      }
      if (!j || !["BTS", "BIGBANG"].includes(name)) continue;
      const ids = g.membershipIds.map((mid) => w.memberships[mid].personId);
      let writing = 0;
      for (const s of songs) {
        const c = s.music.contributors ?? {},
          has = (r) => c[r]?.some((x) => ids.includes(x));
        const lyric = !!has("作詞"),
          compose = !!has("作曲");
        if (lyric || compose) writing++;
        const all = new Set(Object.values(c).flat());
        const data = (credits[name] ??= {});
        [
          true,
          ids.some((x) => all.has(x)),
          lyric,
          compose,
          lyric || compose,
          has("編曲"),
          has("製作人"),
        ].forEach((v, i) => inc(data, i, v ? 1 : 0));
        for (const id of ids)
          inc(
            members,
            name + " " + w.people[id].identity.stage,
            Number(all.has(id)),
          );
      }
      assert(writing > n / 2);
    }
    for (const [key, value] of Object.entries({
      頂流曲數: top,
      非頂流曲數: 2000 + 1000 * j - top,
      資深僅一至三首: thin,
      低於一般參考: low,
      頂流低於高活動參考: lowHigh,
    }))
      add(stats, key, value);
    if (j) assert.equal(thin, 0);
    const inputs = historicalInputs(w);
    for (const [year, list] of Object.entries(w.annualHits)) {
      const batch = inputs.filter((x) => x.year === +year),
        eligible = batch.filter((x) => score(x) >= hitPolicy.minimum).length;
      const group = (years[j][year] ??= [[], [], []]);
      [batch.length, eligible, list.length].forEach((x, i) => group[i].push(x));
      assert(list.length >= Math.min(5, eligible) && list.length <= 8);
      if (list.length < 5) inc(short, j * 3 + (batch.length < 5 ? 0 : 1));
      if (!list.length) inc(short, j * 3 + 2);
      seeds.push([
        seed,
        2000 + 1000 * j,
        year,
        batch.length,
        eligible,
        list.length,
        albums.length,
      ]);
    }
  }
}
require("fs").writeFileSync(
  "docs/annual34.csv",
  "seed,songs,year,released,eligible,selected,totalReleases\n" +
    seeds.map((r) => r.join(",")).join("\n") +
    "\n",
);
console.log(
  "## 補修 A　作品分配\n\n同開局、種子 0–99，對照 40544c6 與本次補修。分布順序為最少／平均／中位／最多。單位為每事業歌曲數，各組按年資、原始等級、規模、事業身分分開計算。",
);
table(
  "分組|原 2,000|新 3,000",
  Object.keys(counts[1])
    .filter((k) => !Object.keys(coreTargets).some((n) => k.startsWith(n)))
    .sort()
    .map((k) => [k, ...counts.map((c) => dist(c[k]))]),
);
table(
  "核心團體|目標|舊曲量|新曲量|新正規專輯|符合目標次數",
  Object.entries(coreTargets).map(([name, [lo, hi]]) => [
    name,
    lo + "–" + hi,
    ...counts.map((c) => dist(c[name])),
    dist(counts[1][name + "正規"]),
    counts[1][name].filter((n) => n >= lo && n <= hi).length,
  ]),
);
table("種子 0|舊歌曲|新歌曲|正規|其他發行|年份×發行數", sample);
console.log("各種子發行物總數依序為 " + totals.join("、") + "。\n\n");
for (const [i, s] of counts.entries())
  console.log(
    (i ? "補修後" : "補修前") +
      "頂流占 " +
      pct(avg(s.頂流曲數), 2000 + 1000 * i) +
      "，非頂流占 " +
      pct(avg(s.非頂流曲數), 2000 + 1000 * i) +
      "。超過四年僅 1–3 首共 " +
      s.資深僅一至三首.reduce((a, b) => a + b) +
      " 例。低於一般下緣 " +
      s.低於一般參考.reduce((a, b) => a + b) +
      " 例，S 以上低於高活動下緣 " +
      s.頂流低於高活動參考.reduce((a, b) => a + b) +
      " 例。\n",
  );
console.log(
  "## 補修 D　年度評選\n\n[逐種子及年度原始數據](annual34.csv)。候選為具市場訊號且達 42 分者。表內為發行／有效／入選的各自分布。",
);
table(
  "年|舊發行|舊有效|舊入選|新發行|新有效|新入選",
  Object.keys(years[1]).map((y) => [
    y,
    ...years.flatMap((m) => m[y].map(dist)),
  ]),
);
table(
  "世界年度|發行不足五|發行足但有效不足五|其中零入選",
  [0, 1].map((j) => [
    j ? "補修後" : "補修前",
    ...[0, 1, 2].map((k) => short[3 * j + k] ?? 0),
  ]),
);
console.log(
  "## 補修 E　團員創作參與\n\n100 個世界，以曲目計算各職務聯集，外部署名不計。",
);
table(
  "團體|歌曲|任一|詞|曲|詞或曲|編曲|製作",
  Object.entries(credits).map(([name, m]) => [
    name,
    m[0],
    ...Object.values(m)
      .slice(1)
      .map((n) => pct(n, m[0])),
  ]),
);
table("團員|本團署名歌曲總數", Object.entries(members));
