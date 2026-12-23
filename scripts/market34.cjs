// node scripts/market34.cjs <compiled engine directory> [legacy engine directories...]
const fs = require("node:fs"),
  assert = require("node:assert/strict"),
  path = require("node:path");
const root = path.resolve(process.argv[2]),
  { annualBase, coreTargets, yearsBand } = require(root + "/discography");
const old = fs
  .readFileSync("docs/annual34.csv", "utf8")
  .trim()
  .split("\n")
  .map((l) => l.split(",").map(Number))
  .filter((r) => r[1] === 3000);
const rows = [],
  history = [],
  bins = {},
  csv = [
    "seed,mode,year,base,before,songs,deltaPct,releases,acts,active,disbanded,retired,candidates,hits",
  ];
const sum = (a) => a.reduce((x, y) => x + y, 0),
  mean = (a) => sum(a) / a.length,
  fmt = (x) => x.toFixed(2),
  pct = (x) => fmt(x * 100) + "%",
  stats = (a) => {
    a.sort((a, b) => a - b);
    return [
      a[0],
      fmt(mean(a)),
      (a[Math.floor(a.length / 2)] + a[Math.ceil(a.length / 2) - 1]) / 2,
      a.at(-1),
    ];
  };
const table = (header, data) =>
  console.log(
    "\n" +
      header +
      "\n" +
      header
        .split("|")
        .map(() => "---")
        .join("|") +
      "\n" +
      data.map((a) => a.join("|")).join("\n") +
      "\n",
  );
let top = 0,
  n = 0,
  senior = 0,
  exceptions = 0,
  arch = 0,
  out = 0;
