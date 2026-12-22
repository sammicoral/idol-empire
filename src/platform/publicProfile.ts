import type { Person } from "../engine/model";
import { rank, skillLabels } from "../data/content/core";
export type Facts = Record<string, string | number>;
export function publicProfile(p: Person, own: boolean) {
  const id = p.identity,
    profile = p.profile;
  const detailed = !!profile && (own || rank(profile.grade) >= rank("B"));
  const facts: Facts = {};
  if (id) {
    Object.assign(facts, {
      性別: id.gender,
      背景: id.background,
      出生地: id.born,
      成長地: id.raised,
      母語: id.native,
    });
    if (id.local !== p.legalName) facts.原文姓名 = id.local;
    if (id.roman && id.roman !== p.legalName) facts.羅馬拼音 = id.roman;
  }
  if (p.birthSpelling) {
    if (p.birthSpelling.local !== p.legalName)
      facts.原文姓名 = p.birthSpelling.local;
    if (p.birthSpelling.roman) facts.羅馬拼音 = p.birthSpelling.roman;
  }
  if (profile) {
    facts.定位 = profile.position;
    facts.人氣等級 = profile.grade;
    facts.健康狀態 = profile.health;
    if (detailed) {
      facts.個人人氣 = profile.popularity;
      if (profile.share != null) facts.團內人氣占比 = profile.share + "%";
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
    nationality: id?.nationality,
    grade: profile?.grade,
    skills: profile
      ? Object.fromEntries(
          skillLabels
            .slice(0, detailed ? 6 : 4)
            .map((label, i) => [label, profile.skills[i]]),
        )
      : undefined,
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
