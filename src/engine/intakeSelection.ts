import type { World } from "./model";
import type { Talent, Options } from "./recruitment";
import { draw, estimate, skills } from "./audition";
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
    const match = street
      ? 0.7 * looks + 0.3 * charm
      : 0.25 * looks + 0.15 * charm + 0.6 * performance;
    const quality =
      0.4 * match + 0.25 * performance + 0.35 * mean(t.potentials);
    const grade = (scout ? [51, 59, 68, 110] : [43, 51, 59, 68, 110]).findIndex(
      (n) => quality < n,
    );
    const preference = draw(w, company + t.id + "/preference")(0, 100);
    const rank =
      -Math.log(int(1, 1e7) / 10000001) /
      ((10 + match) ** 2 * (scout ? 1 : 1 + preference / 100));
    groups[grade].push({ t, rank, preference });
  }
  for (const g of groups) g.sort((a, b) => b.rank - a.rank);
  const received: Lead[] = [];
  for (let n = 0; n < count; n++) {
    const available = weights.map((v, i) => (groups[i].length ? v : 0));
    const total = available.reduce((a, b) => a + b, 0);
    if (!total) break;
    let roll = (int(0, 99999) * total) / 100000;
    const { t, preference } =
      groups[available.findIndex((v) => (roll -= v) < 0)].pop()!;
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
    const motives = [
      "希望獲得專業培訓",
      ...(artists ? ["喜歡旗下藝人的舞台"] : ["期待一起成長"]),
      ...(score >= 60 ? ["公司聲譽"] : ["尋找出道機會"]),
    ].slice(0, int(1, 3));
    const description = scout
      ? (street ? "在街頭交談時，" : "看過" + skills[best] + "練習後，") +
        (mean(estimates[4]) >= 65
          ? "很容易留下印象。"
          : "建議再觀察現場互動。") +
        (interest >= 65
          ? "對試鏡頗感興趣。"
          : interest >= 45
            ? "想再了解安排。"
            : "對試鏡還有些猶豫。")
      : "我是" +
        t.legal +
        "，這次想讓大家看看我的" +
        skills[best] +
        "練習。" +
        (t.trainedOn
          ? "曾接受練習生培訓。"
          : [
              "平常會錄下自己唱歌，再回聽練習。",
              "我會對著鏡子分段練習舞步。",
              "我平常會跟著伴奏練習咬字。",
            ][best]);
    const l: Lead = {
      id: "lead-" + ++s.serial,
      source,
      company,
      talent: t.id,
      date,
      until: plusDays(date, scout ? 6 : 13),
      method,
      description,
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
export function receive(w: World) {
  const r = w.recruitment!;
  const pool = [...r.pool, ...Object.values(r.candidates)].filter(
    (t) =>
      !w.people[t.id] && t.until > w.gameDate && age(t.birth, w.gameDate) <= 18,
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
