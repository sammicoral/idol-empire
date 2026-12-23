import type { Act } from "./music";
import { grades, type Grade, rank } from "../data/content/core";
import { policies } from "../data/content/business";
import { shuffled, portrait, type Draw } from "./identity";
import type { World, Group, Person } from "./model";

// Draft the randomly drawn grades against debut cohorts before balancing any
// generated career. Preserve the exact grade multiset for groups and soloists.
export function draftCohorts(w: World, acts: Act[], int: Draw) {
  for (const solo of [false, true]) {
    const entries = acts.filter((a) => a.id.startsWith("person-") === solo);
    const positions = shuffled(entries, int);
    const stars = entries.filter((a) => a.grade === "S").length;
    const used = new Map<string, number>();
    const chosen = new Set<Act>();
    // A short window must still accommodate two full albums per star.
    for (const a of positions.sort(
      (x, y) => Number(y.grade === "S") - Number(x.grade === "S"),
    )) {
      if (chosen.size === stars) break;
      const y = a.date.slice(0, 4);
      if (+y >= 2015 && used.has(y)) continue;
      used.set(y, 1);
      chosen.add(a);
    }
    if (chosen.size !== stars) throw Error("程序生成頂流事業缺少可用出道梯次");
    const replacements = entries
      .filter((a) => chosen.has(a) && a.grade !== "S")
      .map((a) => a.grade);
    for (const a of entries) {
      const grade = chosen.has(a)
        ? "S"
        : a.grade === "S"
          ? replacements.pop()!
          : a.grade;
      if (grade === a.grade) continue;
      const g = w.groups[a.id as Group["id"]];
      if (g) g.brand!.grade = grade;
      const people = g
        ? g.membershipIds.map((id) => w.people[w.memberships[id].personId])
        : [w.people[a.id as Person["id"]]];
      for (const p of people) {
        const profile = p.profile!;
        if (!g) profile.soloGrade = grade;
        profile.popularity = Math.max(
          0,
          Math.min(
            100,
            profile.popularity + 12 * (rank(grade) - rank(a.grade)),
          ),
        );
        p.portraitAssetId = portrait(
          { ...p, portraitAssetId: null },
          a.company === w.playerCompanyId,
          g?.brand?.grade,
        );
      }
      a.grade = grade;
    }
  }
}
export type CareerEnd = { end: string; peak: Grade; reason: string };
export function pastCareers(int: Draw) {
  const years = [
    2000, 2000, 2000, 2000, 2000, 2000, 2001, 2001, 2002, 2003, 2004, 2005,
    2006, 2007, 2008, 2009, 2010, 2012, 2014, 2000, 2000, 2000, 2000, 2001,
    2001, 2002, 2003, 2004, 2005, 2006, 2008, 2010, 2012, 2014,
  ];
  return years.map((year, i) => {
    const solo = i >= 19;
    const eligible = policies.filter((p) => p.year < year);
    const company = eligible
      .map((p) => ({
        id: p.id,
        score: int(0, 100) + (solo ? p.solo : p.group) * 0.5,
      }))
      .sort((a, b) => b.score - a.score)[0].id;
    const peak: Grade =
      i === 0 ? "SS" : i === 7 || i === 19 ? "S" : grades[int(2, 5)];
    const reason = solo
      ? ["結束演出事業，轉向教學", "合約屆滿後退休", "退出舞台，專注幕後製作"]
      : ["合約屆滿，成員各自發展", "企劃結束後解散", "成員生涯規劃分歧"];
    const history: CareerEnd = {
      end: Math.min(2019, year + int(5, 11)) + "-12-31",
      peak,
      reason: reason[int(0, 2)],
    };
    return { year, company, solo, history };
  });
}
