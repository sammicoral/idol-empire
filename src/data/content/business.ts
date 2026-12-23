import { companies } from "./companies";
import type { Draw } from "../../engine/identity";
// Indexed in the same permanent company order as companies.ts.
const groupWeights = [
  85, 70, 80, 90, 85, 95, 95, 35, 90, 50, 85, 20, 30, 80, 60, 90, 50, 90, 60,
  15, 30, 90, 10, 65, 85, 40, 65, 70, 85, 30, 65, 60, 35, 10, 85,
];
export const policies = companies.map(([, year], i) => ({
  id: `company-${i + 1}` as const,
  year,
  group: groupWeights[i],
  solo: 100 - groupWeights[i],
}));
export function businessPlan(int: Draw, slots: number) {
  const groups = policies.map((p, i) =>
    i < 4 ? [4, 3, 4, 3][i] : p.group >= 40 ? 1 : 0,
  );
  const solos = policies.map(() => 0);
  function choose(weight: (i: number) => number) {
    const weights = policies.map((_, i) => weight(i));
    const total = weights.reduce((a, b) => a + b, 0);
    if (!total) throw Error("無可用公司");
    let roll = int(1, total);
    return weights.findIndex((n) => (roll -= n) <= 0);
  }
  const allocation = groups.flatMap((n, i) =>
    n && i >= 4 ? [policies[i].id] : [],
  );
  while (allocation.length < slots) {
    const i = choose((i) =>
      i < 4 || groups[i] >= (policies[i].group < 40 ? 1 : 4)
        ? 0
        : Math.ceil(policies[i].group ** 2 / (1 + groups[i]) ** 2),
    );
    groups[i]++;
    allocation.push(policies[i].id);
  }
  const singles: { company: (typeof policies)[number]["id"]; year: number }[] =
    [];
  function add(i: number, year: number) {
    solos[i]++;
    singles.push({ company: policies[i].id, year });
  }
  // A rookie release each year, including SOLIS's 2001 milestone.
  for (let year = 2000; year <= 2019; year++) {
    const i =
      year === 2001
        ? 2
        : choose((i) => {
            const p = policies[i];
            if (
              p.year >= year ||
              solos[i] >= Math.min(5, p.group >= 60 ? groups[i] - 1 : 6)
            )
              return 0;
            return Math.ceil(p.solo ** 2 / (1 + solos[i]) ** 2);
          });
    add(i, year);
  }
  policies.forEach((p, i) => {
    const minimum =
      p.group < 40 ? Math.max(groups[i] + 1, p.group <= 20 ? 2 : 1) : 0;
    while (solos[i] < minimum) add(i, int(Math.max(2000, p.year + 1), 2019));
  });
  while (singles.length < 40) {
    const i = choose((i) =>
      policies[i].year >= 2019 ||
      solos[i] >= (policies[i].group >= 60 ? groups[i] - 1 : 5)
        ? 0
        : Math.ceil(policies[i].solo ** 2 / (1 + solos[i]) ** 2),
    );
    add(i, int(Math.max(2000, policies[i].year + 1), 2019));
  }
  return { allocation, singles };
}
