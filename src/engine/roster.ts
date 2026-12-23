import type { Person } from "./model";
export function koreanHeritage(p: Person) {
  const id = p.identity!;
  return (
    id.ancestry === "韓裔" ||
    (id.ancestry === "混血" && id.background.includes("韓"))
  );
}
export type Leadership = {
  leadership: number;
  maturity: number;
  korean: number;
};
export function chooseLeader(
  members: Person[],
  assessment: (p: Person) => Leadership,
  roll: () => number,
) {
  const ordered = members
    .slice()
    .sort((a, b) => a.birthDate.localeCompare(b.birthDate));
  const seniority = members
    .map((p) => p.trainingStartOn ?? p.debutOn ?? "")
    .sort();
  const youngest = ordered.at(-1)!;
  const preferred = ordered.filter(koreanHeritage);
  let pool = preferred.length && roll() >= 0.005 ? preferred : ordered;
  // When the only local candidate is the youngest, evaluate maturity
  // before giving that candidate priority over older fluent members.
  const ratings = new Map(ordered.map((p) => [p, assessment(p)]));
  if (
    pool.length === 1 &&
    pool[0] === youngest &&
    ratings.get(youngest)!.maturity < 0.5
  )
    pool = ordered;
  if (pool.length > 1 && roll() >= 0.005)
    pool = pool.filter((p) => p !== youngest);
  const proportion = (i: number) => 1 - i / Math.max(1, members.length - 1);
  const scored = pool.map((p) => {
    const a = ratings.get(p)!;
    return {
      p,
      value:
        30 * proportion(ordered.indexOf(p)) +
        25 * a.leadership +
        20 * a.maturity +
        15 *
          proportion(seniority.indexOf(p.trainingStartOn ?? p.debutOn ?? "")) +
        10 * a.korean,
    };
  });
  return scored.sort((a, b) => b.value - a.value)[0].p;
}
export function internationalWeight(generation: number, overseas: boolean) {
  return (
    [0, 0.05, 0.16, 0.31, 0.45][Math.min(generation, 4)] + (overseas ? 0.07 : 0)
  );
}
