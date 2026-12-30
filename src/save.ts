import type { World } from "./engine/model";
import { migrate } from "./engine/migration";
import { validate } from "./engine/summary";
import { editBirthName, type BirthName } from "./engine/birthName";
import type { Person } from "./engine/model";
import { colors } from "./ui/colors";
import { fillCEO } from "./engine/ceo";
import { levels, scenarios } from "./data/balance";
export const limit = 20;
export const fullMessage = "已達存檔上限，請先匯出及刪除不需要的存檔。";
export const version = "0.2.1.4";
const fileVersion = 1;
export const kinds = {
  current: "最近自動存檔",
  week: "完整週結算",
  month: "完整月結算",
};
export type Kind = keyof typeof kinds;
function snapshot(w: World) {
  const c = w.companies[w.playerCompanyId];
  return {
    key: crypto.randomUUID(),
    date: w.gameDate,
    company: c.name,
    cash: c.cashKRW!,
    color: c.brandColor!,
    ceo: c.ceo,
    revision: w.saveRevision ?? 0,
    schema: w.schemaVersion,
    dataRevision: w.dataRevision,
    version,
    time: Date.now(),
  };
}
type Snapshot = ReturnType<typeof snapshot> & { storedRevision?: number };
export type Source = Kind | "manual";
export function reference(s: Save, k: Source) {
  return k === "manual" || k === "current" ? s[k] : s.backups[k];
}
// A logical revision can advance without rewriting an immutable world.
function repoint(ref: Snapshot, revision: number): Snapshot {
  return {
    ...ref,
    storedRevision: ref.storedRevision ?? ref.revision,
    revision,
    time: Date.now(),
  };
}
export interface Save {
  legacySeed?: number;
  id: string;
  name: string;
  created: number;
  played: number;
  saved: number;
  current: Snapshot;
  manual: Snapshot;
  legacy?: Snapshot;
  backups: Partial<Record<"week" | "month", Snapshot>>;
  settings: World["settings"];
}
const stale = "存檔已刪除或已由其他分頁更新，請重新載入。";
export function message(e: unknown) {
  if (e instanceof DOMException && e.name === "QuotaExceededError")
    return "儲存空間不足，存檔未成功。請匯出及清理不需要的存檔。";
  return e instanceof Error && /[一-龥]/.test(e.message)
    ? e.message
    : "存檔操作失敗，請確認儲存空間或檔案完整性。";
}
function nameOf(s: string) {
  if (typeof s !== "string" || !s.trim()) throw Error("請輸入存檔名稱。");
  return s.trim();
}
function checked(raw: World) {
  if (
    raw?.schemaVersion !== 1 ||
    (raw.dataRevision != null && raw.dataRevision !== 4)
  )
    throw Error("不支援的存檔版本。");
  if (raw.contentRevision !== undefined && raw.contentRevision !== 2)
    throw Error("不支援的內容版本。");
  const w = migrate(raw);
  const player = w.companies[w.playerCompanyId];
  if (
    typeof player.name !== "string" ||
    !player.name.trim() ||
    !/^#[0-9a-f]{6}$/i.test(player.brandColor ?? "") ||
    !Number.isSafeInteger(player.cashKRW) ||
    typeof w.balanceVersion !== "string" ||
    !Number.isInteger(w.settings.mode) ||
    typeof w.settings.difficulty !== "string" ||
    (player.ceo !== undefined && typeof player.ceo !== "string")
  )
    throw Error("存檔公司資料錯誤。");
  if (
    !Number.isSafeInteger(w.rngState) ||
    !Number.isSafeInteger(w.worldSeed) ||
    !Number.isSafeInteger(w.saveRevision ?? 0) ||
    (w.saveRevision ?? 0) < 0 ||
    !Object.hasOwn(levels, w.settings.difficulty) ||
    !Object.hasOwn(scenarios, w.settings.mode)
  )
    throw Error("存檔欄位不完整。");
  const seen = new Set<string>();
  for (const table of [
    w.companies,
    w.people,
    w.memberships,
    w.groups,
    w.songs,
    w.contracts,
    w.albums ?? {},
  ]) {
    for (const [id, row] of Object.entries(table)) {
      if (!id || row.id !== id || seen.has(id))
        throw Error("存檔識別碼不一致。");
      seen.add(id);
    }
  }
  return w;
}
function get<T = World>(store: IDBObjectStore, key: IDBValidKey) {
  return new Promise<T>((resolve, reject) => {
    const r = store.get(key);
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}
function add(
  store: IDBObjectStore,
  list: Save[],
  w: World,
  name: string,
  play: boolean,
) {
  if (list.length >= limit) throw Error(fullMessage);
  const current = snapshot(w);
  const entry: Save = {
    id: crypto.randomUUID(),
    name: nameOf(name),
    current,
    manual: current,
    created: current.time,
    saved: current.time,
    played: play ? current.time : 0,
    backups: {},
    settings: w.settings,
  };
  store.put(w, current.key);
  list.unshift(entry);
  return entry;
}
// Only await requests on this transaction. Publish results after durable completion.
function transaction<T>(
  work: (store: IDBObjectStore, list: Save[]) => Promise<T>,
  write = true,
) {
  return new Promise<T>((resolve, reject) => {
    const r = indexedDB.open("idol-empire", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("games");
    let blocked = false;
    r.onerror = r.onblocked = () => {
      blocked = true;
      reject(Error("無法讀取存檔，請確認瀏覽器允許網站儲存。"));
    };
    r.onsuccess = () => {
      const db = r.result;
      if (blocked) {
        db.close();
        return;
      }
      const tx = db.transaction("games", "readwrite");
      db.close();
      const store = tx.objectStore("games");
      let value: T, failure: unknown;
      tx.oncomplete = () => resolve(value);
      tx.onabort = () => reject(failure ?? tx.error ?? Error());
      tx.onerror = (e) => {
        failure ??= (e.target as IDBRequest).error;
      };
      async function run() {
        const index = await get<Save[] | undefined>(store, "saves");
        const list = index ?? [];
        let migrated = false;
        for (const s of list) {
          if (s.manual) {
            if (!s.current) {
              s.current = s.manual;
              migrated = true;
            }
            continue;
          }
          // Old "current" is the only reliable baseline. Never infer an older manual date.
          s.manual = s.current;
          const old = s.backups as Save["backups"] & { previous?: Snapshot };
          if (old.previous) s.legacy = old.previous;
          delete old.previous;
          migrated = true;
        }
        if (!index) {
          const raw = await get(store, "initial");
          if (raw !== undefined) {
            const w = checked(raw);
            const entry = add(
              store,
              list,
              w,
              w.companies[w.playerCompanyId].name,
              true,
            );
            entry.legacySeed = w.worldSeed;
            if (w !== raw) store.put(raw, ["migration", entry.id]);
            checked(await get(store, entry.current.key));
            store.delete("initial");
            store.delete(
              IDBKeyRange.bound(
                ["backup", "initial"],
                ["backup", "initial", []],
              ),
            );
          }
        }
        value = await work(store, list);
        if (write || migrated || (!index && list.length))
          store.put(list, "saves");
      }
      run().catch((e) => {
        failure = e;
        try {
          tx.abort();
        } catch {
          /* already aborted */
        }
      });
    };
  });
}
export const listSaves = () =>
  transaction(
    async (_, list) =>
      list.sort((a, b) => b.played - a.played || b.created - a.created),
    false,
  );
function find(list: Save[], id: string, revision?: number) {
  const entry = list.find((s) => s.id === id);
  if (!entry || (revision !== undefined && entry.current.revision !== revision))
    throw Error(stale);
  return entry;
}
async function read(store: IDBObjectStore, ref: Snapshot) {
  const w = checked(await get(store, ref.key));
  if (
    (w.saveRevision ?? 0) !== (ref.storedRevision ?? ref.revision) ||
    w.gameDate !== ref.date
  )
    throw Error(stale);
  return ref.storedRevision === undefined
    ? w
    : { ...w, saveRevision: ref.revision };
}
export async function load(
  id: string,
  selection?: { source: Source; revision: number; preserve?: boolean },
) {
  const result = await transaction(async (store, list) => {
    const entry = find(list, id, selection?.revision);
    const ref = reference(entry, selection?.source ?? "current");
    if (!ref) throw Error(stale);
    // A shared boundary may predate a manual confirmation or timeline switch.
    let world = await read(
      store,
      ref.key === entry.current.key ? entry.current : ref,
    );
    if (ref.key !== entry.current.key) {
      if (selection?.preserve) {
        const original = await read(store, entry.current);
        add(
          store,
          list,
          { ...original, saveRevision: 0 },
          entry.name + " · 切換前進度",
          false,
        );
      }
      const old = keys(entry);
      for (const k of ["week", "month"] as const) {
        const b = entry.backups[k];
        if (b && (b.date > ref.date || b.revision > ref.revision))
          delete entry.backups[k];
      }
      entry.current = repoint(ref, entry.current.revision + 1);
      world = { ...world, saveRevision: entry.current.revision };
      validate(world);
      discard(store, entry, old);
    }
    entry.played = Date.now();
    return { world, entry };
  });
  const { legacySeed } = result.entry;
  if (legacySeed !== undefined) {
    try {
      const key = "idol.notice." + id;
      if (localStorage.getItem(key) === null)
        localStorage.setItem(
          key,
          localStorage.getItem("idol.notice." + legacySeed) ?? "[]",
        );
    } catch {
      /* Private browsing can disable UI preferences. */
    }
  }
  return result;
}
export function create(
  raw: World,
  name?: string,
  play = true,
  sourceId?: string,
) {
  return transaction(async (store, list) => {
    if (sourceId) find(list, sourceId, raw.saveRevision ?? 0);
    const world = { ...checked(raw), saveRevision: 0 };
    const entry = add(
      store,
      list,
      world,
      name ?? world.companies[world.playerCompanyId].name,
      play,
    );
    return { entry, world };
  });
}
function keys(s: Save) {
  return new Set<string>(
    [
      s.manual,
      s.current,
      ...(s.legacy ? [s.legacy] : []),
      ...Object.values(s.backups),
    ].map((r) => r.key),
  );
}
function discard(store: IDBObjectStore, s: Save, old: Set<string>) {
  const keep = keys(s);
  if (keep.size > 4)
    throw Error("請先至讀取遊戲匯出並清除舊版備份，再繼續保存。");
  for (const k of old) if (!keep.has(k)) store.delete(k);
  store.delete(["migration", s.id]);
}
export function checkpoint(s: Save, manual: boolean) {
  return transaction(async (store, list) => {
    const entry = find(list, s.id, s.current.revision);
    const old = keys(entry);
    const world = await read(store, entry.current);
    entry.played = Date.now();
    if (!manual) return world;
    entry.current = repoint(entry.current, entry.current.revision + 1);
    entry.manual = entry.current;
    entry.saved = entry.manual.time;
    discard(store, entry, old);
    return { ...world, saveRevision: entry.current.revision };
  });
}
export function manage(
  s: Save,
  action: "delete" | "rename" | "clearLegacy" | "copy",
  name?: string,
) {
  return transaction(async (store, list) => {
    const entry = find(list, s.id, s.current.revision);
    if (entry.name !== s.name) throw Error(stale);
    if (action === "delete") {
      for (const k of keys(entry)) store.delete(k);
      store.delete(["migration", entry.id]);
      list.splice(list.indexOf(entry), 1);
    } else if (action === "rename") entry.name = nameOf(name!);
    else if (action === "clearLegacy") {
      const old = keys(entry);
      delete entry.legacy;
      discard(store, entry, old);
    } else {
      const w = await read(store, entry.manual);
      add(
        store,
        list,
        { ...w, saveRevision: 0 },
        name ?? entry.name + " 副本",
        false,
      );
    }
  }).then(() => {
    if (action === "delete")
      try {
        localStorage.removeItem("idol.notice." + s.id);
      } catch {
        /* Optional UI preferences. */
      }
  });
}
type Edit =
  { color: string } | { ceo: string } | { id: Person["id"]; name: BirthName };
export function commit(
  id: string,
  base: World,
  change: World | Edit,
  boundaries: Partial<Record<"week" | "month", World>> = {},
  manual = false,
) {
  return transaction(async (store, list) => {
    const entry = find(list, id, base.saveRevision ?? 0);
    const old = keys(entry);
    let next: World;
    if ("worldSeed" in change) next = change;
    else if ("color" in change) {
      if (!colors.includes(change.color)) throw Error();
      if (change.color === base.companies[base.playerCompanyId].brandColor)
        return base;
      const key = base.playerCompanyId;
      next = {
        ...base,
        companies: {
          ...base.companies,
          [key]: { ...base.companies[key], brandColor: change.color },
        },
      };
    } else
      next =
        "ceo" in change
          ? fillCEO(base, change.ceo)
          : editBirthName(base, change.id, change.name);
    if (next.worldSeed !== base.worldSeed) throw Error(stale);
    const w = { ...next, saveRevision: entry.current.revision + 1 };
    validate(w);
    const ref = snapshot(w);
    store.put(w, ref.key);
    for (const k of ["week", "month"] as const) {
      const boundary = boundaries[k];
      if (!boundary) continue;
      if (boundary === change) entry.backups[k] = ref;
      else {
        const b = { ...boundary, saveRevision: w.saveRevision };
        validate(b);
        const copy = snapshot(b);
        store.put(b, copy.key);
        entry.backups[k] = copy;
      }
    }
    entry.current = ref;
    if (manual) {
      entry.manual = ref;
      entry.saved = ref.time;
    }
    entry.played = ref.time;
    discard(store, entry, old);
    return w;
  });
}
const format = "idol-empire/save";
// Detect accidental damage to exported JSON. Always validate its contents too.
async function checksum(world: World) {
  const bytes = new TextEncoder().encode(JSON.stringify(world));
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}
export async function exportSave(
  s: Save,
  source: "manual" | "legacy" = "manual",
) {
  const { entry, world } = await transaction(async (store, list) => {
    const entry = find(list, s.id, s.current.revision);
    const ref = entry[source];
    if (!ref) throw Error(stale);
    return { entry, world: await read(store, ref) };
  }, false);
  const data = {
    format,
    version: fileVersion,
    gameVersion: version,
    schemaVersion: world.schemaVersion,
    name: entry.name,
    checksum: await checksum(world),
    exportedAt: new Date().toISOString(),
    world,
  };
  const link = document.createElement("a");
  link.download =
    entry.name.replace(/[\\/:*?"<>|\x00-\x1f]/g, "_").slice(0, 60) +
    (source === "legacy" ? "-舊版備份-" : "-手動存檔-") +
    world.gameDate +
    ".json";
  link.href = URL.createObjectURL(
    new Blob([JSON.stringify(data)], { type: "application/json" }),
  );
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
}
export async function importSave(file: File) {
  let raw;
  try {
    raw = JSON.parse(await file.text());
  } catch {
    throw Error("無法解析 JSON 存檔。");
  }
  if (
    raw?.format === undefined &&
    raw?.schemaVersion === 1 &&
    !raw.world &&
    raw.gameVersion === undefined
  )
    return create(raw, undefined, false);
  if (
    raw?.format !== format ||
    raw.version !== fileVersion ||
    raw.schemaVersion !== 1 ||
    ![
      "0.1.5",
      "0.1.5.1",
      "0.1.5.2",
      "0.2.1.1",
      "0.2.1.2",
      "0.2.1.2.1",
      "0.2.1.2.2",
      "0.2.1.2.3",
      "0.2.1.2.4",
      "0.2.1.2.5",
      "0.2.1.2.6",
      "0.2.1.2.7",
      "0.2.1.2.8",
      "0.2.1.2.9",
      "0.2.1.2.10",
      "0.2.1.2.11",
      "0.2.1.2.12",
      "0.2.1.2.13",
      "0.2.1.2.14",
      "0.2.1.3",
      "0.2.1.3.1",
      "0.2.1.2.15",
      "0.2.1.2.16",
      version,
    ].includes(raw.gameVersion) ||
    !Number.isFinite(Date.parse(raw.exportedAt))
  )
    throw Error("存檔格式錯誤或版本不支援。");
  if (!raw.world || raw.checksum !== (await checksum(raw.world)))
    throw Error("存檔內容損毀，請重新匯出。");
  return create(raw.world, nameOf(raw.name), false);
}
