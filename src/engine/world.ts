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
export const version = "0.1.3.1";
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
  grade: Grade,
  int: Draw,
  member?: CoreMember,
): Profile {
  const skills =
    member?.skills?.slice() ??
    [/唱/, /舞/, /Rapper/, /Center|隊長/, /門面/, /綜藝/].map((special, i) => {
      const boost =
        company === 2
          ? [0, 0, 8, 0, 4, 6]
          : company === 3
            ? [3, 4, 0, 6, 0, 5]
            : company === 4
              ? [2, 5, 4, 7, 0, 4]
              : [0, 0, 0, 0, 0, 0];
      return Math.min(
        99,
        (special.test(position)
          ? int(80, 95)
          : i === 2
            ? int(22, 69)
            : int(50, 83)) + boost[i],
      );
    });
  const popularity = Math.min(100, rank(grade) * 12 + int(0, 11));
  return {
    position,
    skills,
    popularity,
    grade,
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
  const s = scenarios[setup.mode];
  const w: World = {
    schemaVersion: 1,
    worldContentVersion: version,
    contentRevision: 2,
    balanceVersion: "0.2",
    worldSeed: seed,
    rngState: seed,
    gameDate: r.start,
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
            ? "四大娛樂公司"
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
    const k = member
      ? category(member.background)
      : (role === "staff"
          ? staff
          : role === "trainee"
            ? trainees
            : origin
        ).pop()!;
    const { legal, identity } = names(k, gender, birthYear, member, !!date);
    const trainingStartOn = date
      ? +date.slice(0, 4) - 1 + date.slice(4)
      : role === "trainee"
        ? "2019-01-01"
        : null;
    const startOn = date ?? trainingStartOn ?? r.start;
    const endOn = group?.brand?.disbandedOn;
    const grade = group
      ? grades[Math.max(0, Math.min(7, rank(group.brand!.grade) + draw(-3, 1)))]
      : date
        ? grades[draw(2, 6)]
        : "F";
    const p: Person = {
      id,
      ...stamp(trainingStartOn ?? startOn),
      legalName: legal,
      everDebuted: !!date,
      identity,
      birthDate: birthYear + "-" + md,
      roles: [role],
      debutOn: date ?? null,
      trainingStartOn,
      portraitAssetId: null,
      archived: !!endOn,
    };
    if (role !== "staff") {
      p.profile = profile(position, +company.slice(8), grade, draw, member);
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
  ) {
    const id = `group-${i}` as const;
    const disbandedOn =
      roster && name === "WILD CARD" ? "2018-12-31" : undefined;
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
        activity,
        concepts: [...tags],
        market,
        generation: era(+date.slice(0, 4)),
        disbandedOn,
      },
    };
    w.groups[id] = g;
    const people: Person[] = [];
    for (let j = 0; j < count; j++) {
      const m = roster?.[j];
      const position =
        m?.position ??
        ["隊長、領唱", "主唱", "主舞", "主Rapper", "領舞、門面"][j];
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
    if (!roster)
      people.reduce((a, b) =>
        a.birthDate > b.birthDate ? a : b,
      ).profile!.position += "、忙內";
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
        grade,
        fandom,
        activity,
        tags,
        c === 4 || grade === "SS" ? "全球" : "韓國",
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
  for (let j = 0; j < 66; j++) {
    const company: Company["id"] =
      j >= 66 - s.artists / 5 ? w.playerCompanyId : `company-${5 + (j % 31)}`;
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
      grades[int(1, 6)],
      fandom,
      "正常活動",
      tags,
      market,
      count,
    );
  }
  for (let i = 0; i < 40; i++) {
    const year = i < 20 ? 2000 + i : int(2001, 2019);
    const eligible = companies.flatMap(([, y], j) => (y < year ? [j + 1] : []));
    const company =
      `company-${i === 1 ? 3 : eligible[int(0, eligible.length - 1)]}` as const;
    const date = annual(year, int);
    const p = addPerson(
      "soloist",
      company,
      int(0, 1) ? "男" : "女",
      "主唱",
      date,
    );
    acts.push({
      id: p.id,
      company,
      date,
      grade: p.profile!.grade,
      concept: concepts[int(0, 5)][0],
      market: year > 2010 ? "全球" : "韓國",
    });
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
  for (const company of Object.values(w.companies)) {
    if (!company.profile || company.profile.strategy) continue;
    const earliest = acts
      .filter((a) => a.company === company.id)
      .sort((a, b) => a.date.localeCompare(b.date))[0];
    if (earliest) {
      const name =
        w.groups[earliest.id as Group["id"]]?.name ??
        w.people[earliest.id as Person["id"]].identity!.stage;
      company.profile.history.push(
        earliest.date.slice(0, 4) + " 旗下 " + name + " 出道",
      );
    }
  }
  catalogue(w, acts, int);
  w.rngState = state();
  return w;
}
