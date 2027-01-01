import { retireTrainees } from "./market";
import { correctPayroll } from "./scouts";
import { initializeIntake } from "./intake";
import { refreshBodies } from "./physique";
import {
  openMarket,
  upgradeReports,
  initializeRecruitment,
} from "./recruitment";
import { initializeNPC, syncPayroll } from "./npc";
import { activity, assignCareers } from "./careers";
import { historicalHits } from "./hits";
import type { World } from "./model";
import { validate } from "./summary";

export function migrate(input: World) {
  let world = upgrade(input);
  if (!world.recruitment?.market) {
    world = { ...world };
    openMarket(world);
  } else {
    // Discard obsolete market auto-invite settings and female heights, without mutating the save.
    const market = world.recruitment.market;
    const stale = Object.entries(market.entries).filter(([, row]) =>
      Object.hasOwn(row, "femaleHeight"),
    );
    if (stale.length || market.auto) {
      const entries = { ...market.entries };
      for (const [id, row] of stale) {
        entries[id] = { ...row };
        Reflect.deleteProperty(entries[id], "femaleHeight");
      }
      world = {
        ...world,
        recruitment: {
          ...world.recruitment,
          market: { serial: market.serial, last: market.last, entries },
        },
      };
    }
  }
  if (!world.bodies) {
    world = { ...world };
    refreshBodies(world);
  }
  const previous = world.contracts;
  if (!world.intake) {
    world = { ...world };
    initializeIntake(world);
  } else world = correctPayroll(world);
  if (previous !== world.contracts) syncPayroll(world, previous, !input.npc);
  const contracts = retireTrainees(world);
  if (contracts !== world.contracts) world = { ...world, contracts };
  if (!world.clock?.target) return world;
  const clock = { ...world.clock };
  if (clock.pending || world.recruitment?.events.some((e) => e.process?.popup))
    clock.interruptedTo = clock.target;
  delete clock.target;
  return { ...world, clock };
}
function upgrade(input: World) {
  if (input.dataRevision === 4) {
    validate(input);
    if (input.npc)
      return input.recruitment
        ? upgradeReports(input)
        : { ...input, recruitment: initializeRecruitment(input) };
    const upgraded = { ...input, companies: structuredClone(input.companies) };
    initializeNPC(upgraded);
    upgraded.recruitment ??= initializeRecruitment(upgraded);
    validate(upgraded);
    return upgraded;
  }
  if (input.dataRevision != null) throw Error("不支援的資料版本");
  const w = structuredClone(input);
  const writers = new Map<string, string>();
  for (const g of Object.values(w.groups))
    if (g.brand)
      g.brand.activity = g.brand.disbandedOn
        ? "已解散"
        : activity(g.brand.activity);
  for (const s of Object.values(w.songs))
    if (s.music) {
      for (const [role, name] of Object.entries(s.music.credits)) {
        if (!name || w.externalCreators?.[name]) continue;
        if (Object.hasOwn(w.people, name)) {
          const links = (s.music.contributors ??= {});
          links[role] = [
            ...new Set([...(links[role] ?? []), name as keyof World["people"]]),
          ];
          s.music.credits[role] = "";
          continue;
        }
        const id = writers.get(name) ?? "legacy-writer-" + writers.size;
        writers.set(name, id);
        (w.externalCreators ??= {})[id] = name;
        s.music.credits[role] = id;
      }
      Reflect.deleteProperty(s.music, "peak");
      Reflect.deleteProperty(s.music, "secondary");
    }
  assignCareers(w);
  historicalHits(w);
  w.dataRevision = 4;
  initializeNPC(w);
  w.recruitment ??= initializeRecruitment(w);
  validate(w);
  return w;
}
export const importWorld = (json: string) => migrate(JSON.parse(json));
export function exportWorld(w: World) {
  return JSON.stringify(migrate(w));
}
