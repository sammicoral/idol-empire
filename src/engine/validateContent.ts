import {
  companies,
  listingYears,
  strategies,
  revenueTargets,
} from "../data/content/companies";
import { activity } from "./careers";
import { core, grades } from "../data/content/core";
import { compatible } from "../data/content/brands";
import type { World, Person } from "./model";
import { key, portrait } from "./identity";
import { TitleIndex, era } from "./music";
function verify(value: unknown, label: string): asserts value {
  if (!value) throw Error("世界資料異常：" + label);
}
import { formalMonths } from "./market";
import { age, validDate, plusMonths } from "./calendar";
const same = (a: unknown, b: unknown) =>
  JSON.stringify(a) === JSON.stringify(b);
const priorGrades: Record<string, string> = {
  BIGBANG: "S",
  "Red Velvet": "A",
  "Stray Kids": "A",
  TXT: "B",
};
export function validateContent(w: World) {
  const opening = w.clock?.start ?? w.gameDate;
  verify(
    ["2020-01-01", "2020-01-05"].includes(opening) &&
      ["0.1.3.1", "0.1.3.2", "0.1.3.3", "0.1.3.4", "0.1.3.5"].includes(
        w.worldContentVersion ?? "",
      ),
    "版本或開局日",
  );
  const ids = new Set<string>();
  for (const table of [
    w.people,
    w.companies,
    w.groups,
    w.contracts,
    w.memberships,
    w.songs,
    w.albums ?? {},
  ]) {
    for (const [id, row] of Object.entries(table)) {
      verify(row.id === id && !ids.has(id), id);
      ids.add(id);
    }
  }
  const brands = new Set<string>(),
    stages = new Set<string>();
  function register(s: string) {
    const code = key(s);
    verify(code && !brands.has(code), s);
    brands.add(code);
  }
  verify(
    Object.keys(w.companies).length === 36 &&
      same(w.marketTargets, revenueTargets),
    "公司規模",
  );
  companies.forEach(([name, year, focus], i) => {
    const c = w.companies[`company-${i + 1}`];
    verify(
      c.name === name &&
        c.foundedOn === year + "-01-01" &&
        c.profile?.focus === focus,
      name,
    );
    if (i < 4)
      verify(
        same(c.profile.strategy, strategies[i]) &&
          (w.contentRevision === 2
            ? c.profile.listed === true &&
              c.profile.listingYear === listingYears[i] &&
              listingYears[i] > year &&
              listingYears[i] < Number(w.gameDate.slice(0, 4)) &&
              c.profile.history.some(
                (h) =>
                  h.startsWith(listingYears[i] + " ") && h.includes("上市"),
              )
            : c.profile.listed === (i !== 3)) &&
          c.profile.target === revenueTargets[i],
        name,
      );
    register(name);
  });
  verify(
    Object.values(w.people).filter(
      (p) => !p.archived && !p.retired && p.debutOn,
    ).length === 450 &&
      Object.values(w.groups).filter((g) => !g.brand?.disbandedOn).length ===
        80,
    "現役人數",
  );
  const contracts = new Map(
    Object.values(w.contracts).map((c) => [c.personId, c]),
  );
  if (w.pastRoster)
    verify(
      Object.values(w.groups).filter((g) => g.brand?.disbandedOn).length ===
        20 &&
        Object.values(w.people).filter(
          (p) => p.retired && p.roles.includes("soloist"),
        ).length === 15 &&
        Object.values(w.people).filter(
          (p) => !p.archived && !p.retired && p.roles.includes("soloist"),
        ).length === 40,
      "歷史及現役事業",
    );
  const grouped = new Set<string>();
  let coreCount = 0,
    portraits = 0;
  for (const g of Object.values(w.groups)) {
    const b = g.brand!,
      members = g.membershipIds.map((id) => w.memberships[id]);
    const spec = core.find((c) => c[1] === g.name);
    const legacyBts =
      g.name === "BTS" && b?.gradeStep === undefined && b?.grade === "SSS";
    verify(
      b &&
        b.generation === era(+g.debutOn.slice(0, 4)) &&
        compatible(b.concepts) &&
        members.length >= 2 &&
        members.length <= 12 &&
        validDate(g.debutOn) &&
        g.debutOn < w.gameDate &&
        w.companies[g.companyId].foundedOn < g.debutOn,
      g.name,
    );
    register(g.name);
    register(b.fandom);
    verify(
      grades.includes(b.grade) &&
        (b.grade !== "SSS" || legacyBts) &&
        (b.gradeStep === undefined ||
          (Number.isInteger(b.gradeStep) &&
            b.gradeStep >= 0 &&
            b.gradeStep <= 99)),
      g.name + " 初始等級",
    );
    if (b.disbandedOn)
      verify(
        validDate(b.disbandedOn) &&
          b.disbandedOn < w.gameDate &&
          (g.name === "WILD CARD"
            ? b.disbandedOn === "2018-12-31"
            : b.history?.end === b.disbandedOn) &&
          b.disbandedOn > g.debutOn,
        g.name + " 解散日",
      );
    if (spec) {
      verify(
        g.companyId === "company-" + spec[0] &&
          g.debutOn === spec[2] &&
          b.gender === spec[3] &&
          (legacyBts ||
            b.grade ===
              (w.worldContentVersion === "0.1.3.5"
                ? spec[4]
                : (priorGrades[g.name] ?? spec[4]))) &&
          b.fandom === spec[5] &&
          activity(b.activity) === activity(spec[6]) &&
          same(b.concepts, spec[7]) &&
          members.length === spec[9].length &&
          !!b.disbandedOn === (spec[1] === "WILD CARD"),
        g.name,
      );
    }
    const youngest = members
      .map((m) => w.people[m.personId].birthDate)
      .sort()
      .at(-1)!;
    let total = 0;
    members.forEach((m, index) => {
      const p = w.people[m.personId],
        profile = p.profile!,
        person = p.identity!,
        c = contracts.get(m.personId)!;
      verify(
        !grouped.has(m.personId) &&
          m.groupId === g.id &&
          c.groupId === g.id &&
          c.companyId === g.companyId &&
          m.joinedOn === g.debutOn &&
          m.leftOn === (b.disbandedOn ?? null) &&
          !!p.archived === !!b.disbandedOn,
        m.id,
      );
      grouped.add(m.personId);
      verify(
        !profile.position.includes("忙內") || p.birthDate === youngest,
        g.name + " 忙內",
      );
      verify(
        b.gender === "混合" || person.gender === b.gender,
        g.name + " 成員性別",
      );
      verify(
        profile.share != null && profile.share >= 0 && profile.share <= 100,
        p.id + " 人氣",
      );
      total += profile.share;
      if (spec) {
        const member = spec[9][index];
        coreCount++;
        if (p.portraitAssetId) portraits++;
        verify(
          person.stage === member.stage &&
            p.legalName === member.legal &&
            age(p.birthDate, opening) === member.age &&
            person.background === member.background &&
            person.gender === spec[3] &&
            profile.position === member.position &&
            m.leaderFlag === member.position.includes("隊長"),
          member.stage,
        );
        if (
          w.worldContentVersion === "0.1.3.1" &&
          member.skills &&
          g.name !== "BTS"
        )
          verify(same(profile.skills, member.skills), member.stage + " 能力");
        if (
          spec[8] &&
          (w.worldContentVersion !== "0.1.3.1" ||
            !["TWICE", "BTS"].includes(g.name))
        )
          verify(profile.share === spec[8][index], member.stage + " 占比");
        if (g.name === "Red Velvet")
          verify(person.nationality === "韓國", member.stage);
        if (member.stage === "YUNFEI")
          verify(person.nationality === "台灣", member.stage);
      }
    });
    verify(total === 100, g.name + " 占比合計");
    if (!spec)
      verify(
        members.some((m) =>
          w.people[m.personId].profile!.position.includes("忙內"),
        ),
        g.name + " 最年幼成員",
      );
    if (b.gender === "混合")
      verify(
        new Set(members.map((m) => w.people[m.personId].identity!.gender))
          .size === 2,
        g.name + " 混合團體",
      );
  }
  verify(
    coreCount === 93 &&
      portraits === (w.worldContentVersion === "0.1.3.5" ? 56 : 43) &&
      Object.keys(w.memberships).length === grouped.size,
    "核心陣容",
  );
  for (const p of Object.values(w.people)) {
    const c = contracts.get(p.id)!,
      group = c.groupId ? w.groups[c.groupId] : null;
    const departure = w.recruitment?.market?.entries[p.id];
    const released =
      c.kind === "trainee" &&
      ((departure?.state !== "簽約" &&
        departure?.contracts?.at(-1)?.id === c.id) ||
        (!p.debutOn &&
          c.status === "ended" &&
          age(p.birthDate, w.gameDate) >= 20));
    verify(
      validDate(p.birthDate) &&
        validDate(c.startOn) &&
        p.birthDate < c.startOn &&
        c.startOn <= w.gameDate &&
        !!group === grouped.has(p.id) &&
        c.status ===
          (released || p.archived || p.retired || p.scoutLeft
            ? "ended"
            : "active") &&
        c.endOn ===
          (released
            ? departure?.contracts?.at(-1)?.id === c.id
              ? departure.history.at(-1)!.end
              : plusMonths(p.birthDate, 240)
            : c.terms
              ? plusMonths(c.startOn, 36)
              : (group?.brand?.disbandedOn ??
                p.retirement?.end ??
                p.scoutLeft)) &&
        (!p.retired ||
          (c.kind === "solo" &&
            !!c.endOn &&
            validDate(c.endOn) &&
            c.endOn > c.startOn &&
            c.endOn < w.gameDate)),
      p.id,
    );
    if (p.debutOn) {
      const stage = key(p.identity!.stage);
      verify(
        !stages.has(stage) &&
          p.trainingStartOn &&
          validDate(p.trainingStartOn) &&
          p.birthDate < p.trainingStartOn &&
          c.startOn === p.debutOn,
        p.id + " 藝名或日期",
      );
      stages.add(stage);
      verify(
        departure
          ? formalMonths(w, p.id, p.trainingStartOn, p.debutOn) >= 6
          : plusMonths(p.trainingStartOn, 6) <= p.debutOn,
        p.id + " 訓練",
      );
    }
    if (p.roles.includes("trainee"))
      verify(
        p.trainingStartOn &&
          p.trainingStartOn === c.startOn &&
          age(p.birthDate, c.terms ? c.startOn : opening) < 20 &&
          age(p.birthDate, p.trainingStartOn) >= 12,
        p.id + " 練習生",
      );
    if (p.profile)
      verify(
        (!c.terms && w.worldContentVersion === "0.1.3.1"
          ? grades.includes(p.profile.grade!)
          : p.roles.includes("soloist")
            ? grades.includes(p.profile.soloGrade!)
            : !p.profile.soloGrade && !p.profile.grade) &&
          (!p.profile.potentialBySkill ||
            p.profile.skills.every(
              (s, i) =>
                s <= p.profile!.potentialBySkill![i] &&
                p.profile!.potentialBySkill![i] <= 100,
            )) &&
          p.profile.skills.length === 6 &&
          p.profile.skills.every((v) => v >= 0 && v <= 100),
        p.id + " 能力",
      );
    const expected = portrait(
      { ...p, portraitAssetId: null },
      c.companyId === w.playerCompanyId,
      group?.brand?.grade,
    );
    verify(p.portraitAssetId === expected, p.id + " 頭像");
  }
  const songs = new TitleIndex(),
    albums = new TitleIndex(),
    tracks = new Set<string>();
  verify(
    w.albums && Object.keys(w.albums).length > 0 && w.awards?.length,
    "專輯與獎項",
  );
  for (const album of Object.values(w.albums)) {
    const { performerId: id, releasedOn: date } = album;
    const g = w.groups[id as `group-${number}`],
      c = contracts.get(id as Person["id"]);
    const limits = {
      數位單曲: [1, 2],
      "Single Album": [1, 3],
      "Mini Album": [4, 7],
      "Full Album": [8, 15],
      OST: [1, 1],
      合作單曲: [1, 2],
      精選專輯: [8, 20],
      海外版本: [1, 20],
      Repackage: [1, 24],
      特別專輯: [1, 20],
    }[album.type];
    verify(
      album.tracks.length >= limits[0] && album.tracks.length <= limits[1],
      album.id + " 曲目數",
    );
    verify(
      (g || c?.kind === "solo") &&
        album.tracks.length >= 1 &&
        album.sales >= 0 &&
        Number.isSafeInteger(album.sales),
      album.id + " 類型",
    );
    verify(
      validDate(date) &&
        date < "2020-01-01" &&
        (!c?.endOn || date <= c.endOn) &&
        w.companies[album.companyId].foundedOn <= date &&
        album.companyId === (g?.companyId ?? c?.companyId) &&
        (!g?.brand?.disbandedOn || date <= g.brand.disbandedOn) &&
        albums.reserve(album.title, date) &&
        album.tracks.includes(album.lead),
      album.id,
    );
    for (const tid of album.tracks) {
      const t = w.songs[tid];
      verify(
        t.music?.genre &&
          t.music.theme &&
          Object.keys(t.music.credits).length === 4,
        tid + " 音樂資料",
      );
      verify(
        !tracks.has(tid) &&
          t.performerId === id &&
          t.releasedOn === date &&
          t.music?.albumId === album.id &&
          t.music.lead === (tid === album.lead) &&
          songs.reserve(t.title, date),
        tid,
      );
      tracks.add(tid);
    }
  }
  verify(
    tracks.size === Object.keys(w.songs).length &&
      tracks.size >=
        (w.initialSongCount ??
          (w.worldContentVersion === "0.1.3.4" ? 2000 : 1500)),
    "曲目",
  );
  for (const award of w.awards)
    verify(
      award.year >= +w.albums[award.albumId].releasedOn.slice(0, 4) &&
        award.year < 2020,
      "獎項",
    );
}
