import type { World } from "./model";
import type { Talent, Options } from "./recruitment";
import { draw, estimate, skills, traits } from "./audition";
import { age, plusDays } from "./calendar";
import { talentLooks } from "./physique";
import {
  type Scout,
  type Lead,
  type Channel,
  agenda,
  notify,
  invite,
  canInvite,
} from "./intake";
type Company = World["playerCompanyId"];
export const scouting = [
  [20, 55, 35, 9, 1],
  [30, 45, 40, 13, 2],
  [45, 30, 45, 22, 3],
  [60, 20, 45, 30, 5],
  [75, 10, 45, 37, 8],
];
export const volumes = [
  [0, 2],
  [1, 3],
  [2, 5],
  [3, 6],
  [5, 9],
];
const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
export function appeal(w: World, id: Company) {
  const roster = Object.values(w.contracts).filter(
    (c) => c.companyId === id && c.status === "active",
  );
  const artists = roster.filter(
    (c) => c.kind === "artist" || c.kind === "solo",
  );
  const fame = artists.map((c) =>
    ["F", "E", "D", "C", "B", "A", "S", "SS", "SSS"].indexOf(
      (c.groupId
        ? w.groups[c.groupId].brand?.grade
        : w.people[c.personId].profile?.soloGrade) ?? "F",
    ),
  );
  const reputation = Math.min(95, 35 + artists.length * 3);
  const resources = Math.min(
    95,
    35 + roster.filter((c) => c.kind === "staff").length * 4,
  );
  const score =
    0.35 * (fame.length ? mean(fame) * 12.5 : 0) +
    0.3 * reputation +
    0.25 * resources +
    5;
  return {
    score,
    reputation,
    artists: artists.length,
    tier: [30, 45, 60, 75, 101].findIndex((n) => score < n),
  };
}
export function automatic(
  l: Pick<Lead, "estimates">,
  gender: Options["gender"],
  f: NonNullable<World["intake"]>["auto"],
) {
  if (!f || (f.gender !== "不限" && f.gender !== gender)) return false;
  const i = ["Vocal", "Dance", "Rap", "", "", "創作"].indexOf(f.focus);
  const mids = Object.values(l.estimates).map(mean);
  if (i >= 0) return !!l.estimates[i] && mean(l.estimates[i]) >= 60;
  return f.focus === "均衡"
    ? (mean(mids) + Math.min(...mids)) / 2 >= 60
    : mean(mids) >= 60;
}
export function discovery(
  street: boolean,
  looks: number,
  charm: number,
  performance: number,
) {
  const score =
    (street
      ? 70 * looks + 30 * charm
      : 25 * looks + 15 * charm + 60 * performance) / 100;
  const grade =
    (street ? [70, 75, 80, 90] : [60, 65, 75, 85]).filter((n) => score >= n)
      .length - 1;
  return { grade, score };
}
export function fallback<T>(groups: T[][], grade: number) {
  while (grade >= 0 && !groups[grade].length) grade--;
  return grade;
}
function batch(w: World, company: Company, pool: Talent[], scout?: Scout) {
  const source: Channel = scout ? "星探發掘" : "自主報名";
  const s = w.intake!,
    date = w.gameDate,
    own = company === w.playerCompanyId;
  const int = draw(w, company + date + (scout?.person ?? source));
  const [chance, ...quality] =
    scouting[[40, 60, 80, 90, 101].findIndex((n) => (scout?.ability ?? 0) < n)];
  if (scout && int(1, 100) > chance) return;
  const street = scout && int(0, 1) === 0;
  const { score, tier, reputation, artists } = appeal(w, company);
  const count = scout ? 1 : int(volumes[tier][0], volumes[tier][1]);
  if (!count) return;
  const weights = scout
    ? quality
    : [30, 40, 22, 7, 1].map((v, i) => v * (1 + 0.09 * (tier - 2) * (i - 2)));
  const groups = weights.map(
    () => [] as { t: Talent; rank: number; preference: number }[],
  );
  const cooling = new Set(
    s.reports
      .filter(
        (l) =>
          l.company === company &&
          l.source === source &&
          (!l.coolUntil || l.coolUntil > date),
      )
      .map((l) => l.talent),
  );
  const active = new Map<string, number>();
  for (const l of s.reports)
    if (l.source === "自主報名" && l.status === "待處理")
      active.set(l.talent, (active.get(l.talent) ?? 0) + 1);
  for (const t of pool) {
    if (
      cooling.has(t.id) ||
      (!scout && (active.get(t.id) ?? 0) >= 3) ||
      (scout &&
        ((scout.region === "國內") !== (t.residence === "韓國") ||
          (scout.gender !== "不限" && t.identity.gender !== scout.gender)))
    )
      continue;
    const looks = talentLooks(w, t).actual,
      charm = t.skills[5],
      performance = mean(t.skills.slice(0, 4));
    const discoveryScore = discovery(!!street, looks, charm, performance);
    const match = scout
      ? discoveryScore.score
      : 0.25 * looks + 0.15 * charm + 0.6 * performance;
    const grade = scout
      ? discoveryScore.grade
      : [43, 51, 59, 68, 110].findIndex(
          (n) =>
            0.4 * match + 0.25 * performance + 0.35 * mean(t.potentials) < n,
        );
    if (grade < 0) continue;
    const preference = draw(w, company + t.id + "/preference")(0, 100);
    const rank =
      -Math.log(int(1, 1e7) / 10000001) /
      (scout ? match : (10 + match) ** 2 * (1 + preference / 100));
    groups[grade].push({ t, rank, preference });
  }
  for (const g of groups) g.sort((a, b) => b.rank - a.rank);
  const received: Lead[] = [];
  for (let n = 0; n < count; n++) {
    const available = scout
      ? weights
      : weights.map((v, i) => (groups[i].length ? v : 0));
    const total = available.reduce((a, b) => a + b, 0);
    if (!total) break;
    let roll = (int(0, 99999) * total) / 100000;
    const picked = available.findIndex((v) => (roll -= v) < 0);
    const grade = scout ? fallback(groups, picked) : picked;
    if (grade < 0) break;
    const { t, preference } = groups[grade].pop()!;
    const best = t.skills
      .slice(0, 3)
      .indexOf(Math.max(...t.skills.slice(0, 3)));
    const method = scout
      ? street
        ? "街頭發掘"
        : "專業場所"
      : skills[best] + "影片" + (t.creation !== null ? "、創作作品" : "");
    const estimates: Lead["estimates"] = {};
    for (const i of scout
      ? street
        ? [4]
        : [4, best]
      : t.creation === null
        ? [best]
        : [best, 5])
      estimates[i] = estimate(
        i === 5 ? t.creation! : t.skills[i === 4 ? 5 : i],
        scout?.ability ?? (own ? w.recruitment?.supervisor : undefined),
        int(0, 10000) / 10000,
      );
    const interest =
      0.4 * draw(w, t.id + "/idol")(0, 100) +
      0.25 * reputation +
      0.15 * t.support * 25 +
      0.1 * preference +
      0.1 * (scout?.ability ?? 0);
    const write = draw(w, company + t.id + date + "/copy");
    const pick = (a: string[]) => a[write(0, a.length - 1)];
    const motives = [
      pick([
        "想跟著老師有系統地練習。",
        "希望能有人指出我練習時沒注意到的問題。",
      ]),
      artists
        ? "看過公司藝人的舞台，也想學習他們的表演方式。"
        : "想和剛起步的團隊一起成長。",
      score >= 60
        ? "公司的口碑讓我想來試一試。"
        : "希望找到適合自己的出道機會。",
    ].slice(0, int(1, 3));
    const venue = street
      ? pick(["商業街區", "購物中心", "公共廣場"])
      : pick(
          [
            ["聲樂教室", "歌唱比賽"],
            ["舞蹈教室", "校園舞蹈展演"],
            ["Rap 練習室", "饒舌交流活動"],
          ][best],
        );
    const reaction = pick(
      interest >= 65
        ? [
            "很想試試，主動詢問了準備方式。",
            "對試鏡很感興趣，想知道哪天可以來。",
          ]
        : interest >= 45
          ? ["想先了解流程，再決定是否參加。", "願意聽聽安排，還沒有下定決心。"]
          : ["有些猶豫，希望留點時間考慮。", "目前對正式試鏡還沒有把握。"],
    );
    const observation = street
      ? mean(estimates[4]) >= 65
        ? pick([
            "在人群中很有辨識度，交談時也很吸引目光。",
            "第一眼就注意到了，互動時也讓人印象深刻。",
          ])
        : pick([
            "外型引人注意，建議再看看面對鏡頭時的表現。",
            "外型有特色，舞台上的感染力還需要實際確認。",
          ])
      : "在" +
        venue +
        "觀察了" +
        skills[best] +
        "表現，" +
        (mean(estimates[best]) >= 70
          ? [
              "音準和換氣都很穩。",
              "動作俐落，節拍抓得準。",
              "咬字清楚，節奏轉換很自然。",
            ][best]
          : pick(["建議在試鏡時再確認穩定度。", "想再看看不同曲風下的表現。"]));
    const topic = [
      ["清唱慢歌的第一段", "跟著鋼琴伴奏唱副歌", "演唱一段快歌"][write(0, 2)],
      ["翻跳一段街舞", "跟著音樂跳一段自己編的舞", "在鏡子前跳一段副歌"][
        write(0, 2)
      ],
      ["配著鼓點念一段自己的詞", "跟著伴奏翻唱一段 Rap", "無伴奏演出一段饒舌"][
        write(0, 2)
      ],
    ][best];
    const { style } = traits(w, t);
    const intro =
      style === "謹慎"
        ? "我有點緊張，還是決定把影片寄出來。"
        : age(t.birth, date) < 15
          ? "嗨！我是" + t.legal + "，這是我最近最喜歡練的片段！"
          : style === "外向"
            ? "大家好！我叫" + t.legal + "，很開心有機會介紹自己。"
            : "您好，我是" + t.legal + "。";
    const practice = t.trainedOn
      ? "以前當過練習生，現在想再挑戰一次。"
      : pick(
          [
            [
              "我會錄下自己的歌聲，回頭聽哪裡該換氣。",
              "練歌時我喜歡先把旋律哼熟。",
            ],
            ["我喜歡把舞步拆開，一拍一拍學。", "我會對著鏡子反覆練轉身。"],
            ["我常放慢伴奏練咬字。", "我會跟著鼓點試不同的押韻。"],
          ][best],
        );
    const description = scout
      ? observation
      : intro +
        practice +
        (t.creation !== null ? "這次也附上了自己的創作。" : "") +
        (t.support >= 3 && write(0, 1) ? "家人也很支持我。" : "") +
        (draw(w, t.id + "/idol")(0, 100) > 70
          ? "我真的很想站上舞台。"
          : write(0, 1)
            ? motives.at(-1)
            : "");
    const l: Lead = {
      id: "lead-" + ++s.serial,
      source,
      company,
      talent: t.id,
      date,
      until: plusDays(date, scout ? 6 : 13),
      method,
      description,
      residence: t.residence,
      ...(scout
        ? {
            discovery: {
              id: scout.person,
              name: w.people[scout.person].legalName,
              region: scout.region,
              place: t.residence + " · " + venue,
            },
            reaction,
          }
        : {
            works: {
              [best]: topic + "。",
              ...(t.creation !== null
                ? { 5: pick(["原創歌詞手稿", "旋律小樣", "自編伴奏 Demo"]) }
                : {}),
            },
          }),
      estimates,
      motives: scout ? [] : motives,
      chance: scout ? interest : 100,
      status: "待處理",
    };
    s.reports.push(l);
    received.push(l);
    if (
      canInvite(w, l) &&
      (own
        ? !scout &&
          w.recruitment?.supervisor !== undefined &&
          automatic(l, t.identity.gender, s.auto)
        : (w.companies[company].cashKRW ?? 0) > 1e9 &&
          mean(Object.values(estimates).map(mean)) >= 65)
    )
      invite(w, l, true);
  }
  if (received.length && own) {
    agenda(
      w,
      source,
      "batch:" + date,
      scout ? "處理星探報告" : "查看自主報名",
      2,
      received[0].until,
    );
    if (scout) notify(w, source, "新星探報告");
  }
}
export function receive(w: World, opening = false) {
  const r = w.recruitment!;
  const pool = [...r.pool, ...Object.values(r.candidates)].filter(
    (t) =>
      !w.people[t.id] && t.until > w.gameDate && age(t.birth, w.gameDate) <= 18,
  );
  for (const scout of opening ? [] : w.intake!.scouts)
    if (!scout.paused) batch(w, scout.company, pool, scout);
  if (+w.gameDate.slice(8) <= 7) {
    batch(w, w.playerCompanyId, pool);
    // Rotate the low-frequency NPC cohort across months.
    const m = +w.gameDate.slice(5, 7);
    for (const c of Object.values(w.companies))
      if (c.id !== w.playerCompanyId && Number(c.id.slice(8)) % 12 === m - 1)
        batch(w, c.id, pool);
  }
}
