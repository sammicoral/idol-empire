import { futureCompanies } from "../data/content/brands";
import { key, near } from "./identity";

// Each place has a companion community. Qualifiers extend the namespace
// without spelling variants, serial numbers or random retries.
const places = [
  "Harbor",
  "Forest",
  "Valley",
  "Garden",
  "River",
  "Meadow",
  "Island",
  "Peak",
];
const fans = [
  "Mariners",
  "Rangers",
  "Echoes",
  "Gardeners",
  "Rowers",
  "Clover",
  "Castaways",
  "Hikers",
];
const shades = [
  "Amber",
  "Crimson",
  "Silver",
  "Golden",
  "Violet",
  "Jade",
  "Indigo",
  "Scarlet",
];
const directions = [
  "Northern",
  "Southern",
  "Eastern",
  "Western",
  "Hidden",
  "Quiet",
  "Distant",
  "Secret",
  "Lost",
  "Wild",
  "Midnight",
  "Little",
  "Royal",
  "Ancient",
  "Silent",
  "Open",
];
function fallback(reserved: Set<string>, company: boolean) {
  // Qualifiers and place names are separated by multiple edits. Each
  // reserved spelling can thus exclude at most one candidate per column.
  for (let i = 0; i <= 2 * reserved.size; i++) {
    const place = i % places.length;
    let prefix = shades[Math.floor(i / places.length) % shades.length];
    for (
      let n = Math.floor(i / (places.length * shades.length));
      n > 0;
      n = Math.floor((n - 1) / directions.length)
    ) {
      prefix = directions[(n - 1) % directions.length] + " " + prefix;
    }
    const base = prefix + " " + places[place];
    const pair = company
      ? [base + " Records"]
      : [base, prefix + " " + fans[place]];
    if (pair.every((s) => !near(key(s), reserved))) return pair;
  }
  // If vocabulary changes, a longer phrase is outside all edit neighbourhoods.
  let length = 0;
  for (const code of reserved) length = Math.max(length, code.length);
  const title =
    "Beyond " + "the Horizon of ".repeat(Math.ceil(length / 12)) + "Dawn";
  return company ? [title + " Music"] : [title, title + " Society"];
}
export function reserveGroup(reserved: Set<string>) {
  const pair = fallback(reserved, false);
  pair.forEach((s) => reserved.add(key(s)));
  return pair;
}
export function reserveCompany(reserved: Set<string>, offset = 0) {
  for (let i = 0; i < futureCompanies.length; i++) {
    const name = futureCompanies[(offset + i) % futureCompanies.length];
    if (!near(key(name), reserved)) {
      reserved.add(key(name));
      return name;
    }
  }
  const name = fallback(reserved, true)[0];
  reserved.add(key(name));
  return name;
}
