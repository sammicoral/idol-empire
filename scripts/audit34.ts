import { families } from "../src/engine/discography";
import { style } from "../src/engine/music";
import assert from "node:assert/strict";
import { writeFileSync, existsSync, readFileSync } from "node:fs";
import { generate } from "../src/engine/world";
import { validate } from "../src/engine/summary";
import { initialMinimum, effective, strength } from "../src/engine/ability";
import { core, rank, skillLabels } from "../src/data/content/core";
import { hitIndex } from "../src/engine/hits";
import type { Song, Album, Person } from "../src/engine/model";
import { fixedWriting } from "../src/engine/careers";
const sections: string[] = [
  "# V0.1.3.4 世界驗收",
  "種子 0–99，每個開局 20 次。核心、作品及年度範例取種子 0。統計由 npm run audit:world 產生。",
];
const fmt = (v: number) => v.toFixed(2);
const percent = (n: number, d: number) => fmt((100 * n) / d) + "%";
const mean = (v: number[]) => v.reduce((s, n) => s + n, 0) / v.length;
function table(header: string, rows: unknown[][]) {
  return [
    header,
    header
      .split("|")
      .map(() => "---")
      .join("|"),
    ...rows.map((r) => r.join(" | ")),
  ].join("\n");
}
const ratios = new Map<string, [number, number]>();
const distributions = new Map<string, number[]>();
function sample(key: string, value: number) {
  if (!distributions.has(key)) distributions.set(key, []);
  distributions.get(key)!.push(value);
}
function ratio(key: string, yes: boolean) {
  const pair = ratios.get(key) ?? [0, 0];
  pair[1]++;
  if (yes) pair[0]++;
  ratios.set(key, pair);
}
const combos: Record<string, number> = {},
  years: Record<string, number[]> = {},
  grades: Record<string, number> = {};
const checks = [0, 0, 0, 0];
const manualLooks = new Set(
  core.flatMap((g) =>
    g[9].filter((m) => m.skills || m.stage === "YUNFEI").map((m) => m.stage),
  ),
);
let girls = 0,
  stars = 0,
  creditCount = 0,
  tracks = 0;
const releases: number[] = [],
  times: number[] = [],
  sizes: number[] = [];
