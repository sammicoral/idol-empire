import { levels, scenarios, unit } from "../data/balance";
import type { World } from "../engine/model";
import { months } from "./format";

export interface Entry {
  id: string;
  name: string;
  kind: string;
  date: string;
  tag: string;
  company?: string;
  group?: string;
  members?: string[];
  performer?: string;
  age?: number;
  birth?: string;
  training?: string | null;
  joined?: string;
  leader?: boolean;
  portrait?: string | null;
}
export function project(w: World) {
  const owner = w.playerCompanyId,
    me = w.companies[owner],
    mode = scenarios[w.settings.mode];
  const companies: Entry[] = Object.values(w.companies).map((c) => ({
    id: c.id,
    name: c.name,
    kind: "公司",
    date: c.foundedOn,
    tag: c.id === owner ? "玩家公司" : "競爭公司",
  }));
  const groups: Entry[] = Object.values(w.groups).map((g) => ({
    id: g.id,
    name: g.name,
    kind: "團體",
    date: g.debutOn,
    company: g.companyId,
    members: g.membershipIds.map((id) => w.memberships[id].personId),
    tag: g.membershipIds.length + " 人團體",
  }));
  const leaders = new Set(
    Object.values(w.memberships)
      .filter((m) => m.leaderFlag)
      .map((m) => m.personId),
  );
  const people: Entry[] = [];
  for (const c of Object.values(w.contracts)) {
    const p = w.people[c.personId],
      own = c.companyId === owner;
    if (!own && !p.debutOn) continue;
    const age = Math.floor(months(p.birthDate, w.gameDate) / 12);
    const kind = p.debutOn ? "藝人" : c.kind === "staff" ? "員工" : "練習生";
    people.push({
      id: p.id,
      name: p.legalName,
      kind,
      company: c.companyId,
      group: c.groupId ?? undefined,
      leader: leaders.has(p.id),
      age,
      birth: p.birthDate,
      portrait: p.portraitAssetId,
      date: p.debutOn ?? c.startOn,
      joined: own ? c.startOn : undefined,
      training: own ? p.trainingStartOn : null,
      tag: p.debutOn
        ? c.groupId
          ? "團體成員"
          : "獨唱藝人"
        : age < 16
          ? "未滿 16 歲"
          : age < 18
            ? "16 至 17 歲"
            : "18 歲以上",
    });
  }
  const songs: Entry[] = Object.values(w.songs).map((s) => ({
    id: s.id,
    name: s.title,
    kind: "作品",
    date: s.releasedOn,
    performer: s.performerId,
    tag: s.releasedOn.slice(0, 4) + " 年",
  }));
  const all = [...companies, ...groups, ...people, ...songs];
  const byId = new Map(all.map((e) => [e.id, e]));
  const artists = people.filter((e) => e.kind === "藝人");
  const history = [...companies, ...groups, ...artists, ...songs]
    .filter((e) => e.date < w.gameDate && e.date >= "2000-01-01")
    .map((e) => ({
      ...e,
      tag: e.kind === "公司" ? "成立" : e.kind === "作品" ? "發行" : "出道",
    }));
  const mine = (e: Entry) => e.company === owner;
  const lists: Record<string, Entry[]> = {
    旗下團體: groups.filter(mine),
    個人藝人: artists.filter(mine),
    練習生: people.filter((e) => e.kind === "練習生"),
    員工管理: people.filter((e) => e.kind === "員工"),
    競爭公司: companies.filter((e) => e.id !== owner),
    公司資料庫: companies,
    藝人資料庫: artists,
    團體資料庫: groups,
    音樂作品: songs,
    產業歷史: history,
  };
  return {
    owner,
    byId,
    lists,
    date: w.gameDate,
    week: w.weekIndex + 1,
    name: me.name,
    color: me.brandColor,
    mode: mode.name,
    difficulty: levels[w.settings.difficulty].name,
    initial: mode.cash * unit,
    cash: me.cashKRW,
    debt: me.debtKRW,
    state: me.status === "distressed" ? "瀕臨破產" : "營運中",
    search: all.filter((e) => !["員工", "練習生"].includes(e.kind)),
    noticeKey: "idol.notice." + w.worldSeed,
  };
}
export type View = ReturnType<typeof project>;
