import { rank, type Grade } from "../data/content/core";
import type { Company, Person } from "./model";

export function strength(values: readonly number[]) {
  const six = values.length === 6 ? values : values.slice(0, 6);
  if (
    six.length !== 6 ||
    six.some((x) => !Number.isFinite(x) || x < 0 || x > 100)
  )
    throw Error("六項核心能力須介於 0 至 100");
  return six.reduce((a, b) => a + b, 0) / 6;
}
export type Policy = { homegrownGroupMinimum: number };
export function policy(company: Company): Policy {
  return (
    company.debutPolicy ?? {
      homegrownGroupMinimum: company.profile?.size === "四大娛樂公司" ? 80 : 65,
    }
  );
}
export function threshold(policy: Policy, homegrownGroup: boolean) {
  return homegrownGroup ? Math.max(65, policy.homegrownGroupMinimum) : 65;
}
type Candidate = {
  skills: readonly number[];
  trainedBy?: Company["id"];
  previouslyDebuted?: boolean;
};
export function qualifies(
  company: Company,
  candidate: Candidate,
  kind: "solo" | "group",
) {
  const home =
    kind === "group" &&
    candidate.trainedBy === company.id &&
    !candidate.previouslyDebuted;
  return strength(candidate.skills) >= threshold(policy(company), home);
}
export function rosterQualifies(company: Company, members: Candidate[]) {
  return (
    members.length > 0 && members.every((m) => qualifies(company, m, "group"))
  );
}
export function initialMinimum(p: Person, company: Company, grade?: Grade) {
  if (!p.debutOn || p.retired || p.archived) return 0;
  return Math.max(
    threshold(
      policy(company),
      !!grade && p.debutCompanyId === company.id && p.trainedBy === company.id,
    ),
    grade && rank(grade) >= rank("S") ? 85 : 0,
  );
}
const locked: Record<string, number[]> = {
  RUNE: [88, 86, 55, 96, 100, 94],
  JIWOO: [96, 90, 60, 99, 90, 99],
};
// Only used while constructing a new starting roster. Prefer strengths
// and stage presence, preserving lower scores in secondary disciplines.
export function balanceInitial(p: Person, minimum: number, group?: string) {
  const profile = p.profile!,
    stage = p.identity!.stage;
  if (group === "BTS" && locked[stage]) {
    profile.skills = locked[stage].slice();
    return;
  }
  const v = profile.skills;
  const caps = [100, 100, 100, 100, group === "BTS" ? 89 : 100, 100];
  v[4] =
    group === "TWICE" && stage === "YUNFEI" ? 100 : Math.min(v[4], caps[4]);
  const special = [/主唱/, /主舞/, /主Rapper/, /Center/, /門面/, /Center|綜藝/];
  const priorities = special.map((r, i) =>
    r.test(profile.position)
      ? 2.2
      : i === 3 || i === 5
        ? 1.35
        : v[i] < 55
          ? 0.65
          : 1,
  );
  const base = v.slice();
  const deficit = minimum * 6 - v.reduce((a, b) => a + b, 0);
  if (deficit <= 0) return;
  const bonus = Math.floor((base[0] + base[3] + base[5]) % 19);
  for (let n = 0; n < deficit + bonus; n++) {
    let best = -1,
      score = -1;
    for (let i = 0; i < 6; i++) {
      if (v[i] >= caps[i]) continue;
      const priority =
        (priorities[i] * (1 - v[i] / 110)) / (1 + v[i] - base[i]);
      if (priority > score) {
        best = i;
        score = priority;
      }
    }
    if (best < 0) break;
    v[best]++;
  }
}
export function relativePopularity(share: number, all: number[]) {
  const maximum = Math.max(0, ...all);
  return {
    score: maximum ? (100 * share) / maximum : 0,
    rank: 1 + all.filter((s) => s > share).length,
    share,
  };
}

// GAME_BALANCE bands conditioned on a skill already observed at game start.
const bands = [
  [0, 39, 100],
  [40, 59, 300],
  [60, 74, 350],
  [75, 84, 180],
  [85, 94, 65],
  [95, 100, 5],
];
const conditional = Array.from({ length: 101 }, (_, score) => {
  let mass = 0;
  return bands
    .filter(([, hi]) => hi >= score)
    .map(([lo, hi, weight]) => {
      const min = Math.max(lo, score);
      mass += (weight * (hi - min + 1)) / (hi - lo + 1);
      return { min, hi, mass };
    });
});
export function ceiling(
  score: number,
  int: (lo: number, hi: number) => number,
) {
  const options = conditional[score],
    pick = (int(0, 99999) / 100000) * options.at(-1)!.mass;
  const { min, hi } = options.find((o) => o.mass > pick)!;
  return int(min, hi);
}
