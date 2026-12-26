import type { World } from "./model";
import { command, blockingAudition } from "./audition";

// Each recruitment channel supplies its own eligible IDs and waiver operation.
export function signingDeadline(w: World) {
  for (const event of w.recruitment?.events ?? []) {
    const p = event.process;
    if (
      event.companyId !== w.playerCompanyId ||
      !p?.result ||
      p.closed ||
      p.deadline !== w.gameDate ||
      p.remindedOn === p.deadline
    )
      continue;
    const ids = Object.entries(p.entries)
      .filter(([, a]) => a.pass && !a.lost && !a.offer && !a.waived)
      .map(([id]) => id);
    if (ids.length)
      return { id: event.id, name: event.name, deadline: p.deadline, ids };
  }
}

export function resolveSigning(w: World, id: string, skip: boolean): World {
  const due = signingDeadline(w),
    target = w.clock?.signingTarget;
  if (
    !due ||
    due.id !== id ||
    !target ||
    w.clock?.pending ||
    blockingAudition(w) ||
    w.recruitment?.events.some((e) => e.process?.repliesOn === w.gameDate)
  )
    throw Error("簽約期限已變更");
  let next = w;
  if (skip)
    for (const candidate of due.ids)
      next = command(next, id, { type: "waive", id: candidate });
  const r = next.recruitment!;
  const clock = { ...next.clock! };
  delete clock.signingTarget;
  const decided = {
    ...next,
    clock,
    recruitment: {
      ...r,
      events: r.events.map((e) =>
        e.id !== id
          ? e
          : { ...e, process: { ...e.process!, remindedOn: due.deadline } },
      ),
    },
  };
  if (skip) {
    if (signingDeadline(decided)) clock.signingTarget = target;
    else if (target > w.gameDate) clock.target = target;
  }
  return decided;
}
