import type { levels } from "../data/balance";
export type Setup = {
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
  name: string;
  brandColor: string | null;
  cashKRW: number | null;
  debtKRW: number | null;
  foundedOn: string;
  status: "active" | "distressed";
};
export type Role = "idol" | "soloist" | "trainee" | "staff";
export type Person = Entity<"person"> & {
  legalName: string;
  birthDate: string;
  roles: Role[];
  trainingStartOn: string | null;
  debutOn: string | null;
  portraitAssetId: null;
};
type Contract = Entity<"contract"> & {
  personId: Person["id"];
  companyId: Company["id"];
  groupId: Group["id"] | null;
  kind: "artist" | "solo" | "staff" | "trainee";
  status: "active";
  startOn: string;
};
export type Group = Entity<"group"> & {
  name: string;
  debutOn: string;
  companyId: Company["id"];
  membershipIds: Id<"membership">[];
};
type Membership = Entity<"membership"> & {
  personId: Person["id"];
  groupId: Group["id"];
  joinedOn: string;
  leaderFlag: boolean;
  leftOn: null;
};
type Song = Entity<"song"> & {
  title: string;
  performerId: Group["id"] | Person["id"];
  releasedOn: string;
};
type Table<T extends { id: string }> = Record<T["id"], T>;
export interface World {
  schemaVersion: 1;
  balanceVersion: string;
  worldSeed: number;
  rngState: number;
  gameDate: string;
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
