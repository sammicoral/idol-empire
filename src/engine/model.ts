import type { Grade, Gender } from "../data/content/core";
import type { levels } from "../data/balance";
export type Setup = {
  ceo: string;
  mode: number;
  difficulty: keyof typeof levels;
  name: string;
  color: string;
};
export type Id<K extends string> = `${K}-${number}`;
type Entity<K extends string> = {
  readonly id: Id<K>;
  createdOn: string;
  updatedOn: string;
};
export type Company = Entity<"company"> & {
  ceo?: string;
  debutPolicy?: import("./ability").Policy;
  profile?: {
    size: string;
    focus: string;
    strategy?: number[];
    listed?: boolean;
    listingYear?: number;
    target?: number;
    history: string[];
  };
  name: string;
  brandColor: string | null;
  operations?: import("./finance").Resources;
  cashKRW: number | null;
  debtKRW: number | null;
  foundedOn: string;
  status: "active" | "distressed";
};
export type Role = "idol" | "soloist" | "trainee" | "staff";
export type Person = (Entity<"person"> | Entity<"talent">) & {
  scoutHire?: string;
  scoutLeft?: string;
  trainedBy?: Company["id"];
  debutCompanyId?: Company["id"];
  legalName: string;
  birthNameEdited?: boolean;
  everDebuted?: boolean;
  birthSpelling?: { local: string; roman: string };
  birthDate: string;
  roles: Role[];
  trainingStartOn: string | null;
  debutOn: string | null;
  portraitAssetId: string | null;
  identity?: Identity;
  profile?: Profile;
  archived?: boolean;
  retired?: boolean;
  retirement?: import("./past").CareerEnd;
  opinion?: { pressure: number; confidence: number; requests: string[] };
};
type Contract = Entity<"contract"> & {
  terms?: {
    source: string;
    allowance: number;
    dorm: true;
    dating: false;
    guaranteed: false;
  };
  salaryKRW?: number;
  trainer?: boolean;
  intensity?: "休息" | "低頻" | "正常" | "高強度";
  personId: Person["id"];
  companyId: Company["id"];
  groupId: Group["id"] | null;
  kind: "artist" | "solo" | "staff" | "trainee";
  status: "active" | "ended";
  endOn?: string;
  startOn: string;
};
export type Group = Entity<"group"> & {
  naming?: import("./aliases").Naming;
  name: string;
  debutOn: string;
  companyId: Company["id"];
  brand?: {
    gender: Gender;
    concepts: string[];
    grade: Grade;
    /** Optional ordinal within the grade, 0–99. Missing means 0. */
    gradeStep?: number;
    fandom: string;
    activity: import("./careers").Activity;
    market: string;
    disbandedOn?: string;
    history?: import("./past").CareerEnd;
    generation: number;
  };
  membershipIds: Id<"membership">[];
};
type Membership = Entity<"membership"> & {
  personId: Person["id"];
  groupId: Group["id"];
  joinedOn: string;
  leaderFlag: boolean;
  leftOn: string | null;
};
export type Song = Entity<"song"> & {
  music?: {
    albumId: Id<"album">;
    genre: string;
    contributors?: Record<string, Person["id"][]>;
    theme: string;
    language: string;
    lead: boolean;
    credits: Record<string, string>;

    derivedFrom?: Id<"song">;
  };
  title: string;
  performerId: Group["id"] | Person["id"];
  releasedOn: string;
};
type Table<T extends { id: string }> = Record<T["id"], T>;
export interface World {
  intake?: import("./intake").Intake;
  bodies?: Record<string, import("./physique").Body>;
  recruitment?: import("./recruitment").Recruitment;
  office?: import("./office").Office;
  npc?: import("./npc").Management;
  finance?: import("./finance").Finance;
  schemaVersion: 1;
  dataRevision?: 4;
  initialSongCount?: number;
  pastRoster?: true;
  annualHits?: Record<number, Song["id"][]>;
  externalCreators?: Record<string, string>;
  worldContentVersion?: string;
  contentRevision?: 2;
  albums?: Table<Album>;
  awards?: Award[];
  marketTargets?: number[];

  balanceVersion: string;
  worldSeed: number;
  rngState: number;
  gameDate: string;
  clock?: import("./time").Clock;
  saveRevision?: number;
  weekIndex: number;
  playerCompanyId: Company["id"];
  settings: Pick<Setup, "mode" | "difficulty">;
  companies: Table<Company>;
  people: Table<Person>;
  contracts: Table<Contract>;
  groups: Table<Group>;
  memberships: Table<Membership>;
  songs: Table<Song>;
}
export interface Identity {
  stage: string;
  local: string;
  roman: string;
  gender: "男" | "女";
  ancestry: string;
  background: string;
  nationality: string;
  born: string;
  raised: string;
  native: string;
  aliasType: string;
}
export interface Profile {
  style?: string;
  creation?: number | null;
  soloStructure?: "vocal" | "rap";
  soloCompanyId?: Company["id"];
  position: string;
  skills: number[];
  potentialBySkill?: number[];
  popularity: number;
  /** Legacy snapshots only. */ grade?: Grade;
  soloGrade?: Grade;
  share?: number;
  goal: string;
  health: "健康" | "短期病休" | "長期病休";
  personality?: string;
  stressTolerance?: number;
  psychology?: string;
  relationships?: string[];
}
export type Album = Entity<"album"> & {
  title: string;
  performerId: Song["performerId"];
  companyId: Company["id"];
  releasedOn: string;
  tracks: Song["id"][];
  lead: Song["id"];
  concept: string;
  market: string;
  sales: number;
  medium: string;
  genre?: string;
  type:
    | "數位單曲"
    | "Single Album"
    | "Mini Album"
    | "Full Album"
    | "Repackage"
    | "精選專輯"
    | "OST"
    | "合作單曲"
    | "特別專輯"
    | "海外版本";
  participantIds?: Person["id"][];
  creatorIds?: Person["id"][];
  collaboratorIds?: Person["id"][];
  sourceId?: Id<"album">;
};
export interface Award {
  year: number;
  name: "年度大賞" | "新人獎";
  albumId: Id<"album">;
}
