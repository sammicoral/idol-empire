import type { World } from "./model";
export function validCEO(s: string) {
  return (
    !!s &&
    /\p{L}/u.test(s) &&
    !/[\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}]/u.test(s) &&
    Array.from(s.trim()).length <= 80
  );
}
export function fillCEO(w: World, name: string): World {
  const id = w.playerCompanyId,
    c = w.companies[id];
  if (c.ceo || !validCEO(name)) throw Error("請確認執行長姓名");
  return {
    ...w,
    companies: { ...w.companies, [id]: { ...c, ceo: name.trim() } },
  };
}
