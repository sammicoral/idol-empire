import type { World } from "../engine/model";
import { age } from "../engine/calendar";
import { canInvite, talentById } from "../engine/intake";
import { staffView, staffOffers } from "../engine/scouts";
import { talentLooks } from "../engine/physique";

export function intakeView(w: World) {
  const reports = (w.intake?.reports ?? [])
    .filter((l) => l.company === w.playerCompanyId)
    .map((l) => {
      const t = talentById(w, l.talent)!,
        looks = talentLooks(w, t);
      const { gender, nationality, born, raised, native, local, roman } =
        t.identity;
      const e = w.recruitment!.events.find((e) => e.id === l.event);
      const p = e?.process,
        a = p?.entries[l.talent];
      const status = a?.lost
        ? "已失效"
        : a?.offer?.reply === "接受"
          ? "正式簽約"
          : a?.offer?.reply === "拒絕"
            ? "拒絕簽約"
            : a?.offer
              ? "等待簽約回覆"
              : a?.waived
                ? "已放棄錄取"
                : p?.result
                  ? a?.pass
                    ? "通過試鏡"
                    : "未通過試鏡"
                  : l.status;
      return {
        id: l.id,
        source: l.source,
        date: l.date,
        until: l.until,
        method: l.method,
        motives: l.motives,
        description: l.description,
        estimates: l.estimates,
        status,
        event: l.event,
        trial: p?.days?.[0]?.date,
        closed: !!p?.closed,
        personal: p?.days?.[0]?.personal.includes(t.id),
        eligible: canInvite(w, l),
        portrait: "portrait:" + t.id,
        name: t.legal,
        age: age(t.birth, w.gameDate),
        birth: t.birth,
        gender,
        nationality,
        born,
        raised,
        native,
        local,
        roman,
        looks,
      };
    });
  return {
    reports,
    staff: staffView(w),
    offers: staffOffers(w),
    auto: w.intake?.auto,
    manager: w.recruitment?.supervisor !== undefined,
    alert: !w.clock?.pending ? w.intake?.alerts[0] : undefined,
  };
}
