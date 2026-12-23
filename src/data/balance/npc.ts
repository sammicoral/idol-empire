// Fictional liquidity in units of ₩100M, ordered by companySizes.
// A thin reserve can affect any tier. These are not valuations or revenues.
export const liquidity = {
  bands: [
    [4, 30],
    [22, 120],
    [100, 450],
    [1200, 2200],
  ],
  unclassified: [8, 40],
  biasScale: 0.5,
  yearBonus: 0.005,
  historyBonus: 0.012,
  listedBonus: 0.12,
  artistBonus: 0.006,
  traineeBonus: 0.002,
  thinChance: 8,
  thinMinRatio: 0.5,
  thinMaxRatio: 0.9,
};
export type Traits = [
  risk: number,
  expansion: number,
  quality: number,
  creation: number,
  commerce: number,
  care: number,
];
export const founders: Record<string, Traits> = {
  "S&K Entertainment": [55, 70, 95, 55, 85, 60],
  "VANTA Entertainment": [70, 40, 90, 95, 75, 55],
  "SOLIS Entertainment": [45, 65, 85, 60, 80, 85],
  "AURA Entertainment": [85, 95, 85, 90, 85, 65],
};
