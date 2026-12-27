import type { World, Person } from "./model";
import type { Input } from "./intake";
import { draw } from "./audition";
import { identityFactory } from "./identity";
import { age, plusMonths } from "./calendar";
export const scoutSalary = (ability: number) => 1500000 + ability * 10000;
export function staffing(w: World, id: World["playerCompanyId"]) {
  const player = id === w.playerCompanyId,
    mode = w.settings.mode;
  const tier = player
    ? [0, 0, 0, 1, 2][mode]
    : ["小型及獨立公司", "中型公司", "中大型公司", "娛樂龍頭公司"].indexOf(
        w.companies[id].profile?.size ?? "小型及獨立公司",
      );
  const roll = draw(w, id + "/scoutCount")(1, 100);
  const count = player
    ? [0, 0, 1, 1, 2][mode]
    : [
        Number(roll > 70),
        Number(roll > 15) + Number(roll > 90),
        1 + Number(roll > 40),
        2,
      ][tier];
  return {
    count,
    range: [
      [20, 65],
      [35, 80],
      [50, 90],
      [70, 95],
    ][tier],
  };
}
// Reserve only missing slots during generation, before staff are assigned.
export function reserveScouts(w: World, owners: World["playerCompanyId"][]) {
  const slots = Object.values(w.companies).map((c) => ({
    id: c.id,
    need: staffing(w, c.id).count,
  }));
  const spare: number[] = [];
  owners.forEach((id, i) => {
    const slot = slots.find((x) => x.id === id)!;
    if (slot.need) slot.need--;
    else if (id !== w.playerCompanyId) spare.push(i);
  });
  for (const { id, need } of slots)
    for (let n = 0; n < need; n++) owners[spare.pop()!] = id;
}
export function correctPayroll(w: World) {
  let contracts = w.contracts;
  for (const s of w.intake?.scouts ?? []) {
    const c = Object.values(contracts).find(
      (c) =>
        c.kind === "staff" && c.status === "active" && c.personId === s.person,
    );
    const salaryKRW = scoutSalary(s.ability);
    if (c && c.salaryKRW !== salaryKRW) {
      if (contracts === w.contracts) contracts = { ...contracts };
      contracts[c.id] = { ...c, salaryKRW };
    }
  }
  return contracts === w.contracts ? w : { ...w, contracts };
}

export function staffOffers(w: World) {
  const key = w.gameDate.slice(0, 7);
  const int = draw(w, "scouts/" + key);
  const seed = int(1, 1e9);
  const hired = new Set(Object.values(w.people).map((p) => p.scoutHire));
  const reserved = [
    ...Object.values(w.people).map((p) => p.legalName),
    ...(w.recruitment?.pool ?? []).map((t) => t.legal),
    ...Object.values(w.recruitment?.candidates ?? {}).map((t) => t.legal),
  ];
  // Separate name streams keep the other offers stable after a hire.
  return Array.from({ length: 4 }, (_, i) => {
    const names = identityFactory(seed + i, reserved);
    const years = int(24, 54),
      ability = int(20, 100);
    const { legal, identity } = names(
      0,
      int(0, 1) ? "女" : "男",
      +key.slice(0, 4) - years,
      undefined,
      false,
    );
    if (!hired.has(key + "-" + i)) reserved.push(legal);
    return {
      id: key + "-" + i,
      legal,
      identity,
      years,
      ability,
      salary: scoutSalary(ability),
    };
  }).filter((x) => !hired.has(x.id));
}
export function staffView(w: World) {
  const staff =
    w.intake?.scouts.filter((s) => s.company === w.playerCompanyId) ?? [];
  return staff.map((s) => {
    const p = w.people[s.person],
      contract = Object.values(w.contracts).find(
        (c) => c.personId === s.person,
      )!;
    return {
      ...s,
      name: p.legalName,
      age: age(p.birthDate, w.gameDate),
      salary: contract.salaryKRW ?? scoutSalary(s.ability),
    };
  });
}
export function initialScouts(w: World) {
  for (const c of Object.values(w.contracts)) {
    if (
      c.status !== "active" ||
      c.kind !== "staff" ||
      c.trainer ||
      c.personId === w.recruitment?.supervisorId
    )
      continue;
    const { count, range } = staffing(w, c.companyId);
    const used = w.intake!.scouts.filter(
      (s) => s.company === c.companyId,
    ).length;
    if (used >= count) continue;
    const ability = draw(w, c.personId + "/staff")(range[0], range[1]);
    w.intake!.scouts.push({
      person: c.personId,
      ability,
      region: used ? "海外" : "國內",
      gender: "不限",
      paused: false,
      company: c.companyId,
    });
  }
}
export function manageScout(
  w: World,
  input: Extract<Input, { op: "hire" | "fire" | "assign" }>,
) {
  const company = w.playerCompanyId,
    state = w.intake!,
    staff = state.scouts.filter((s) => s.company === company);
  const fail = () => {
    throw Error("請確認星探人數、資金及地區安排");
  };
  const region =
    input.region ??
    staff.find((s) => s.person === input.id)?.region ??
    (staff.some((s) => s.region === "國內") ? "海外" : "國內");
  if (
    input.op !== "fire" &&
    staff.some((s) => s.person !== input.id && s.region === region)
  )
    fail();
  if (input.op === "hire") {
    const candidate = staffOffers(w).find((x) => x.id === input.id);
    if (
      !candidate ||
      staff.length >= 2 ||
      (w.companies[company].cashKRW ?? 0) < candidate.salary
    )
      return fail();
    const id: Person["id"] = ("person-" +
      (1 +
        Math.max(
          ...Object.keys(w.people)
            .filter((k) => k.startsWith("person-"))
            .map((k) => +k.slice(7)),
        ))) as Person["id"];
    const cid =
      `contract-${1 + Math.max(...Object.keys(w.contracts).map((k) => +k.slice(9)))}` as const;
    const stamps = { createdOn: w.gameDate, updatedOn: w.gameDate };
    w.people = {
      ...w.people,
      [id]: {
        ...stamps,
        id,
        legalName: candidate.legal,
        identity: candidate.identity,
        roles: ["staff"],
        scoutHire: input.id,
        birthDate: plusMonths(w.gameDate, -candidate.years * 12),
        trainingStartOn: null,
        debutOn: null,
        portraitAssetId: null,
      },
    };
    w.contracts = {
      ...w.contracts,
      [cid]: {
        ...stamps,
        id: cid,
        companyId: company,
        personId: id,
        kind: "staff",
        groupId: null,
        status: "active",
        startOn: w.gameDate,
        salaryKRW: candidate.salary,
      },
    };
    state.scouts.push({
      company,
      person: id,
      ability: candidate.ability,
      region,
      gender: "不限",
      paused: false,
    });
  } else {
    const s = staff.find((s) => s.person === input.id);
    if (!s) return fail();
    if (input.op === "fire") {
      state.scouts = state.scouts.filter((x) => x !== s);
      const c = Object.values(w.contracts).find(
        (c) => c.personId === s.person,
      )!;
      w.contracts = {
        ...w.contracts,
        [c.id]: { ...c, status: "ended", endOn: w.gameDate },
      };
      w.people = {
        ...w.people,
        [s.person]: { ...w.people[s.person], scoutLeft: w.gameDate },
      };
    } else {
      s.gender = input.gender ?? s.gender;
      s.region = input.region ?? s.region;
      s.paused = input.paused ?? s.paused;
    }
  }
}
