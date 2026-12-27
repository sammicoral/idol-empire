import { bodyView } from "../engine/physique";
import { effective, relativePopularity, strength } from "../engine/ability";
import type { World, Group, Person } from "../engine/model";
import { rank } from "../data/content/core";
export type Facts = Record<string, string | number>;
export function publicProfile(
  p: Person,
  own: boolean,
  group: Group | undefined,
  w: World,
) {
  const id = p.identity,
    profile = p.profile;
  const grade =
    p.debutOn && p.roles.includes("soloist")
      ? (profile?.soloGrade ?? profile?.grade)
      : undefined;
  const detailed =
    own || rank(group?.brand?.grade ?? grade ?? "F") >= rank("B");
  const shares = group?.membershipIds.map(
    (id) => w.people[w.memberships[id].personId].profile?.share ?? 0,
  );
  const relative =
    detailed && shares && profile?.share != null
      ? relativePopularity(profile.share, shares)
      : undefined;
  const facts: Facts = {};
  const body = bodyView(
    w.bodies?.[p.id],
    p.birthDate,
    w.gameDate,
    profile?.skills[4] ?? 0,
  );
  if (body.detail && (own || body.label === "身高"))
    facts[body.label] = body.detail;
  if (id && !p.roles.includes("staff")) {
    Object.assign(facts, {
      性別: id.gender,
      背景: id.background,
      "出生地／成長地": (id.born || "未記錄") + "／" + (id.raised || "未記錄"),
      母語: id.native,
    });
    if (id.local !== p.legalName) facts.原文姓名 = id.local;
  }
  if (!id && !p.roles.includes("staff")) facts["出生地／成長地"] = "未記錄／未記錄";
  if (p.birthSpelling) {
    if (p.birthSpelling.local !== p.legalName)
      facts.原文姓名 = p.birthSpelling.local;
  }
  if (profile) {
    if (group || !p.roles.includes("soloist")) facts.定位 = profile.position;
    if (grade && profile.style) facts.個人風格 = profile.style;
    facts.健康狀態 = profile.health;
    if (detailed) {
      if (relative)
        facts.團內人氣 =
          (relative.tied ? "並列" : "") +
          "第" +
          relative.rank +
          "名　佔" +
          relative.share +
          "%";
      facts.事業目標 = profile.goal;
    }
    if (own) {
      facts.心理狀態 = profile.psychology ?? "尚未開放";
      facts.性格 = profile.personality ?? "尚未開放";
      facts.人際關係 = profile.relationships?.join("、") ?? "尚未開放";
    }
  }
  return {
    facts,
    nationality: p.roles.includes("staff") ? undefined : id?.nationality,
    grade,
    relative,
    average:
      own && profile
        ? strength(profile.skills, { ...profile, actualLooks: body.actual })
        : undefined,
    skills: profile ? effective(profile.skills, profile) : undefined,
    appearanceText: profile ? String(body.text) : undefined,
    actualLooks: profile ? body.actual : undefined,
    keywords: [
      p.legalName,
      id?.local,
      id?.roman,
      p.birthSpelling?.local,
      p.birthSpelling?.roman,
    ]
      .filter(Boolean)
      .join(" "),
  };
}
