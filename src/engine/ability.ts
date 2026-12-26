import { companySize } from "./companySize";
import { skillLabels } from "../data/content/core";
import { rank, type Grade } from "../data/content/core";
import type { Company, Person } from "./model";

type Structure = {
  actualLooks?: number;
  creation?: number | null;
  soloStructure?: "vocal" | "rap";
};
export function effective(values: readonly number[], mode: Structure = {}) {
  const labels = [...skillLabels, "創作"];
  const indices = mode.soloStructure
    ? [
        mode.soloStructure === "rap" ? 2 : 0,
        mode.creation != null ? 6 : 1,
        3,
        4,
        5,
      ]
    : [0, 1, 2, 3, 4, 5, ...(mode.creation != null ? [6] : [])];
  return Object.fromEntries(
    indices.map((i) => [labels[i], i === 6 ? mode.creation! : values[i]]),
  );
}
export function strength(values: readonly number[], mode: Structure = {}) {
  const six = values.length === 6 ? values : values.slice(0, 6);
  if (
    six.length !== 6 ||
    six.some((x) => !Number.isFinite(x) || x < 0 || x > 100)
  )
    throw Error("六項核心能力須介於 0 至 100");
  if (
    mode.creation != null &&
    (!Number.isFinite(mode.creation) ||
      mode.creation < 50 ||
      mode.creation > 100)
  )
    throw Error("創作能力無效");
  if (mode.actualLooks != null) {
    if (
      !Number.isFinite(mode.actualLooks) ||
      mode.actualLooks < 0 ||
      mode.actualLooks > 105
    )
      throw Error("外貌修正無效");
    return score([...six.slice(0, 4), mode.actualLooks, six[5]], mode);
  }
  return score(six, mode);
}
function score(six: readonly number[], mode: Structure) {
  if (mode.soloStructure)
    return Object.values(effective(six, mode)).reduce((a, b) => a + b, 0) / 5;
  return Math.min(
    100,
    six.reduce((a, b) => a + b, 0) / 6 + (mode.creation ?? 0) * 0.05,
  );
}
export type Policy = { homegrownGroupMinimum: number };
export function policy(company: Company): Policy {
  if (companySize(company.profile?.size) === "娛樂龍頭公司")
    return { homegrownGroupMinimum: 75 };
  return company.debutPolicy ?? { homegrownGroupMinimum: 65 };
}
export function threshold(policy: Policy, homegrownGroup: boolean) {
  return homegrownGroup ? Math.max(65, policy.homegrownGroupMinimum) : 65;
}
type Candidate = Structure & {
  position?: string;
  skills: readonly number[];
  trainedBy?: Company["id"];
  previouslyDebuted?: boolean;
};
export function qualifies(
  company: Company,
  candidate: Candidate,
  kind: "solo" | "group",
  gender?: "女" | "男" | "混合",
) {
  const home =
    kind === "group" &&
    candidate.trainedBy === company.id &&
    !candidate.previouslyDebuted;
  if (
    kind === "group" &&
    gender === "女" &&
    company.id !== "company-0" &&
    !candidate.previouslyDebuted &&
    (candidate.actualLooks ?? candidate.skills[4]) < 75
  )
    return false;
  const mode =
    kind === "solo" && !candidate.previouslyDebuted
      ? {
          ...candidate,
          soloStructure:
            candidate.soloStructure ??
            (/Rapper/i.test(candidate.position ?? "")
              ? ("rap" as const)
              : ("vocal" as const)),
        }
      : candidate;
  return strength(candidate.skills, mode) >= threshold(policy(company), home);
}
export function rosterQualifies(
  company: Company,
  members: Candidate[],
  gender?: "女" | "男" | "混合",
) {
  return (
    members.length > 0 &&
    members.every((m) => qualifies(company, m, "group", gender))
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