for (let seed = 0; seed < 100; seed++) {
  const setup = {
    mode: seed % 5,
    name: "星空",
    ceo: "韓青",
    color: "#C15C8C",
    difficulty: "normal",
  };
  if (seed < 5)
    for (const dir of process.argv.slice(3)) {
      const before = require(path.resolve(dir, "world")).generate(setup, seed),
        json = JSON.stringify(before);
      const migrated = require(root + "/migration").migrate(before);
      assert.equal(JSON.stringify(before) === json, true);
      if (before.dataRevision === 4)
        assert.equal(JSON.stringify(migrated) === json, true);
      for (const s of Object.values(before.songs)) {
        const t = migrated.songs[s.id];
        assert(t && t.title === s.title && t.releasedOn === s.releasedOn);
      }
      assert.equal(require(root + "/migration").migrate(migrated), migrated);
    }
  const w = require(root + "/world").generate(setup, seed),
    values = Object.values,
    { validate, summary } = require(root + "/summary");
  validate(w);
  assert.deepEqual(values(summary(w).stats), [35, 80, 450, 40, 300, 150, 3000]);
  const songs = values(w.songs),
    albums = values(w.albums),
    groups = values(w.groups),
    people = values(w.people),
    hits = new Set(values(w.annualHits).flat());
  assert.equal(new Set(songs.map((s) => s.id)).size, 3000);
  assert.equal(groups.filter((g) => g.brand.history).length, 20);
  assert(groups.find((g) => g.name === "WILD CARD").brand.history);
  assert.equal(people.filter((p) => p.retirement).length, 15);
  const acts = new Map();
  for (const a of albums) {
    const id = a.performerId,
      g = w.groups[id],
      p = w.people[id],
      h = g?.brand.history ?? p?.retirement,
      company = w.companies[a.companyId],
      date = g?.debutOn ?? p.debutOn;
    assert(
      company &&
        a.releasedOn >= date &&
        a.releasedOn <= (h?.end ?? "2019-12-31"),
    );
    for (const t of a.tracks)
      assert(
        w.songs[t].performerId === id && w.songs[t].releasedOn === a.releasedOn,
      );
    if (!acts.has(id))
      acts.set(id, {
        name: g?.name ?? p.identity.stage,
        company: company.name,
        date,
        h,
        grade: g?.brand.grade ?? p.profile.soloGrade,
        kind: h ? (g ? "解散" : "退役") : "現役",
        songs: 0,
        full: 0,
        hits: 0,
      });
    const act = acts.get(id);
    act.full += +(a.type === "Full Album");
  }
  assert.equal(acts.size, 155);
  for (const s of songs) {
    const act = acts.get(s.performerId);
    act.songs++;
    act.hits += +hits.has(s.id);
  }
  assert.equal(
    new Set([...acts.values()].map((a) => a.name.toUpperCase())).size,
    155,
  );
  for (const {
    name,
    company,
    date,
    h,
    grade,
    kind,
    songs: k,
    full,
    hits,
  } of acts.values()) {
    const years =
      (Date.parse(h?.end ?? "2019-12-31") - Date.parse(date)) / 31557600000;
    const bin = (key) => (bins[key] ??= []).push(k);
    bin(
      kind +
        "年資 " +
        ["<1", "1–2", "2–4", "4–7", "7–10", "10–15", "15+"][yearsBand(years)],
    );
    if (coreTargets[name]) {
      bin("核心 " + name);
      const [lo, hi] = coreTargets[name];
      out += +(k < lo || k > hi);
    }
    if (h) {
      arch += k;
      bin(kind + "高峰 " + h.peak);
      bin(
        kind +
          "出道 " +
          Math.floor(+date.slice(0, 4) / 5) * 5 +
          "–" +
          (Math.floor(+date.slice(0, 4) / 5) * 5 + 4),
      );
      if (!seed)
        history.push([name, company, date, h.end, h.peak, k, full, hits]);
    } else if (grade.startsWith("S")) {
      assert(
        name === "Stray Kids"
          ? k >= 15 && k <= 20 && full >= 1
          : k >= 30 && full >= 2,
      );
      top += k;
      n++;
    }
    if (years > 4 && k <= 3) senior++;
  }
  annualBase.forEach((base, i) => {
    const year = 2000 + i,
      tracks = songs.filter((s) => s.releasedOn.startsWith(String(year))),
      count = tracks.length,
      selected = w.annualHits[year];
    assert(
      selected.length >= 5 &&
        selected.length <= 8 &&
        selected.every((id) => w.songs[id].releasedOn.startsWith(String(year))),
    );
    const before = old.find((r) => r[0] === seed && r[2] === year)[3],
      delta = count / base - 1;
    if (Math.abs(delta) > 0.150001) exceptions++;
    const row = [
      seed,
      setup.mode,
      year,
      base,
      before,
      count,
      fmt(delta * 100),
      albums.filter((a) => a.releasedOn.startsWith(String(year))).length,
      new Set(tracks.map((t) => t.performerId)).size,
      ...["現役", "解散", "退役"].map(
        (kind) =>
          tracks.filter((s) => acts.get(s.performerId).kind === kind).length,
      ),
      count,
      selected.length,
    ];
    csv.push(row.join(","));
    rows.push(row);
  });
}
fs.writeFileSync("docs/annual34_second.csv", csv.join("\n") + "\n");
console.log(
  "## G　第二次補修年度市場及歷史人口\n\n[原版 985a7a9](ACCEPTANCE_0.1.3.4_985a7a9.md) · [逐種子 CSV](annual34_second.csv)。種子 0–99，開局序號取種子除以五的餘數。補修前取 annual34.csv 的 3,000 首組。下表偏差為均值相對基準，標準差採母體，發行物起各欄為每世界平均。所有新歌皆具當年有效訊號。",
);
const byYear = annualBase.map((b, i) => {
  const a = rows.filter((r) => r[2] === 2000 + i),
    col = (j) => a.map((r) => r[j]),
    avg = (j) => fmt(mean(col(j))),
    k = col(5),
    m = mean(k);
  return [
    2000 + i,
    b,
    avg(4),
    ...stats(k),
    fmt(Math.sqrt(mean(k.map((x) => (x - m) ** 2)))),
    pct(m / b - 1),
    ...[7, 8, 9, 10, 11].map(avg),
    stats(col(13)).join("/"),
  ];
});
table(
  "年度|基準|舊均|最少|平均|中位|最多|標準差|偏差|發行物|事業|現役曲|解散曲|退役曲|熱門最少／均／中／最多",
  byYear,
);
table(
  "期間|前|後",
  [0, 5, 10, 15].map((i) => [
    2000 + i + "–" + (2004 + i),
    ...[4, 5].map((j) =>
      pct(
        sum(
          rows
            .filter((r) => r[2] >= 2000 + i && r[2] < 2005 + i)
            .map((r) => r[j]),
        ) / 300000,
      ),
    ),
  ]),
);
console.log(
  "首尾均量比 " +
    fmt(byYear[19][4] / byYear[0][4]) +
    "，逾 ±15% 年次 " +
    exceptions +
    "。現役 S 以上 " +
    n +
    " 次均符合 30 首及兩張正規，佔 " +
    pct(top / 300000) +
    "，其餘現役 " +
    pct(1 - (top + arch) / 300000) +
    "，封存 " +
    pct(arch / 300000) +
    "。逾四年僅一至三曲 " +
    senior +
    " 次，核心區間外 " +
    out +
    " 次。",
);
table("種子 0 歷史事業|公司|出道|結束|高峰|歌曲|正規|熱門", history);
table(
  "分類|事業次數|最少曲|平均曲|中位曲|最多曲",
  Object.keys(bins)
    .sort()
    .map((k) => [k, bins[k].length, ...stats(bins[k])]),
);