const examples = new Map<string, string>();
for (let seed = 0; seed < 100; seed++) {
  const start = performance.now();
  const w = generate(
    {
      mode: seed % 5,
      name: "星空",
      ceo: "韓青",
      difficulty: "normal",
      color: "#C15C8C",
    },
    seed,
  );
  times.push(performance.now() - start);
  sizes.push(Buffer.byteLength(JSON.stringify(w)));
  validate(w);
  const albums = Object.values(w.albums!),
    songs = Object.values(w.songs),
    groups = Object.values(w.groups);
  assert.equal(songs.length, 3500);
  releases.push(albums.length);
  const byAct = new Map<string, Album[]>();
  for (const a of albums) {
    const list = byAct.get(a.performerId) ?? [];
    list.push(a);
    byAct.set(a.performerId, list);
  }
  const acts = new Map<string, { name: string; grade: string }>();
  const direct: unknown[][] = [],
    top: unknown[][] = [],
    styles: unknown[][] = [];
  for (const g of groups)
    acts.set(g.id, { name: g.name, grade: g.brand!.grade });
  for (const p of Object.values(w.people))
    if (p.retired)
      acts.set(p.id, { name: p.identity!.stage, grade: p.profile!.soloGrade! });
  for (const c of Object.values(w.contracts)) {
    const p = w.people[c.personId],
      profile = p.profile;
    if (!profile || p.archived || p.retired) continue;
    const g = c.groupId ? w.groups[c.groupId] : undefined;
    const grade = g?.brand?.grade ?? profile.soloGrade;
    const company = w.companies[c.companyId];
    const has = profile.creation != null;
    const type = !p.debutOn ? "練習生" : g ? "團員" : "獨立 Solo";
    ratio(type, has);
    if (!manualLooks.has(p.identity!.stage))
      ratio("隨機外貌 100", profile.skills[4] === 100);
    if (has) {
      assert(
        profile.creation! >= 50 &&
          profile.creation! <=
            (g?.name === "BIGBANG" && p.identity!.stage === "KNOX" ? 100 : 99),
      );
      sample(type + "創作", profile.creation!);
    }
    const score = strength(profile.skills, profile);
    sample(type + "綜合實力", score);
    const skills = effective(profile.skills, profile);
    for (const label of skillLabels)
      if (Object.hasOwn(skills, label)) sample(type + label, skills[label]);
    if (!p.debutOn) continue;
    ratio("現役全體", has);
    ratio(company.profile?.size ?? "玩家公司", has);
    ratio(
      /製作|創作|獨立|Hip-hop/.test(company.profile?.focus ?? "")
        ? "創作導向公司"
        : "其他公司",
      has,
    );
    assert(score >= initialMinimum(p, company, g?.brand?.grade));
    const applies = [
      true,
      !!g &&
        company.profile?.size === "娛樂龍頭公司" &&
        p.trainedBy === p.debutCompanyId,
      !!g && rank(grade!) >= 6,
      !g && rank(grade!) >= 6,
    ];
    applies.forEach((ok, i) => {
      if (ok) {
        checks[i]++;
        assert(score >= [65, 75, 80, 80][i]);
      }
    });
    if (g?.brand?.gender === "女") {
      girls++;
      assert(profile.skills[4] >= 75);
    }
    if (!g) {
      assert.equal(Object.keys(skills).length, 5);
      acts.set(p.id, { name: p.identity!.stage, grade: grade! });
      const label = Object.keys(skills).slice(0, 2).join("＋");
      combos[label] = (combos[label] ?? 0) + 1;
      if (!seed && rank(grade!) >= 6)
        direct.push([
          p.identity!.stage,
          grade,
          ...Object.entries(skills).map(([k, v]) => k + " " + v),
          fmt(score),
        ]);
    }
  }
  for (const [id, act] of acts) {
    const group = w.groups[id as keyof typeof w.groups];
    const catalogue = byAct.get(id)!;
    const music = catalogue.flatMap((a) => a.tracks.map((t) => w.songs[t]));
    const full = catalogue.filter((a) => a.type === "Full Album").length;
    const members =
      group?.membershipIds.map((k) => w.people[w.memberships[k].personId]) ??
      [];
    if (act.grade.startsWith("S")) {
      stars++;
      assert(
        group?.name === "Stray Kids"
          ? music.length >= 15 && music.length <= 20 && full >= 1
          : music.length >= 30 && full >= 2,
      );
      if (!seed) top.push([act.name, act.grade, music.length, full]);
    }
    if (group && !group.naming && !seed) {
      const genres: Record<string, number> = {};
      for (const song of music) {
        const genre = song.music!.genre;
        genres[genre] = (genres[genre] ?? 0) + 1;
      }
      styles.push([
        act.name,
        Object.entries(genres)
          .sort((a, b) => b[1] - a[1])
          .map(([k, n]) => k + " " + n)
          .join("、"),
      ]);
    }
    const written = (s: Song) =>
      Object.values(s.music!.contributors ?? {}).flat();
    if (fixedWriting[act.name]) {
      const n = music.filter((s) =>
        written(s).some((pid) => members.some((p) => p.id === pid)),
      ).length;
      const lyricsOrMusic = music.filter((s) =>
        ["作詞", "作曲"].some((role) =>
          s.music!.contributors?.[role]?.some((pid) =>
            members.some((p) => p.id === pid),
          ),
        ),
      ).length;
      assert(lyricsOrMusic > music.length / 2);
      sample(
        act.name + "團員詞或曲參與率（%）",
        (100 * lyricsOrMusic) / music.length,
      );
      const lower = act.name === "BTS" ? 0.75 : 0.8;
      assert(n / music.length >= lower && n / music.length <= lower + 0.150001);
      sample(act.name + "創作參與率（%）", (100 * n) / music.length);
      if (!seed) {
        const scores = members.map((p) =>
          strength(p.profile!.skills, p.profile),
        );
        sections.push(
          "## " + (act.name === "BTS" ? "A" : "B") + "　" + act.name,
          "團平均 " +
            fmt(mean(scores)) +
            "，成員參與 " +
            n +
            "／" +
            music.length +
            " 首（" +
            percent(n, music.length) +
            "）。",
          table(
            "藝名|歌唱|舞蹈|Rap|表現力|外貌|魅力|創作|六項平均|加分|綜合|人氣占比|外貌排名|署名歌曲",
            members.map((p, i) => {
              const f = p.profile!;
              return [
                p.identity!.stage,
                ...f.skills,
                f.creation ?? "無",
                fmt(strength(f.skills)),
                fmt((f.creation ?? 0) * 0.05),
                fmt(scores[i]),
                f.share + "%",
                1 +
                  members.filter((m) => m.profile!.skills[4] > f.skills[4])
                    .length,
                music.filter((s) => written(s).includes(p.id)).length,
              ];
            }),
          ),
        );
      }
    }
  }
  for (const s of songs) {
    tracks++;
    const m = s.music!;
    assert(m.genre && !("secondary" in m) && !("peak" in m));
    const album = w.albums![m.albumId];
    const actGroup = w.groups[s.performerId as keyof typeof w.groups];
    if (album.tracks.length >= 4) {
      const concept =
        actGroup?.brand?.concepts[0] ??
        w.people[s.performerId as Person["id"]].profile!.style!;
      ratio("專輯主曲風與相近曲風", families[style(concept)].includes(m.genre));
      ratio("專輯同曲風", album.genre === m.genre);
    }
    for (const id of Object.values(m.contributors ?? {}).flat()) {
      creditCount++;
      const p = w.people[id];
      assert(
        p.profile?.creation &&
          p.debutOn &&
          p.debutOn <= s.releasedOn &&
          p.birthDate < s.releasedOn,
      );
      const group = w.groups[s.performerId as keyof typeof w.groups];
      if (
        group &&
        group.membershipIds.some((mid) => w.memberships[mid].personId === id)
      )
        assert(
          group.membershipIds.some((mid) => {
            const x = w.memberships[mid];
            return (
              x.personId === id &&
              x.joinedOn <= s.releasedOn &&
              (!x.leftOn || x.leftOn > s.releasedOn)
            );
          }),
        );
    }
  }
  const hits = hitIndex(w);
  for (const [year, ids] of Object.entries(w.annualHits!)) {
    (years[year] ??= []).push(ids.length);
    const labels = new Map<string, string>();
    for (const sid of ids) {
      const s = w.songs[sid],
        a = acts.get(s.performerId)!,
        album = w.albums![s.music!.albumId];
      grades[a.grade] = (grades[a.grade] ?? 0) + 1;
      assert(
        !["E", "F"].includes(
          hits.grade(
            s.performerId,
            w.groups[s.performerId as keyof typeof w.groups]?.brand?.grade ??
              w.people[s.performerId as Person["id"]]?.profile?.soloGrade,
          )!,
        ),
      );
      const text = a.name + "《" + s.title + "》";
      for (const [k, id] of [
        ["同事業", s.performerId],
        ["同專輯", album.id],
      ]) {
        if (labels.has(id) && !examples.has(k))
          examples.set(k, [seed, year, labels.get(id), text].join(" · "));
        labels.set(id, text);
      }
      if (!s.music!.lead && !examples.has("收錄曲"))
        examples.set("收錄曲", seed + " · " + year + " · " + text);
      if (!a.grade.startsWith("S") && !examples.has("非頂流"))
        examples.set(
          "非頂流",
          seed + " · " + year + " · " + text + " · " + a.grade,
        );
    }
  }
  if (!seed)
    sections.push(
      "## C　獨立 Solo 範例",
      table("藝名|等級|主項|次項|表現力|外貌|魅力|綜合", direct),
      "## D　歷史作品",
      "共 " +
        songs.length +
        " 首、" +
        albums.length +
        " 張發行物，正規專輯 " +
        albums.filter((a) => a.type === "Full Album").length +
        " 張。",
      table("事業|等級|歌曲|正規專輯", top),
      table("核心團體|曲風與曲數", styles),
      "## E　年度熱門歌曲",
      "2019 年全數入選作品，依歌曲 ID 展示。",
      table(
        "作品|演出者|發行物|類別",
        w
          .annualHits![2019].slice()
          .sort()
          .map((id) => {
            const s = w.songs[id];
            return [
              s.title,
              acts.get(s.performerId)!.name,
              w.albums![s.music!.albumId].title,
              s.music!.lead ? "主打" : "收錄曲",
            ];
          }),
      ),
    );
}
sections.splice(2, 6, ...sections.slice(5, 8), ...sections.slice(2, 5));
assert.equal(examples.size, 4);
sections.push(
  table(
    "年度|種子 0|最少|平均|最多",
    Object.entries(years).map(([year, v]) => [
      year,
      v[0],
      Math.min(...v),
      fmt(mean(v)),
      Math.max(...v),
    ]),
  ),
  "按開局原始人氣分級統計入選歌曲，非評選輸入。" +
    Object.entries(grades)
      .map(([k, n]) => k + " " + n)
      .join("、") +
    "。所有入選事業套用 D 級下限後均達標。",
  table("情形|種子、年度及作品", Array.from(examples)),
  "## F　跨種子統計",
  "每種開局 20 組。發行物 " +
    Math.min(...releases) +
    "–" +
    Math.max(...releases) +
    " 張。以下分布均只納入適用角色。",
  table(
    "檢查|樣本|違規",
    [
      "現役 65",
      "龍頭自培 75",
      "頂流團員 80",
      "頂流 Solo 80",
      "女團外貌 75",
      "頂流曲量與正規專輯",
      "曲目與關聯",
      "藝人創作署名",
    ].map((k, i) => [k, [...checks, girls, stars, tracks, creditCount][i], 0]),
  ),
  table("獨立 Solo 組合|人次", Object.entries(combos)),
  table(
    "創作資格或指定事件|符合|樣本|比例",
    [...ratios].map(([k, [x, n]]) => [k, x, n, percent(x, n)]),
  ),
  table(
    "分布|樣本|最小|中位|平均|最大",
    [...distributions].map(([k, v]) => {
      v.sort((a, b) => a - b);
      return [
        k,
        v.length,
        fmt(v[0]),
        fmt((v[(v.length - 1) >> 1] + v[v.length >> 1]) / 2),
        fmt(mean(v)),
        fmt(v.at(-1)!),
      ];
    }),
  ),
);
console.log("平均時間、位元組", mean(times), mean(sizes));
const report = "docs/ACCEPTANCE_0.1.3.4.md";
const extra = existsSync(report)
  ? readFileSync(report, "utf8").split("\n## G　")[1]
  : undefined;
if (extra) sections.push("## G　" + extra.trimEnd());
writeFileSync(report, sections.join("\n\n") + "\n");
