import { rules, scenarios, unit } from "../src/data/balance";
import type {
  World,
  Setup,
  Group,
  Role,
  Id,
  Company,
  Person,
} from "../src/engine/model";
import { random } from "../src/engine/random";
const r = { ...rules, start: "2020-01-01" };
function entity<K extends string>(kind: K, n: number, date: string) {
  return { id: `${kind}-${n}` as Id<K>, createdOn: date, updatedOn: date };
}
function combine(n: number, a: string, b: string) {
  return a[n % a.length] + b[Math.floor(n / a.length) % b.length];
}
export function generate(setup: Setup, seed: number): World {
  const { int, state } = random(seed);
  const s = scenarios[setup.mode];
  const w: World = {
    schemaVersion: 1,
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
  };
  const last = Number(r.start.slice(0, 4)) - 1;
  const date = (year: number) => year + "-01-01";
  const npc = (): Company["id"] =>
    ("company-" + int(1, r.npcs)) as Company["id"];
  for (let i = 0; i <= r.npcs; i++) {
    const foundedOn = date(
      i
        ? r.historyStart - 1
        : s.artists
          ? r.playerFounded
          : s.trainees
            ? r.newFounded
            : last + 1,
    );
    const company: Company = {
      ...entity("company", i, foundedOn),
      foundedOn,
      name: i
        ? combine(i, "璃澄弦霧朔絃森", "光域潮島庭堂") + "娛樂"
        : setup.name,
      brandColor: i ? null : setup.color,
      cashKRW: i ? null : s.cash * unit,
      debtKRW: i ? null : s.debt * unit,
      status: !i && s.debt ? "distressed" : "active",
    };
    w.companies[company.id] = company;
  }
  let count = 0;
  const fixedCount = r.fixedCompanies * (r.members + 1);
  const fixedInt = random(r.historyStart).int;
  const namePool = 1000 - fixedCount;
  const offset = int(0, namePool - 1);
  function person(
    role: Role,
    companyId: Company["id"],
    groupId: Group["id"] | null = null,
    year?: number,
  ) {
    const i = count++,
      n = i < fixedCount ? i : fixedCount + ((offset + i) % namePool);
    const draw = i < fixedCount ? fixedInt : int;
    const debutOn = year ? date(year) : null;
    const trainingStartOn = year
      ? date(year - r.trainingYears)
      : role === "trainee"
        ? date(last)
        : null;
    const age = year
      ? draw(...r.debutAge)
      : role === "staff"
        ? int(...r.staffAge)
        : r.traineeAges[int(0, r.traineeAges.length - 1)];
    const startOn = debutOn ?? trainingStartOn ?? r.start;
    const birthday =
      String(draw(1, 12)).padStart(2, "0") +
      "-" +
      String(draw(1, 28)).padStart(2, "0");
    const birthYear = (year ?? last + 1) - age - Number(birthday !== "01-01");
    const p: Person = {
      ...entity("person", i, trainingStartOn ?? startOn),
      legalName:
        "韓徐尹安宋柳白林崔金"[Math.floor(n / 100)] +
        combine(n, "惠書雅知泰恩志世智允", "彬妍宇瑞俊真賢熙律娜"),
      roles: [role],
      birthDate: birthYear + "-" + birthday,
      trainingStartOn,
      debutOn,
      portraitAssetId: null,
    };
    w.people[p.id] = p;
    const c = entity("contract", i, startOn);
    w.contracts[c.id] = {
      ...c,
      companyId,
      groupId,
      personId: p.id,
      startOn,
      status: "active",
      kind: role === "idol" ? "artist" : role === "soloist" ? "solo" : role,
    };
    return p.id;
  }
  const acts: { id: Group["id"] | Person["id"]; year: number }[] = [];
  for (let i = 0; i < r.groups; i++) {
    const fixed = i < r.fixedCompanies;
    const player = i >= r.groups - s.artists / r.members;
    const year =
      i <= last - r.historyStart
        ? r.historyStart + i
        : int(player ? r.playerFounded + 1 : r.historyStart, last);
    const companyId: Company["id"] = player
      ? w.playerCompanyId
      : fixed
        ? `company-${i + 1}`
        : npc();
    const debutOn = date(year);
    const g: Group = {
      ...entity("group", i, debutOn),
      name: combine(i, "銀月夏流白青暖夜初天", "環羽雨音夢境弧序"),
      companyId,
      debutOn,
      membershipIds: [],
    };
    w.groups[g.id] = g;
    acts.push({ id: g.id, year });
    for (let k = 0; k < r.members + Number(i < r.largerGroups); k++) {
      const personId = person("idol", companyId, g.id, year);
      const m = entity("membership", count, debutOn);
      w.memberships[m.id] = {
        ...m,
        personId,
        groupId: g.id,
        joinedOn: debutOn,
        leftOn: null,
        leaderFlag: k === 0,
      };
      g.membershipIds.push(m.id);
    }
  }
  for (let i = 0; i < r.solos; i++) {
    const year = int(r.historyStart, last);
    acts.push({ id: person("soloist", npc(), null, year), year });
  }
  for (const role of ["trainee", "staff"] as const) {
    const total = role === "staff" ? r.staff : r.trainees,
      owned = role === "staff" ? s.staff : s.trainees;
    for (let i = 0; i < total; i++)
      person(role, i < owned ? w.playerCompanyId : npc());
  }
  for (let i = 0; i < 1500; i++) {
    const act = acts[i % acts.length];
    const year = i < acts.length ? act.year : int(act.year, last);
    const releasedOn =
      year +
      "-" +
      String(i < acts.length ? 1 : int(1, 12)).padStart(2, "0") +
      "-15";
    const song = entity("song", i, releasedOn);
    w.songs[song.id] = {
      ...song,
      title:
        combine(i, "暮雪深蒼晨暖晴微晚夏", "光海霧星風夜雨花夢月") +
        "的" +
        [
          "信",
          "約定",
          "彼岸",
          "側影",
          "戀人",
          "回聲",
          "輪廓",
          "旅途",
          "絮語",
          "節拍",
          "日記",
          "碎片",
          "秘密",
          "溫度",
          "視線",
        ][Math.floor(i / 100)],
      releasedOn,
      performerId: act.id,
    };
  }
  w.rngState = state();
  return w;
}
