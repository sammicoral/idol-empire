import {formalMonths} from "../engine/market"
import {intakeView} from "./intakeView"
import { insight } from "../engine/audition";
import { ownedInsight, recruitmentView } from "../engine/recruitment";
import { planner } from "./officeView";
import { report } from "../engine/finance";
import { companySize } from "../engine/companySize";
import { hitIndex } from "../engine/hits";
import { levels, scenarios, unit } from "../data/balance";
import type { World } from "../engine/model";

import { publicProfile, type Facts } from "./publicProfile";
import type { Grade } from "../data/content/core";
import { eligible, spelling, type BirthName } from "../engine/birthName";
import { displayName } from "../engine/displayName";
const formats: Record<string, string> = {
  "Single Album": "Single",
  "Mini Album": "EP",
  "Full Album": "Album",
  Repackage: "改版專輯",
};
// Internal tie-breaker, omitted from public records.
const steps = new WeakMap<Entry, number>();
export function compareGradeSteps(a: Entry, b: Entry) {
  return (steps.get(b) ?? 0) - (steps.get(a) ?? 0);
}
export interface Entry {
  hitYear?: number;
  credits?: Record<string, string[]>;
  soloCompany?: string;
  relative?: { tied: boolean; share: number; rank: number };
  average?: number;
  actualLooks?: number;
  trainingMonths?: number;
  participants?: string[];
  creators?: string[];
  collaborators?: string[];
  editable?: BirthName;
  strategy?: number[];
  facts?: Facts;
  keywords?: string;
  grade?: Grade;
  skills?: Record<string, number>;
  appearanceText?: string;
  nationality?: string;
  legal?: string;
  archived?: boolean;
  album?: string;
  tracks?: string[];
  lead?: string;
  history?: string[];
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
  remaining?: number;
  training?: string | null;
  joined?: string;
  leader?: boolean;
  portrait?: string | null;
}
import { age as ageAt, daysBetween } from "../engine/calendar";
export function project(w: World, saveId?: string) {
  const owner = w.playerCompanyId,
    me = w.companies[owner],
    mode = scenarios[w.settings.mode];
  const oldStages = new Map<string, string>();
  for (const person of Object.values(w.people)) {
    if (
      person.debutOn &&
      person.identity &&
      /[가-힣]/.test(person.identity.stage)
    )
      oldStages.set(person.identity.stage, displayName(person));
  }
  function historyText(s: string) {
    return s.replace(
      /旗下 (.+) 出道$/,
      (_, n) => "旗下 " + (oldStages.get(n) ?? n) + " 出道",
    );
  }
  const companies: Entry[] = Object.values(w.companies).map((c) => ({
    id: c.id,
    name: c.name,
    kind: "公司",
    date: c.foundedOn,
    tag:
      companySize(c.profile?.size) ||
      (c.id === owner ? "玩家公司" : "競爭公司"),
    history: c.profile?.history.map(historyText),
    strategy: c.profile?.strategy,
    facts: c.profile
      ? {
          定位: c.profile.focus,
          規模: companySize(c.profile.size),
          ...(c.profile.strategy
            ? {
                ...(c.profile.listingYear
                  ? { 上市年份: c.profile.listingYear + " 年" }
                  : {}),
                上市狀態: c.profile.listed ? "已上市" : "尚未上市",
                初始營收占比目標: c.profile.target + "%（非實際營收）",
              }
            : {}),
        }
      : undefined,
  }));
  const hits = hitIndex(w);
  const groups: Entry[] = Object.values(w.groups).map((g) => ({
    id: g.id,
    name: g.name,
    kind: "團體",
    date: g.debutOn,
    company: g.companyId,
    members: g.membershipIds.map((id) => w.memberships[id].personId),
    grade: hits.grade(g.id, g.brand?.grade),
    keywords: g.brand?.fandom,
    archived: !!g.brand?.disbandedOn,
    facts: g.brand
      ? {
          活動狀態: g.brand.activity,
          ...(g.brand.history
            ? {
                解散日期: g.brand.history.end,
                歷史高峰: g.brand.history.peak,
                解散背景: g.brand.history.reason,
              }
            : {}),
          類型: g.brand.gender === "混合" ? "混聲企劃" : g.brand.gender + "團",
          粉絲名稱: g.brand.fandom,
          團體概念: g.brand.concepts.join("、"),
          世代: "第 " + g.brand.generation + " 代",
          目標市場: g.brand.market,
        }
      : undefined,
    tag: g.membershipIds.length + " 人團體",
  }));
  for (const entry of groups) {
    const step = w.groups[entry.id as keyof World["groups"]].brand?.gradeStep;
    if (step !== undefined) steps.set(entry, step);
  }
  const leaders = new Set(
    Object.values(w.memberships)
      .filter((m) => m.leaderFlag)
      .map((m) => m.personId),
  );
  const unlocked = insight(w);
  const people: Entry[] = [];
  for (const c of Object.values(w.contracts)) {
    const p = w.people[c.personId],
      own = c.companyId === owner;
    if (p.scoutLeft||c.kind==="trainee"&&c.status!=="active") continue;
    if (!own && (c.kind === "trainee" || !p.debutOn)) continue;
    const age = ageAt(p.birthDate, w.gameDate);
    const kind = p.debutOn ? "藝人" : c.kind === "staff" ? "員工" : "練習生";
    const info = publicProfile(
      p,
      own,
      c.groupId ? w.groups[c.groupId] : undefined,
      w,
    );
    if (own && kind !== "員工" && unlocked) {
      Object.assign(info.facts, { 人才洞察: ownedInsight(w, p) });
    }
    info.grade = hits.grade(p.id, info.grade);
    if (p.retirement)
      Object.assign(info.facts, {
        退役日期: p.retirement.end,
        歷史高峰: p.retirement.peak,
        退役背景: p.retirement.reason,
      });
    people.push({
      id: p.id,
      name: displayName(p),
      trainingMonths:
        own && p.trainingStartOn
          ? formalMonths(w,p.id,p.trainingStartOn)
          : undefined,
      legal: p.legalName,
      editable:
        own && c.kind === "trainee" && c.status === "active" && eligible(p)
          ? spelling(p)
          : undefined,
      archived: p.archived || p.retired,
      ...info,
      remaining:
        own && c.status === "active" && c.endOn && c.endOn >= w.gameDate
          ? daysBetween(w.gameDate, c.endOn)
          : undefined,
      soloCompany: p.roles.includes("soloist")
        ? (p.profile?.soloCompanyId ?? c.companyId)
        : undefined,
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
      tag: p.retired
        ? "已退役 Solo"
        : p.debutOn
          ? c.groupId
            ? "團體成員"
            : "獨唱藝人"
          : kind === "員工"
            ? "在職"
            : "培訓中",
    });
  }
  const songs: Entry[] = Object.values(w.songs).map((s) => ({
    id: s.id,
    name: s.title,
    kind: "作品",
    date: s.releasedOn,
    performer: s.performerId,
    album: s.music?.albumId,
    hitYear: hits.years.get(s.id),
    credits: s.music
      ? Object.fromEntries(
          Object.entries(s.music.credits).map(([role, name]) => [
            role,
            [...(s.music?.contributors?.[role] ?? []), ...(name ? [name] : [])],
          ]),
        )
      : undefined,
    company: s.music ? w.albums?.[s.music.albumId].companyId : undefined,
    facts: s.music
      ? {
          類別: s.music.lead ? "主打歌" : "收錄曲",
          曲風: s.music.genre,
          歌詞主題: s.music.theme,
          演唱語言: s.music.language,
        }
      : undefined,
    tag: s.releasedOn.slice(0, 4) + " 年",
  }));
  const albums: Entry[] = Object.values(w.albums ?? {}).map((a) => ({
    id: a.id,
    name: a.title,
    kind: "專輯",
    tag: formats[a.type] ?? a.type,
    date: a.releasedOn,
    performer: a.performerId,
    company: a.companyId,
    tracks: a.tracks,
    creators: a.creatorIds,
    collaborators: a.collaboratorIds,
    participants:
      a.participantIds ??
      w.groups[a.performerId as keyof World["groups"]]?.membershipIds
        .map((id) => w.memberships[id])
        .filter(
          (m) =>
            m.joinedOn <= a.releasedOn &&
            (!m.leftOn || m.leftOn > a.releasedOn),
        )
        .map((m) => m.personId),
    lead: a.lead,
    facts: {
      類型: formats[a.type] ?? a.type,
      專輯概念: a.concept,
      ...(a.genre ? { 曲風: a.genre } : {}),
      發行市場: a.market,
      主要媒介: a.medium,
      歷史銷量: a.sales.toLocaleString("zh-TW") + " 份",
    },
    history: w.awards
      ?.filter((t) => t.albumId === a.id)
      .map((t) => t.year + " " + t.name),
  }));
  const all = [...companies, ...groups, ...people, ...songs, ...albums];
  function index(entries: Entry[], keys: (e: Entry) => string[]) {
    const result = new Map<string, Entry[]>();
    for (const entry of entries)
      for (const id of new Set(keys(entry))) {
        if (!result.has(id)) result.set(id, []);
        result.get(id)!.push(entry);
      }
    return result;
  }
  const releasesByArtist = index(
    [...albums].sort((a, b) => b.date.localeCompare(a.date)),
    (e) => [
      e.performer!,
      ...(e.participants ?? []),
      ...(e.collaborators ?? []),
      ...(e.creators ?? []),
    ],
  );
  const songsByCreator = index(songs, (e) =>
    Object.values(e.credits ?? {}).flat(),
  );
  const byId = new Map(all.map((e) => [e.id, e]));
  for (const [id, name] of Object.entries(w.externalCreators ?? {}))
    byId.set(id, { id, name, kind: "外部創作者", tag: "創作", date: "" });
  const artists = people.filter((e) => e.kind === "藝人");
  const history: Entry[] = [
    ...companies,
    ...groups,
    ...artists,
    ...songs,
    ...albums,
  ]
    .filter(
      (e) =>
        e.date < w.gameDate &&
        e.date >= (w.worldContentVersion ? "1990-01-01" : "2000-01-01"),
    )
    .map((e) => ({
      ...e,
      tag: e.kind === "公司" ? "成立" : e.performer ? "發行" : "出道",
    }));
  for (const c of companies)
    for (const milestone of c.history?.slice(1) ?? [])
      history.push({
        ...c,
        date: milestone.slice(0, 4),
        tag: milestone.slice(5),
      });
  for (const a of albums)
    for (const award of a.history ?? [])
      history.push({ ...a, date: award.slice(0, 4), tag: award.slice(5) });
  for (const g of groups)
    if (g.archived)
      history.push({
        ...g,
        date: w.groups[g.id as keyof World["groups"]].brand!.disbandedOn!.slice(
          0,
          4,
        ),
        tag: "解散",
      });
  const mine = (e: Entry) => e.company === owner;
  const lists: Record<string, Entry[]> = {
    旗下團體: groups.filter(mine),
    個人藝人: artists.filter(mine),
    練習生: people.filter((e) => e.kind === "練習生"),
    員工管理: people.filter((e) => e.kind === "員工"),
    競爭公司: companies.filter((e) => e.id !== owner),
    公司資料庫: companies,
    藝人資料庫: artists.filter((e) => !e.archived),
    團體資料庫: groups.filter((e) => !e.archived),
    歷史陣容: [...groups, ...artists].filter((e) => e.archived),
    專輯與單曲: albums,
    音樂作品: songs,
    產業歷史: history,
  };
  const finance = report(w);
  return {
    owner,
    recruitment: recruitmentView(w),
    intake:intakeView(w),
    byId,
    releasesByArtist,
    songsByCreator,
    lists,
    date: w.gameDate,
    advanceTarget: w.clock?.interruptedTo,
    week: w.weekIndex + 1,
    ...planner(w, finance),
    name: me.name,
    ceo: me.ceo,
    color: me.brandColor,
    mode: mode.name,
    difficulty: levels[w.settings.difficulty].name,
    initial: mode.cash * unit,
    cash: me.cashKRW,
    finance,
    debt: me.debtKRW,
    state: me.status === "distressed" ? "瀕臨破產" : "營運中",
    search: all.filter(
      (e) => e.kind !== "員工" && (e.kind !== "練習生" || e.company === owner),
    ),
    noticeKey: "idol.notice." + (saveId ?? w.worldSeed),
  };
}
export type View = ReturnType<typeof project>;
