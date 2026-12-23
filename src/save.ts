import type { World } from "./engine/model";
import { migrate } from "./engine/migration";
import { validate } from "./engine/summary";
import { editBirthName, type BirthName } from "./engine/birthName";
import type { Person } from "./engine/model";
import { colors } from "./ui/colors";
import { fillCEO } from "./engine/ceo";
export function slot(
  world?: World,
  expected?: number,
  edit?:
    { color: string } | { ceo: string } | { id: Person["id"]; name: BirthName },
  revision?: number,
): Promise<World | undefined> {
  return new Promise((resolve, reject) => {
    if (world) world = migrate(world);
    const request = indexedDB.open("idol-empire", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("games");
    let blocked = false;
    request.onerror = request.onblocked = () => {
      blocked = true;
      reject(Error());
    };
    request.onsuccess = () => {
      const db = request.result;
      if (blocked) {
        db.close();
        return;
      }
      const tx = db.transaction("games", "readwrite");
      db.close();
      const store = tx.objectStore("games");
      const read = store.get("initial");
      tx.onabort = () => reject(Error());
      read.onsuccess = () => {
        const source: World | undefined = read.result;
        if (!source && !world) return;
        let current = source;
        const loading = !world && !edit;
        if (source && (source.dataRevision !== 4 || !source.npc)) {
          try {
            store.add(source, [
              "backup",
              "initial",
              source.worldSeed,
              crypto.randomUUID(),
            ]);
            current = migrate(source);
            if (!world && !edit) world = current;
          } catch {
            tx.abort();
            return;
          }
        }
        if (!world && !edit) return;
        if (!loading && source?.worldSeed !== expected) {
          tx.abort();
          return;
        }
        if (
          revision !== undefined &&
          (!source || (source.saveRevision ?? 0) !== revision)
        ) {
          tx.abort();
          return;
        }
        if (edit) {
          try {
            if ("color" in edit) {
              if (!colors.includes(edit.color)) throw Error();
              const next: World = current!;
              next.companies[next.playerCompanyId].brandColor = edit.color;
              world = next;
            } else
              world =
                "ceo" in edit
                  ? fillCEO(current!, edit.ceo)
                  : editBirthName(current!, edit.id, edit.name);
            validate(world);
          } catch {
            tx.abort();
            return;
          }
        }
        if (world && (edit || revision !== undefined))
          world.saveRevision = (source?.saveRevision ?? 0) + 1;
        try {
          if (read.result) store.put(world, "initial");
          else store.add(world, "initial");
        } catch {
          tx.abort();
        }
      };
      tx.oncomplete = () => {
        const result = world ?? read.result;
        try {
          if (result && !world) validate(result);
          resolve(result);
        } catch {
          reject(Error());
        }
      };
    };
  });
}
