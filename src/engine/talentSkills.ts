import type { Draw } from "./identity";
import { appearance, charm } from "./initialSkills";

// Reference intervals for primary and supporting disciplines, not hard limits.
const bands = [
  [25, 39, 10, 35],
  [40, 59, 20, 45],
  [60, 74, 20, 50],
  [75, 89, 30, 65],
  [90, 99, 35, 80],
] as const;

export function talentBand(years: number, roll: number) {
  const delta = years - 15;
  return [400 - 10 * delta, 770 - 5 * delta, 950, 990, 1000].findIndex(
    (limit) => roll <= limit,
  );
}

function bell(int: Draw, lo: number, hi: number) {
  const z = (int(0, 10000) + int(0, 10000) + int(0, 10000)) / 10000 - 1.5;
  return Math.max(
    0,
    Math.min(99, Math.round((lo + hi) / 2 + 0.6 * (hi - lo) * z)),
  );
}

export function talentSkills(int: Draw, years: number) {
  const look = appearance(int, false);
  // Match the prior four bell samples' 16 draws, keeping charm and later fields stable.
  const [lo, hi, otherLo, otherHi] = bands[talentBand(years, int(1, 1000))];
  const first = int(0, 3);
  const second = (first + int(1, 3)) % 4;
  const style = int(1, 100);
  const core = Array.from({ length: 4 }, (_, i) => {
    if (style > 75 && style <= 95) {
      const low = (lo + otherLo) / 2;
      const high = (hi + otherHi) / 2;
      // Halve the spread around the shared midpoint without extra draws.
      const inset = (high - low) / 4;
      return bell(int, low + inset, high - inset);
    }
    const strong = style > 95 || i === first || (style > 50 && i === second);
    return strong ? bell(int, lo, hi) : bell(int, otherLo, otherHi);
  });
  return [...core, look, charm(int)];
}
