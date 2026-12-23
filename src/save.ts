import type { World } from "./engine/model";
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
): Promise<World | undefined> {
  return new Promise((resolve, reject) => {
    if (world) validate(world);
    const request = indexedDB.open("idol-empire", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("games");
    request.onerror = request.onblocked = () => reject(Error());
    request.onsuccess = () => {
      const db = request.result;
      const tx = db.transaction(
        "games",
        world || edit ? "readwrite" : "readonly",
      );
      db.close();
      const store = tx.objectStore("games");
      const read = store.get("initial");
      tx.onabort = () => reject(Error());
      read.onsuccess = () => {
        if (!world && !edit) return;
        if (read.result?.worldSeed !== expected) {
          tx.abort();
          return;
        }
        if (edit) {
          try {
            if ("color" in edit) {
              if (!colors.includes(edit.color)) throw Error();
              const next: World = read.result;
              next.companies[next.playerCompanyId].brandColor = edit.color;
              world = next;
            } else
              world =
                "ceo" in edit
                  ? fillCEO(read.result, edit.ceo)
                  : editBirthName(read.result, edit.id, edit.name);
            validate(world);
          } catch {
            tx.abort();
            return;
          }
        }
        if (read.result) store.put(world, "initial");
        else store.add(world, "initial");
      };
      tx.oncomplete = () => {
        const result = world ?? read.result;
        try {
          if (result) validate(result);
          resolve(result);
        } catch {
          reject(Error());
        }
      };
    };
  });
}
