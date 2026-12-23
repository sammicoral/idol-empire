// Annual relative popularity, from debut through 2019. The final point is
// the opening level on 2020-01-01. No weekly records or save fields.
const trajectories: Record<string, number[]> = {
  BIGBANG: [51, 72, 93, 96, 94, 99, 98, 92, 90, 100, 97, 87, 81, 80],
  "Red Velvet": [52, 67, 75, 76],
  "Stray Kids": [39, 61],
  TXT: [54],
  BTS: [40, 49, 64, 79, 91, 98, 100],
  TWICE: [50, 76, 88, 91, 89],
  BLACKPINK: [62, 74, 84, 90],
  "LOVE GENERATION": [53, 75, 86, 89, 88, 84, 82, 79, 75, 73, 72],
  "E:XIS": [52, 72, 85, 90, 92, 88, 84],
  "GIRLS’ CLUB": [39, 51, 63, 71, 70, 66, 64, 60, 58, 55, 54, 52, 51],
  "A.C.E.S": [42, 54, 62, 68, 72, 69, 66, 63, 61, 59, 57, 56, 55, 53, 52],
  "6PM": [42, 55, 61, 59, 56, 51, 49, 46, 44, 42],
  OFFTRACK: [40, 46, 53, 58, 56, 55],
  "LE SSERAFIM": [43],
  "WILD CARD": [39, 46, 52, 56, 59, 57, 52, 46, 40],
};
export function historicalLevel(name: string | undefined, age: number) {
  return name ? trajectories[name]?.[age] : undefined;
}
export function peakYear(name: string | undefined, year: number) {
  return (
    (name === "BIGBANG" && year >= 2008 && year <= 2016) ||
    (name === "BTS" && year >= 2016 && year <= 2019)
  );
}
