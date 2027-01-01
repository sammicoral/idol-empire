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
  specialty: number,
) {
  const score =
    (street
      ? 70 * looks + 30 * charm
      : 30 * looks + 15 * charm + 20 * performance + 35 * specialty) / 100;
  const grade =
    (street ? [70, 75, 80, 90] : [60, 65, 75, 85]).filter((n) => score >= n)
      .length - 1;
  return { grade: (street ? looks < 80 : specialty < 75) ? -1 : grade, score };
}
export function fallback<T>(groups: T[][], grade: number) {
  while (grade >= 0 && !groups[grade].length) grade--;
  return grade;
}
// The stored first reaction and invitation chance share the same interest score.
export function trialChance(score: number) {
  const points = [
    [0, 5],
    [45, 55],
    [65, 86],
    [100, 98],
  ];
  for (let i = 1; i < points.length; i++) {
    const [x, y] = points[i - 1],
      [end, high] = points[i];
    if (score <= end) return y + ((score - x) * (high - y)) / (end - x);
  }
  return 98;
}
export function streetEligible(w: World, t: Talent) {
  const b = w.bodies?.[t.id];
  if (!b) return true;
  return b.kind === "height"
    ? age(t.birth, w.gameDate) < 18 || Math.round(b.adult) >= 170
    : b.category !== 4;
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
  const venues = [
    ["聲樂教室", "歌唱比賽"],
    ["舞蹈教室", "校園舞蹈展演"],
    ["Rap 練習室", "饒舌交流活動"],
  ];
  const venueDraw =
    scout && !street
      ? draw(w, company + date + scout.person + "/venue")
      : undefined;
  const discipline = venueDraw?.(0, 2);
  const professionalPlace =
    discipline === undefined ? undefined : venues[discipline][venueDraw!(0, 1)];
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
      (street && !streetEligible(w, t)) ||
      (!scout && (active.get(t.id) ?? 0) >= 3) ||
      (scout &&
        ((scout.region === "國內") !== (t.residence === "韓國") ||
          (scout.gender !== "不限" && t.identity.gender !== scout.gender)))
    )
      continue;
    const looks = talentLooks(w, t).actual,
      charm = t.skills[5],
      performance = mean(t.skills.slice(0, 4));
    const discoveryScore = discovery(
      !!street,
      looks,
      charm,
      performance,
      t.skills[discipline ?? 0],
    );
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
  const usedLines = new Set<string>();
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
    const best =
      discipline ??
      t.skills.slice(0, 3).indexOf(Math.max(...t.skills.slice(0, 3)));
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
    const freshLine = (lines: string[]) => {
      const unused = lines.filter((line) => !usedLines.has(line));
      const chosen = pick(unused.length ? unused : lines);
      usedLines.add(chosen);
      return chosen;
    };
    const motives = [
      freshLine([
        "我想學會在台上臨時出錯的時候，怎麼接著演下去。",
        "自己練久了，有時候連哪裡不對都聽不出來，想請老師指點。",
        "我想試試跟別人一起排練，學著配合大家的節奏。",
        "想知道自己離站上舞台還有多遠。",
        "比起一個人摸索，我更希望有固定的練習目標。",
        "想學怎麼把一首歌從頭到尾完整地表演出來。",
        "我想找出最適合自己的風格，試試以前沒接觸過的曲子。",
        artists
          ? "我很好奇你們的藝人平常怎麼準備舞台，也想跟著學。"
          : "想在新團隊裡一起從頭開始。",
        score >= 60
          ? "我很在意去哪裡受訓，你們公司的口碑讓我想來試試。"
          : "我想認真試一次，看看自己能不能走表演這條路。",
      ]),
    ];
    // Preserve the existing copy stream for non-scout applications.
    const venue = street
      ? pick(["商業街區", "購物中心", "公共廣場"])
      : (professionalPlace ?? pick(venues[best]));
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
        ? freshLine([
            "寄出前我又看了好幾次影片。",
            "平常不太敢在大家面前表演，對著鏡頭反而自在些。",
            "有點不好意思，先讓你們看看我練的片段。",
          ])
        : age(t.birth, date) < 15
          ? freshLine([
              "嗨，我是" + t.legal + "！",
              "我一聽到喜歡的歌就停不下來！",
              "這段是我最近最愛練的！",
            ])
          : style === "外向"
            ? freshLine([
                "哈囉！我叫" + t.legal + "。",
                "先說好，講到音樂我就會話很多！",
                "我最開心的時候就是有人願意看我表演。",
              ])
            : freshLine([
                "我是" + t.legal + "。",
                "",
                "比起說自己擅長什麼，我比較想直接表演給你們看。",
              ]);
    const practice = freshLine(
      [
        [
          "我最喜歡唱慢歌，尤其是最後一句慢慢收尾的地方。",
          "有時一句歌詞換個唱法，感覺就完全不同了。",
          "我喜歡把伴奏關掉，聽自己有沒有唱偏。",
          "我常邊走邊哼歌，回家才發現一路都在唱同一句。",
          "聽到合聲就想跟著唱另一個聲部。",
        ],
        [
          "看舞台影片時，我第一眼總是看腳步。",
          "我習慣先慢慢數拍子，熟了才跟原速。",
          "我喜歡拿同一段舞配不同的歌，試試看哪個更順。",
          "等車的時候我也會偷偷比一下手勢。",
          "每次學會一個轉身，我都想趕快接著跳下一段。",
        ],
        [
          "我最愛找聽起來很像、意思卻完全不同的字來押韻。",
          "我常拿今天發生的小事配著節拍念。",
          "有時候故意空一拍，下一句反而更有力。",
          "聽歌時我會先注意每一句怎麼收尾。",
          "我喜歡試著把一大串詞念清楚，再一點點加快。",
        ],
      ][best],
    );
    const description = scout
      ? observation
      : intro +
        practice +
        (t.trainedOn
          ? "我以前當過練習生，還想再試一次。"
          : t.support >= 3 && write(0, 1)
            ? pick([
                "家裡知道我報名，還幫我加油了。",
                "家人也支持我來試試。",
                "",
              ])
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
      chance: scout ? trialChance(interest) : 100,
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
  if (opening || w.gameDate === "2020-01-05") return;
  const r = w.recruitment!;
  const pool = [...r.pool, ...Object.values(r.candidates)].filter(
    (t) =>
      !r.market?.entries[t.id] &&
      !w.people[t.id] &&
      t.until > w.gameDate &&
      age(t.birth, w.gameDate) <= 18,
  );
  for (const scout of w.intake!.scouts)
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
