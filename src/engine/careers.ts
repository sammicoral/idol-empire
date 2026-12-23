import type { World, Person, Profile } from "./model";
import { random } from "./random";
import { appearance, sampleSkills } from "./initialSkills";
export const activities = [
  "活躍",
  "個人活動為主",
  "低頻率活動",
  "休團",
  "已解散",
] as const;
export type Activity = (typeof activities)[number];
export function activity(label: string): Activity {
  if (label.includes("解散")) return "已解散";
  if (label.includes("個人活動")) return "個人活動為主";
  if (label.includes("低頻率")) return "低頻率活動";
  return /休止|休團/.test(label) ? "休團" : "活躍";
}
export const fixedWriting: Record<string, Record<string, number | null>> = {
  BTS: {
    NEO: 93,
    SEOK: null,
    DUSK: 86,
    SUNNY: 80,
    YUL: 58,
    RUNE: 60,
    JIWOO: 71,
  },
  BIGBANG: { KNOX: 100, RUSH: 83, TAEYUL: 80, HYUN: 55, LEO: 55 },
};
export function soloStructure(profile: Profile) {
  return /Rapper/i.test(profile.position)
    ? ("rap" as const)
    : ("vocal" as const);
}
export function assignCareers(w: World) {
  const grouped = new Set(Object.values(w.memberships).map((m) => m.personId));
  const credited = new Set(
    Object.values(w.albums ?? {}).flatMap((a) => a.creatorIds ?? []),
  );
  for (const song of Object.values(w.songs))
    for (const id of Object.values(song.music?.contributors ?? {}).flat())
      credited.add(id);
  for (const c of Object.values(w.contracts)) {
    const p = w.people[c.personId];
    if (c.kind === "staff") continue;
    const g = c.groupId ? w.groups[c.groupId] : undefined;
    const seed = Math.imul(
      w.worldSeed ^ Math.imul(Number(p.id.slice(7)), 0x85ebca6b),
      0x9e3779b1,
    );
    const { int } = random(seed ^ 0x68bc21eb);
    const solo =
      p.roles.includes("soloist") &&
      !grouped.has(p.id) &&
      !p.roles.includes("idol");
    const trainee = !p.debutOn;
    if (!p.profile) {
      const position = solo ? "主唱" : trainee ? "練習生" : "團體成員";
      p.profile = {
        position,
        skills: sampleSkills(
          int,
          position,
          appearance(int, false),
          1,
          trainee ? null : 0,
        ),
        health: "健康",
        goal: "未記錄",
        popularity: 0,
      };
    }
    const profile = p.profile;
    if (solo) profile.soloStructure ??= soloStructure(profile);
    else if (grouped.has(p.id)) delete profile.soloStructure;
    if (profile.creation !== undefined) continue;
    const manual = g
      ? fixedWriting[g.name]?.[p.identity?.stage ?? ""]
      : undefined;
    if (manual !== undefined) {
      profile.creation = manual;
      continue;
    }
    const culture = /創作|獨立|製作人|Hip-hop/.test(
      w.companies[c.companyId].profile?.focus ?? "",
    );
    const rate = trainee ? 30 : solo ? (culture ? 75 : 40) : culture ? 41 : 23;
    const qualified =
      credited.has(p.id) ||
      profile.position.includes("製作人") ||
      int(1, 100) <= rate;
    const base =
      solo && profile.soloGrade?.startsWith("S")
        ? Math.max(50, 400 - profile.skills[4] - 3 * 94)
        : 50;
    profile.creation = qualified
      ? base +
        Math.floor(
          (trainee ? 36 : 100 - base) *
            (1 - Math.sqrt(int(1, 1000000) / 1000000)),
        )
      : null;
  }
}
export function canTrainCreation(p: Person) {
  return p.profile?.creation != null;
}
export function audienceSignals(p: Person) {
  return {
    author: canTrainCreation(p),
    appearanceScrutiny: p.profile != null && p.profile.skills[4] < 75,
  };
}
