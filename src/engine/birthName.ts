import type { Person, World } from "./model";
import { family, syllable } from "../data/content/names";
export type BirthName = { legal: string; local: string; roman: string };
export function spelling(p: Person): BirthName {
  const names = p.identity ?? p.birthSpelling;
  return {
    legal: p.legalName,
    local: names?.local ?? p.legalName,
    roman: names?.roman ?? "",
  };
}
export function suggestion(local: string) {
  const [surname, a, b, ...rest] = [...local.normalize("NFC")];
  const f = family[surname],
    x = syllable[a],
    y = syllable[b];
  if (!rest.length && f && x && y)
    return {
      legal: f.zh + x.zh + y.zh,
      roman: f.latin + " " + x.latin + y.latin.toLowerCase(),
    };
}
export function eligible(p: Person) {
  return (
    !p.birthNameEdited &&
    !p.everDebuted &&
    !p.debutOn &&
    !p.retired &&
    !p.archived &&
    p.roles.length === 1 &&
    p.roles[0] === "trainee"
  );
}
function clean(value: string) {
  if (/[\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}]/u.test(value))
    throw Error("姓名不可包含控制字元。");
  const s = value.normalize("NFC").trim().replace(/ +/g, " ");
  if (!/\p{L}/u.test(s) || [...s].length > 80)
    throw Error("姓名須包含文字，且不可超過 80 個字元。");
  return s;
}
export function checkName(before: BirthName, draft: BirthName) {
  const legal = clean(draft.legal),
    local = draft.local === "" ? legal : clean(draft.local),
    roman = draft.roman === "" ? "" : clean(draft.roman);
  const result = { legal, local, roman };
  if (legal === before.legal && !draft.local && !draft.roman)
    throw Error("請先變更姓名。");
  if (
    (Object.keys(result) as (keyof BirthName)[]).every(
      (k) => result[k] === before[k].normalize("NFC"),
    )
  )
    throw Error("請先變更姓名。");
  if (
    legal !== before.legal &&
    (local === before.local || (roman && roman === before.roman))
  )
    throw Error("請同步更新原文與拼音，或清空使用預設值。");
  return result;
}
export function editBirthName(
  w: World,
  id: Person["id"],
  draft: BirthName,
): World {
  const p = w.people[id];
  if (
    !p ||
    !eligible(p) ||
    !Object.values(w.contracts).some(
      (c) =>
        c.personId === id &&
        c.kind === "trainee" &&
        c.status === "active" &&
        c.companyId === w.playerCompanyId,
    ) ||
    Object.values(w.contracts).some(
      (c) => c.personId === id && (c.kind === "artist" || c.kind === "solo"),
    ) ||
    Object.values(w.memberships).some((m) => m.personId === id)
  )
    throw Error("此角色已無修改資格。");
  const { legal, local, roman } = checkName(spelling(p), draft);
  const person: Person = { ...p, legalName: legal, birthNameEdited: true };
  if (p.identity)
    person.identity = {
      ...p.identity,
      local,
      roman,
      stage: p.identity.aliasType === "本名" ? legal : p.identity.stage,
    };
  else person.birthSpelling = { local, roman };
  return { ...w, people: { ...w.people, [id]: person } };
}
