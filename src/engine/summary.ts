import { validateRecruitment } from "./recruitment";
import { validateNPC } from "./npc";
import { validateFinance } from "./finance";
import { activities } from "./careers";
import { validateContent } from "./validateContent";
import { core } from "../data/content/core";
import type { World } from "./model";
export function summary(w: World) {
  const people = Object.values(w.people),
    contracts = Object.values(w.contracts);
  const owned = contracts.filter(
    (c) => c.companyId === w.playerCompanyId && c.status === "active",
  );
  return {
    company: w.companies[w.playerCompanyId],
    artists: owned.filter((c) => c.kind === "artist" || c.kind === "solo")
      .length,
    trainees: owned.filter((c) => c.kind === "trainee").length,
    staff: owned.filter((c) => c.kind === "staff").length,
    stats: {
      其他公司: Object.keys(w.companies).length - 1,
      出道團體: Object.values(w.groups).filter((g) => !g.brand?.disbandedOn)
        .length,
      出道藝人: people.filter((p) => p.debutOn && !p.archived && !p.retired)
        .length,
      其中獨唱藝人: people.filter(
        (p) => p.roles.includes("soloist") && !p.retired && !p.archived,
      ).length,
      練習生: contracts.filter(
        (c) => c.kind === "trainee" && c.status === "active",
      ).length,
      核心員工: people.filter((p) => p.roles.includes("staff")).length,
      歷史歌曲: Object.keys(w.songs).length,
    },
  };
}
import { scenarios, unit } from "../data/balance";
import { age as ageAt } from "./calendar";
import { checkClock } from "./time";
export function validate(w: World) {
  checkClock(w);
  validateRecruitment(w);
  validateNPC(w);
  validateFinance(w);
  if (
    w.schemaVersion !== 1 ||
    !w.companies[w.playerCompanyId]?.brandColor ||
    !Object.keys(w.people).length
  )
    throw Error();
  const { company, artists, trainees, staff } = summary(w);
  const mode = scenarios[w.settings.mode];
  if (
    company.debtKRW !== mode.debt * unit ||
    artists !== mode.artists ||
    trainees !==
      mode.trainees -
        Object.values(w.contracts).filter(
          (c) =>
            c.companyId === w.playerCompanyId &&
            c.kind === "trainee" &&
            !c.terms &&
            c.status === "ended" &&
            !w.recruitment?.market?.entries[c.personId]?.contracts?.some(
              (old) => old.id === c.id,
            ),
        ).length -
        Object.values(w.recruitment?.market?.entries ?? {}).filter((l) =>
          l.contracts?.some(
            (c) => c.companyId === w.playerCompanyId && !c.terms,
          ),
        ).length +
        Object.values(w.contracts).filter(
          (c) =>
            c.status === "active" &&
            c.terms &&
            c.companyId === w.playerCompanyId,
        ).length ||
    staff !==
      mode.staff +
        Object.values(w.people).filter((p) => p.scoutHire).length -
        Object.values(w.people).filter((p) => p.scoutLeft).length
  )
    throw Error();
  const people = new Set<string>();
  for (const c of Object.values(w.contracts)) {
    const p = w.people[c.personId];
    if (
      people.has(c.personId) ||
      c.startOn < w.companies[c.companyId].foundedOn ||
      c.startOn > w.gameDate
    )
      throw Error();
    people.add(c.personId);
    if (p.debutOn) {
      const age = ageAt(p.birthDate, p.debutOn);
      if (
        age < 15 ||
        (age >= 20 &&
          !(
            w.worldContentVersion &&
            c.groupId &&
            core.some((m) => m[1] === w.groups[c.groupId!].name)
          )) ||
        !p.trainingStartOn ||
        p.trainingStartOn >= p.debutOn ||
        p.debutOn > w.gameDate
      )
        throw Error();
    }
    if (
      !w.people[c.personId] ||
      !w.companies[c.companyId] ||
      (c.groupId && w.groups[c.groupId]?.companyId !== c.companyId)
    )
      throw Error();
  }
  if (people.size !== Object.keys(w.people).length) throw Error();
  const acts: Record<string, { debutOn: string | null }> = {
    ...w.groups,
    ...w.people,
  };
  for (const g of Object.values(w.groups)) {
    if (!w.companies[g.companyId]) throw Error();
    for (const id of g.membershipIds) {
      const m = w.memberships[id];
      if (m.groupId !== g.id || w.people[m.personId]?.debutOn !== g.debutOn)
        throw Error();
    }
  }
  for (const s of Object.values(w.songs))
    if (
      !acts[s.performerId]?.debutOn ||
      acts[s.performerId].debutOn! > s.releasedOn ||
      s.releasedOn >= w.gameDate
    )
      throw Error();
  if (w.dataRevision === 4) {
    for (const g of Object.values(w.groups))
      if (g.brand && !activities.includes(g.brand.activity))
        throw Error("團體活動狀態異常");
    for (const s of Object.values(w.songs)) {
      if (!s.music) continue;
      for (const role of Object.keys(s.music.credits)) {
        const external = s.music.credits[role];
        const credits = s.music.contributors?.[role] ?? [];
        if (
          external
            ? !Object.hasOwn(w.externalCreators ?? {}, external)
            : !credits.length
        )
          throw Error("創作署名缺失");
        for (const id of credits) {
          const p = w.people[id];
          if (!p || p.birthDate > s.releasedOn) throw Error("創作關聯異常");
          if (
            (w.worldContentVersion === "0.1.3.4" ||
              w.worldContentVersion === "0.1.3.5") &&
            !p.roles.includes("staff") &&
            (p.profile?.creation == null ||
              !p.debutOn ||
              p.debutOn > s.releasedOn)
          )
            throw Error("創作資格異常");
        }
      }
    }
    const marked = new Set<string>();
    for (const [year, ids] of Object.entries(w.annualHits ?? {})) {
      if (
        !/^\d{4}$/.test(year) ||
        year >= w.gameDate.slice(0, 4) ||
        ids.length > 8
      )
        throw Error("年度紀錄異常");
      for (const id of ids) {
        if (
          !w.songs[id] ||
          marked.has(id) ||
          w.songs[id].releasedOn.slice(0, 4) > year
        )
          throw Error("熱門歌曲異常");
        marked.add(id);
      }
    }
    for (const p of Object.values(w.people)) {
      if (p.roles.includes("staff")) continue;
      const value = p.profile?.creation;
      if (
        value !== null &&
        (!Number.isInteger(value) || value! < 50 || value! > 100)
      )
        throw Error("創作資格異常");
    }
  }
  if (w.worldContentVersion) validateContent(w);
}
