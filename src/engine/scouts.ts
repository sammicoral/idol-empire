import type { World, Person } from "./model";
import type { Input } from "./intake";
import { draw } from "./audition";
import { identityFactory } from "./identity";
import { age, plusMonths } from "./calendar";
import { rates } from "../data/balance/operations";

export function staffOffers(w: World) {
  const key = w.gameDate.slice(0, 7);
  const int = draw(w, "scouts/" + key);
  const names = identityFactory(int(1, 1e9));
  return Array.from({ length: 4 }, (_, i) => {
    const years = int(24, 54),
      ability = int(20, 100);
    const { legal, identity } = names(
      int(0, 3),
      int(0, 1) ? "女" : "男",
      +key.slice(0, 4) - years,
      undefined,
      false,
    );
    return {
      id: key + "-" + i,
      legal,
      identity,
      years,
      ability,
      salary: 2000000 + ability * 40000,
    };
  }).filter((x) => !Object.values(w.people).some((p) => p.scoutHire === x.id));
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
      nationality: p.identity?.nationality ?? "未記錄",
      salary:
        contract.salaryKRW ??
        rates.staffBase +
          (Number(p.id.slice(7)) % rates.staffSteps) * rates.staffStep,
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
    const player = c.companyId === w.playerCompanyId;
    if (
      player ? w.settings.mode < 3 : !w.companies[c.companyId].profile?.listed
    )
      continue;
    if (w.intake!.scouts.some((s) => s.company === c.companyId)) continue;
    w.intake!.scouts.push({
      person: c.personId,
      ability: draw(w, c.personId + "/staff")(40, 95),
      region: "國內",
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
