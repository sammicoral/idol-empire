import type { Draw } from "./identity";
import { appearance, charm } from "./initialSkills";

// Reference intervals for primary and supporting disciplines, not hard limits.
const bands = [
  [30, 44, 10, 35],
  [45, 59, 25, 50],
  [60, 74, 30, 60],
  [75, 89, 40, 70],
  [90, 99, 45, 80],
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

// Reuse the original stream including its conditional upper-tail draw.
// Recover the same old integer draws from the underlying 32-bit samples.
function recruitmentCharm(int: Draw) {
  const samples: number[] = [];
  charm((min, max) => {
    const u = int(0, 0xffffffff) / 0x100000000;
    samples.push(u);
    return min + Math.floor(u * (max - min + 1));
  });
  const band = [1, 10, 25, 50, 75, 92, 99, 100].findIndex(
    (end) => samples[0] * 100 < end,
  );
  const low = [0, 20, 40, 50, 60, 70, 80, 90][band];
  return low + Math.floor(samples[1] * (band < 2 ? 20 : 10));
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
  return [...core, look, recruitmentCharm(int)];
}
