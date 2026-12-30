import { months } from "./calendar";
import { companySizes } from "./companySize";
import { reserveScouts } from "./scouts";
import { initializeIntake, processIntake } from "./intake";
import { bodyView, generateBody, refreshBodies } from "./physique";
import { initializeRecruitment, openMarket } from "./recruitment";
import { initialClock } from "./time";
import { draftCohorts, pastSize, pastCareers, type CareerEnd } from "./past";
import { activity as normalizeActivity, assignCareers } from "./careers";
import { historicalHits } from "./hits";
import { initializeNPC } from "./npc";
import { businessPlan } from "../data/content/business";
import { strategy } from "./aliases";
import {
  trainOpeningRoster,
  sampleSkills,
  appearance,
  balanceInitial,
} from "./initialSkills";
import { validCEO } from "./ceo";
import { initialMinimum, ceiling, strength } from "./ability";
import { chooseLeader, internationalWeight } from "./roster";
import { displayName } from "./displayName";
import { reserveGroup } from "./brandPool";
import { rules as r, scenarios, unit } from "../data/balance";
import {
  companies,
  listingYears,
  milestones,
  revenueTargets,
  strategies,
} from "../data/content/companies";
import {
  core,
  grades,
  rank,
  type Grade,
  type CoreMember,
  type Gender,
} from "../data/content/core";
import { brands, concepts } from "../data/content/brands";
import type {
  World,
  Setup,
  Group,
  Company,
  Person,
  Role,
  Profile,
} from "./model";
import { random } from "./random";
import {
  category,
  near,
  identityFactory,
  key,
  pool,
  portrait,
  shuffled,
  type Draw,
} from "./identity";
import { catalogue, era, type Act } from "./music";
const contentVersion = "0.1.3.5";
const pad = (n: number) => String(n).padStart(2, "0");
const stamp = (date: string) => ({ createdOn: date, updatedOn: date });
const annual = (year: number, int: Draw) =>
  year + "-" + pad(int(2, 11)) + "-" + pad(int(2, 27));
