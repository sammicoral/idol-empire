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
  if (company.profile?.size === "四大娛樂公司")
    return { homegrownGroupMinimum: 75 };
  return company.debutPolicy ?? { homegrownGroupMinimum: 65 };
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
    rank(grade ?? p.profile?.soloGrade ?? "F") >= rank("S") ? 80 : 0,
  );
}
export function relativePopularity(share: number, all: number[]) {
  return {
    tied: all.filter((s) => s === share).length > 1,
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