const backgroundGoals = [
  "拓展海外舞台",
  "挑戰創作",
  "磨練現場演出",
  "嘗試跨界合作",
];
function profile(
  position: string,
  company: number,
  popularity: number,
  int: Draw,
  skills: number[],
): Profile {
  return {
    position,
    skills,
    popularity,
    goal:
      company === 2 && position.includes("製作")
        ? "發表創作作品"
        : company === 4
          ? "拓展海外市場"
          : backgroundGoals[int(0, 3)],
    health: "健康",
  };
}
function distribute(people: Person[], int: Draw) {
  const weights = people.map(
    (p) =>
      int(12, 34) +
      (p.profile!.position.includes("Center") ? 8 : 0) +
      Math.floor(p.profile!.skills[5] / 10),
  );
  const sum = weights.reduce((a, b) => a + b);
  const shares = weights.map((w) => Math.floor((100 * w) / sum));
  for (let i = 100 - shares.reduce((a, b) => a + b); i > 0; i--)
    shares[i - 1]++;
  return shares;
}
function chooseBrand(
  available: string[][],
  year: number,
  size: number,
  gender: Gender,
  market: string,
  concept: string,
  focus: string,
) {
  function score([name]: string[]) {
    let points = 0;
    if (year < 2010 && /[.:/]/.test(name)) return -100;
    if (
      (/Five|Fifth/.test(name) && size !== 5) ||
      (/Four/.test(name) && size !== 4) ||
      (/Nine/.test(name) && size !== 9)
    )
      return -100;
    if (year >= 2015 && /[.:/]/.test(name)) points += 3;
    if (market === "全球" && name.length <= 10) points++;
    if (
      (/男團/.test(focus) || gender === "男" || concept === "街頭潮流") &&
      /Steel|Riot|Vector|Run|Street|Jet|Unit|Mode|Code/.test(name)
    )
      points += 2;
    if (
      (/女團/.test(focus) || gender === "女" || concept === "清新青春") &&
      /Rose|Cherry|Orchid|Bloom|Summer|Light|Sweet|Mint/.test(name)
    )
      points += 2;
    if (gender === "混合" && /Dual|Tone|Bridge|Twin|Double/i.test(name))
      points += 5;
    return points;
  }
  let best = 0,
    top = score(available[0]);
  for (let j = 1; j < available.length; j++) {
    const points = score(available[j]);
    if (points > top) {
      best = j;
      top = points;
    }
  }
  return available.splice(best, 1)[0];
}
export function generate(setup: Setup, seed: number): World {
  const { int, state } = random(seed),
    names = identityFactory(seed ^ 1741);
  if (!validCEO(setup.ceo)) throw Error("請輸入有效的 CEO 姓名");
  const s = scenarios[setup.mode];
  const stream = (salt: number) =>
    random(Math.imul(seed ^ salt, 0x9e3779b1)).int;
  const looks = stream(314),
    abilities = stream(875),
    branding = stream(172),
    plan = businessPlan(stream(17), 66 - s.artists / 5);
  const w: World = {
    schemaVersion: 1,
    worldContentVersion: contentVersion,
    dataRevision: 4,
    pastRoster: true,
    initialSongCount: r.songs,
    contentRevision: 2,
    balanceVersion: "0.2",
    worldSeed: seed,
    rngState: seed,
    gameDate: r.start,
    clock: initialClock(r.start),
    weekIndex: 0,
    playerCompanyId: "company-0",
    settings: { mode: setup.mode, difficulty: setup.difficulty },
    companies: {},
    people: {},
    groups: {},
    memberships: {},
    contracts: {},
    songs: {},
    marketTargets: [...revenueTargets],
  };
  const foundedOn =
    (s.artists ? r.playerFounded : s.trainees ? r.newFounded : 2020) + "-01-01";
  w.companies[w.playerCompanyId] = {
    id: w.playerCompanyId,
    name: setup.name,
    ceo: setup.ceo.trim(),
    brandColor: setup.color,
    foundedOn,
    ...stamp(foundedOn),
    cashKRW: s.cash * unit,
    debtKRW: s.debt * unit,
    status: s.debt ? "distressed" : "active",
  };
  companies.forEach(([name, year, focus], i) => {
    const id = `company-${i + 1}` as const,
      date = year + "-01-01";
    w.companies[id] = {
      id,
      name,
      debutPolicy: { homegrownGroupMinimum: i < 4 ? 75 : 65 },
      ...stamp(date),
      foundedOn: date,
      brandColor: null,
      status: "active",
      cashKRW: null,
      debtKRW: null,
      profile: {
        focus,
        size:
          i < 4
            ? "娛樂龍頭公司"
            : i < 10
              ? "中大型公司"
              : i < 20
                ? "中型公司"
                : "小型及獨立公司",
        history: milestones[i]?.slice() ?? [
          year + " 創立，以" + focus + "為發展方向",
        ],
        ...(i < 4
          ? {
              strategy: [...strategies[i]],
              listed: true,
              listingYear: listingYears[i],
              target: revenueTargets[i],
            }
          : {}),
      },
    };
  });
  const nationality = random(seed ^ 1892).int;
  const origin = pool(
    450,
    nationality,
    core.filter((c) => c[1] !== "WILD CARD").flatMap((c) => c[9]),
  );
  const trainees = pool(r.trainees, nationality),
    staff = pool(r.staff, nationality);
  const acts: Act[] = [];
  const pending: { score: number; assign: (k: number) => void }[] = [];
  const leadership = random(seed ^ 28645).int;
  const generated: Group[] = [];
  let sequence = 0;
  const fixed = random(1995).int;
  function addPerson(
    role: Role,
    company: Company["id"],
    gender: "男" | "女",
    position: string,
    date?: string,
    group?: Group,
    member?: CoreMember,
  ) {
    const i = sequence++,
      id = `person-${i}` as const;
    const draw = member ? fixed : int;
    const age =
      member?.age ??
      (date
        ? draw(...r.debutAge)
        : role === "staff"
          ? int(...r.staffAge)
          : r.traineeAges[int(0, r.traineeAges.length - 1)]);
    const anchor = member ? r.start : (date ?? r.start);
    const lastBirthday = member?.position.includes("忙內");
    const md = lastBirthday
      ? date && +date.slice(0, 4) - (2019 - age) === 15
        ? "05-28"
        : annual(2000, draw).slice(5)
      : annual(2000, draw).slice(5);
    const birthYear = +anchor.slice(0, 4) - age - Number(md > anchor.slice(5));
    const deferred = !member && !!date;
    const birth = deferred
      ? undefined
      : names(
          member
            ? category(member.background)
            : (role === "staff" ? staff : trainees).pop()!,
          gender,
          birthYear,
          member,
          !!date,
        );
    const trainingStartOn = date
      ? +date.slice(0, 4) - 1 + date.slice(4)
      : role === "trainee"
        ? "2019-01-01"
        : null;
    const startOn = date ?? trainingStartOn ?? r.start;
    const endOn = group?.brand?.disbandedOn;
    const soloGrade = role === "soloist" ? grades[draw(2, 6)] : undefined;
    const popularity = group
      ? Math.min(
          100,
          Math.max(0, rank(group.brand!.grade) * 12 + draw(-36, 23)),
        )
      : soloGrade
        ? rank(soloGrade) * 12 + draw(0, 11)
        : 0;
    const p: Person = {
      id,
      ...stamp(trainingStartOn ?? startOn),
      legalName: birth?.legal ?? "",
      trainedBy: company,
      debutCompanyId: date ? company : undefined,
      everDebuted: !!date,
      identity: birth?.identity,
      birthDate: birthYear + "-" + md,
      roles: [role],
      debutOn: date ?? null,
      trainingStartOn,
      portraitAssetId: null,
      archived: !!endOn,
    };
    if (deferred) {
      const overseas =
        group?.brand?.market === "全球" ||
        /海外|跨國|亞洲/.test(w.companies[company].profile?.focus ?? "") ||
        !!w.companies[company].profile?.strategy;
      const weight = internationalWeight(era(+date.slice(0, 4)), overseas);
      pending.push({
        score: nationality(0, 10000) / 10000 + weight,
        assign(k) {
          const person = names(
            k,
            gender,
            birthYear,
            undefined,
            true,
            group?.naming,
          );
          p.legalName = person.legal;
          p.identity = person.identity;
        },
      });
    }
    if (role !== "staff") {
      // Preserve the V0.1.3.2 fixed roster birthday stream. Outside S&K
      // the previous sampler consumed six draws here, including BTS.
      if (member && company !== "company-1")
        for (let n = 0; n < 6; n++) fixed(0, 1);
      p.profile = profile(
        position,
        +company.slice(8),
        popularity,
        draw,
        member?.skills?.slice() ??
          sampleSkills(
            abilities,
            position,
            member?.stage === "YUNFEI"
              ? 100
              : appearance(looks, position.includes("門面")),
            1,
            date ? 2020 - Number(date.slice(0, 4)) : null,
            company,
          ),
      );
      if (soloGrade) p.profile.soloGrade = soloGrade;
    }
    p.portraitAssetId = portrait(
      p,
      company === w.playerCompanyId,
      group?.brand?.grade,
    );
    w.people[id] = p;
    const cid = `contract-${i}` as const;
    w.contracts[cid] = {
      id: cid,
      ...stamp(startOn),
      companyId: company,
      personId: id,
      groupId: group?.id ?? null,
      startOn,
      kind: role === "idol" ? "artist" : role === "soloist" ? "solo" : role,
      status: endOn ? "ended" : "active",
      endOn,
    };
    return p;
  }
  function makeGroup(
    i: number,
    company: Company["id"],
    name: string,
    date: string,
    gender: Gender,
    grade: Grade,
    fandom: string,
    activity: string,
    tags: string[],
    market: string,
    count: number,
    roster?: CoreMember[],
    fixedShares?: number[] | null,
    history?: CareerEnd,
  ) {
    const id = `group-${i}` as const;
    const disbandedOn =
      roster && name === "WILD CARD" ? "2018-12-31" : history?.end;
    if (name === "WILD CARD")
      history = {
        end: "2018-12-31",
        peak: grade,
        reason: "2018 年團體活動結束，未記錄詳細原因",
      };
    const g: Group = {
      id,
      ...stamp(date),
      name,
      companyId: company,
      debutOn: date,
      membershipIds: [],
      brand: {
        gender,
        grade,
        fandom,
        activity: normalizeActivity(activity),
        concepts: [...tags],
        market,
        generation: era(+date.slice(0, 4)),
        disbandedOn,
        history,
      },
    };
    if (!roster)
      g.naming = strategy(
        +date.slice(0, 4),
        market,
        (w.companies[company].profile?.focus ?? "") + tags.join(""),
        branding,
      );
    w.groups[id] = g;
    const people: Person[] = [];
    for (let j = 0; j < count; j++) {
      const m = roster?.[j];
      const position =
        m?.position ??
        ["隊長、領唱", "主唱", "主舞", "主Rapper", "領舞、門面"][j] ??
        ["副唱", "領舞", "副Rapper"][(j - 5) % 3];
      const p = addPerson(
        "idol",
        company,
        gender === "混合" ? (j % 2 ? "男" : "女") : gender,
        position,
        date,
        g,
        m,
      );
      people.push(p);
      const mid = `membership-${sequence}` as const;
      g.membershipIds.push(mid);
      w.memberships[mid] = {
        id: mid,
        ...stamp(date),
        groupId: id,
        personId: p.id,
        joinedOn: date,
        leftOn: disbandedOn ?? null,
        leaderFlag: position.includes("隊長"),
      };
    }
    if (roster) {
      const youngest = people.find((p) => p.profile!.position.includes("忙內"));
      if (youngest && people.some((p) => p.birthDate > youngest.birthDate))
        youngest.birthDate = youngest.birthDate.slice(0, 4) + "-12-28";
    }
    if (!roster) {
      generated.push(g);
      people.reduce((a, b) =>
        a.birthDate > b.birthDate ? a : b,
      ).profile!.position += "、忙內";
    }
    const shares = fixedShares ?? distribute(people, roster ? fixed : int);
    people.forEach((p, j) => (p.profile!.share = shares[j]));
    acts.push({
      id,
      company,
      date,
      grade,
      concept: tags[0],
      market,
      end: disbandedOn,
    });
  }
  core.forEach(
    (
      [c, name, date, gender, grade, fandom, activity, tags, shares, members],
      i,
    ) =>
      makeGroup(
        i,
        `company-${c}`,
        name,
        date,
        gender,
        // Preserve pre-2020 roster, catalogue and market inputs.
        name === "BTS" ? "SSS" : grade,
        fandom,
        activity,
        tags,
        c === 4 || (grade === "SS" && name !== "BIGBANG") ? "全球" : "韓國",
        members.length,
        members,
        shares,
      ),
  );
  const reserved = new Set(
    [
      ...companies.map((c) => c[0]),
      ...core.flatMap((c) => [c[1], c[5]]),
      setup.name,
    ].map(key),
  );
  // Shuffle the entire catalogue but only compare a working set of
  // candidates for 66 groups. Keep scanning past reserved names.
  const available: string[][] = [];
  for (const pair of shuffled(brands, int)) {
    if (pair.some((name) => near(key(name), reserved))) continue;
    pair.forEach((name) => reserved.add(key(name)));
    available.push(pair);
    if (available.length === 120) break;
  }
  const genders = shuffled<Gender>(
    [...Array(31).fill("男"), ...Array(32).fill("女"), "混合", "混合", "混合"],
    int,
  );
  const starYears = new Set<number>();
  function groupGrade(year: number): Grade {
    const roll = int(1, 100);
    if (roll > 96 && starYears.size < 3 && !starYears.has(year)) {
      starYears.add(year);
      return "S";
    }
    return grades[Math.min(5, Math.ceil(roll / 19))];
  }
  for (let j = 0; j < 66; j++) {
    const company: Company["id"] =
      j >= 66 - s.artists / 5 ? w.playerCompanyId : plan.allocation[j];
    const c = w.companies[company],
      focus = c.profile?.focus ?? "";
    const year = int(
      Math.min(2019, Math.max(2000, +c.foundedOn.slice(0, 4) + 1)),
      2019,
    );
    const preferred = focus.includes("女團")
      ? "女"
      : focus.includes("男團")
        ? "男"
        : null;
    if (preferred) {
      const chosen = genders.indexOf(preferred, j);
      if (chosen >= 0)
        [genders[j], genders[chosen]] = [genders[chosen], genders[j]];
    }
    const gender = genders[j],
      count = j < 9 ? 4 : 5;
    const tags = concepts[year < 2008 ? int(0, 1) : int(0, 5)];
    const market =
      year >= 2012 && int(0, 2) === 0
        ? "全球"
        : year >= 2005 && int(0, 2) === 1
          ? "日本"
          : "韓國";
    const [name, fandom] = available.length
      ? chooseBrand(available, year, count, gender, market, tags[0], focus)
      : reserveGroup(reserved);
    makeGroup(
      j + core.length,
      company,
      name,
      annual(year, int),
      gender,
      groupGrade(year),
      fandom,
      "正常活動",
      tags,
      market,
      count,
    );
  }
  for (const { year, company } of plan.singles) {
    const date = annual(year, int);
    const p = addPerson(
      "soloist",
      company,
      int(0, 1) ? "男" : "女",
      ["主唱", "主唱", "主舞", "主Rapper"][abilities(0, 3)],
      date,
    );
    const style = concepts[int(0, 5)][0];
    p.profile!.style = style;
    acts.push({
      id: p.id,
      company,
      date,
      grade: p.profile!.soloGrade!,
      concept: style,
      market: year > 2010 ? "全球" : "韓國",
    });
  }
  draftCohorts(w, acts.slice(core.length), stream(803));
  // Keep the global quotas exact. Rank slots, not people or abilities.
  const overseas = origin.filter((k) => k !== 0);
  pending
    .sort((a, b) => b.score - a.score)
    .forEach((slot) => slot.assign(overseas.pop() ?? 0));
  const roll = () => leadership(0, 99999) / 100000;
  function appoint(g: Group) {
    if (g.companyId === w.playerCompanyId) return;
    const memberships = g.membershipIds.map((id) => w.memberships[id]);
    const leader = chooseLeader(
      memberships.map((m) => w.people[m.personId]),
      () => ({ leadership: roll(), maturity: roll(), korean: roll() }),
      roll,
    );
    for (const m of memberships) {
      m.leaderFlag = m.personId === leader.id;
      const profile = w.people[m.personId].profile!;
      profile.position =
        (m.leaderFlag ? "隊長、" : "") + profile.position.replace("隊長、", "");
    }
  }
  generated.forEach(appoint);
  const baselines = new Set(
    core.filter((g) => g[0] === 1).flatMap((g) => g[9].map((m) => m.stage)),
  );
  const margins = new Map(
    Object.values(w.groups).map((g) => [g.id, abilities(0, 5)]),
  );
  for (const contract of Object.values(w.contracts)) {
    const p = w.people[contract.personId],
      g = contract.groupId ? w.groups[contract.groupId] : undefined;
    if (!p.archived)
      balanceInitial(
        p,
        initialMinimum(
          p,
          w.companies[p.debutCompanyId ?? contract.companyId],
          g?.brand?.grade,
        ),
        baselines.has(p.identity!.stage)
          ? 0
          : (g ? margins.get(g.id)! : 0) + abilities(0, 2),
      );
  }
  for (const role of ["trainee", "staff"] as const) {
    const total = role === "staff" ? r.staff : r.trainees,
      owned = role === "staff" ? s.staff : s.trainees;
    for (let i = 0; i < total; i++)
      addPerson(
        role,
        i < owned ? w.playerCompanyId : `company-${int(1, 35)}`,
        int(0, 1) ? "男" : "女",
        role === "staff" ? "核心職員" : "練習生",
      );
  }
  const employees = Object.values(w.contracts).filter(
    (c) => c.kind === "staff",
  );
  const owners = employees.map((c) => c.companyId);
  reserveScouts(w, owners);
  employees.forEach((c, i) => {
    c.companyId = owners[i];
    w.people[c.personId].trainedBy = owners[i];
  });
  // Append after all active IDs, including trainees and staff.
  pending.length = 0;
  const past = stream(509);
  for (const [i, { year, company, solo, history }] of pastCareers(
    past,
  ).entries()) {
    const date = annual(year, past),
      tags = concepts[past(0, year < 2008 ? 1 : 5)];
    const gender = i % 2 ? "男" : "女";
    if (!solo) {
      const size = pastSize(
        year,
        w.companies[company].profile!.focus,
        gender,
        tags[0],
        past,
      );
      const [name, fandom] = chooseBrand(
        available,
        year,
        size,
        gender,
        "韓國",
        tags[0],
        w.companies[company].profile!.focus,
      );
      makeGroup(
        81 + i,
        company,
        name,
        date,
        gender,
        grades[Math.max(1, rank(history.peak) - 2)],
        fandom,
        "已解散",
        tags,
        "韓國",
        size,
        undefined,
        null,
        history,
      );
    } else {
      const p = addPerson(
        "soloist",
        company,
        gender,
        i % 4 ? "主唱" : "主Rapper",
        date,
      );
      p.retirement = history;
      p.retired = p.archived = true;
      p.portraitAssetId = null;
      const c = w.contracts[`contract-${sequence - 1}`];
      c.status = "ended";
      c.endOn = history.end;
      p.profile!.soloGrade = grades[Math.max(1, rank(history.peak) - 2)];
      p.profile!.style = tags[0];
      acts.push({
        id: p.id,
        date,
        company,
        grade: p.profile!.soloGrade,
        concept: tags[0],
        market: "韓國",
        end: history.end,
      });
    }
    acts.at(-1)!.peak = history.peak;
  }
  const pastOrigins = pool(pending.length, past).filter((k) => k !== 0);
  pending
    .sort((a, b) => b.score - a.score)
    .forEach((slot) => slot.assign(pastOrigins.pop() ?? 0));
  generated.slice(66).forEach(appoint);
  for (const company of Object.values(w.companies)) {
    if (!company.profile || company.profile.strategy) continue;
    const earliest = acts
      .filter((a) => a.company === company.id)
      .sort((a, b) => a.date.localeCompare(b.date))[0];
    if (earliest) {
      const name =
        w.groups[earliest.id as Group["id"]]?.name ??
        displayName(w.people[earliest.id as Person["id"]]);
      company.profile.history.push(
        earliest.date.slice(0, 4) + " 旗下 " + name + " 出道",
      );
    }
  }
  assignCareers(w);
  for (const g of Object.values(w.groups)) {
    if (g.brand?.gender !== "女" || g.brand.disbandedOn) continue;
    for (const mid of g.membershipIds) {
      const p = w.people[w.memberships[mid].personId];
      const v = p.profile!.skills;
      const body = generateBody(seed, p.id, p.identity!, "artist", w.gameDate);
      const bonus = bodyView(body, p.birthDate, w.gameDate, v[4]).actual - v[4];
      if (v[4] + bonus < 75)
        v[4] = 75 - bonus + Math.max(0, Math.floor((v[4] - 49) * 0.42));
    }
  }
  const potential = random(seed ^ 817).int;
  const corePotential = random(1995 ^ 817).int;
  for (const c of Object.values(w.contracts)) {
    const p = w.people[c.personId];
    if (!p.profile) continue;
    const grade = c.groupId ? w.groups[c.groupId].brand?.grade : undefined;
    if (p.profile.soloStructure && !p.archived) {
      const min = initialMinimum(p, w.companies[c.companyId]);
      const indices = [
        p.profile.soloStructure === "rap" ? 2 : 0,
        3,
        5,
        ...(p.profile.creation == null ? [1] : []),
      ];
      const v = p.profile.skills;
      for (let n = 0; strength(v, p.profile) < min && n < 500; n++) {
        const j = indices[n % indices.length];
        if (v[j] < 94) v[j]++;
      }
    }
    if (
      !p.archived &&
      w.groups[c.groupId!]?.brand?.gender !== "女" &&
      strength(p.profile.skills, p.profile) <
        initialMinimum(p, w.companies[p.debutCompanyId ?? c.companyId], grade)
    )
      throw Error("未達開局能力標準");
    p.profile.potentialBySkill = p.profile.skills.map((s) =>
      ceiling(s, p.identity?.aliasType === "指定" ? corePotential : potential),
    );
    if (c.kind === "trainee" && p.trainingStartOn) {
      const tier =
        c.companyId === w.playerCompanyId
          ? [0, 0, 0, 1, 3][setup.mode]
          : Math.max(
              0,
              companySizes.indexOf(
                w.companies[c.companyId].profile?.size ?? "",
              ),
            );
      trainOpeningRoster(
        p.profile,
        tier,
        months(p.trainingStartOn, w.gameDate),
        random(Math.imul(seed ^ Number(p.id.slice(7)), 0x9e3779b1)).int,
      );
    }
  }
  catalogue(w, acts, int);
  if (Object.keys(w.songs).length !== r.songs) throw Error("初始曲庫數量錯誤");
  historicalHits(w, acts);
  // Apply the opening rank only after historical generation, never on load.
  const opening = core.find((c) => c[1] === "BTS")!;
  const bts = Object.values(w.groups).find(
    (g) => g.name === opening[1],
  )!.brand!;
  bts.grade = opening[4];
  bts.gradeStep = 99;
  w.rngState = state();
  // Resolve staff names last so even archived artists keep their original name stream.
  const staffNames = identityFactory(
    seed ^ 35912,
    Object.values(w.people)
      .filter((p) => !p.roles.includes("staff"))
      .map((p) => p.legalName),
  );
  for (const p of Object.values(w.people)) {
    if (!p.roles.includes("staff")) continue;
    const name = staffNames(
      0,
      p.identity!.gender,
      Number(p.birthDate.slice(0, 4)),
      undefined,
      false,
    );
    p.legalName = name.legal;
    p.identity = name.identity;
  }
  w.recruitment ??= initializeRecruitment(w);
  refreshBodies(w);
  // Condition the opening cast only. Do not change skills, ceilings or the world RNG.
  for (const c of Object.values(w.contracts)) {
    const p = w.people[c.personId],
      profile = p.profile;
    if (!p.debutOn || p.archived || p.retired || !profile || !p.identity)
      continue;
    const brand = c.groupId ? w.groups[c.groupId].brand : undefined;
    const min = initialMinimum(
      p,
      w.companies[p.debutCompanyId ?? c.companyId],
      brand?.grade,
    );
    for (let n = 1; n <= 64; n++) {
      const actualLooks = bodyView(
        w.bodies![p.id],
        p.birthDate,
        w.gameDate,
        profile.skills[4],
      ).actual;
      if (
        (brand?.gender !== "女" || actualLooks >= 75) &&
        strength(profile.skills, { ...profile, actualLooks }) >= min
      )
        break;
      if (n === 64) throw Error("開局外貌條件不符");
      w.bodies![p.id] = generateBody(
        w.worldSeed,
        p.id + "/cast/" + n,
        p.identity,
        "artist",
        w.gameDate,
      );
    }
  }
  openMarket(w);
  initializeIntake(w);
  initializeNPC(w);
  // Mark the opening Sunday processed without generating reports.
  processIntake(w, true);
  return w;
}
