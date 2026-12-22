import type { World } from "./engine/model";
import { validate } from "./engine/summary";
export function slot(
  world?: World,
  expected?: number,
): Promise<World | undefined> {
  return new Promise((resolve, reject) => {
    if (world) validate(world);
    const request = indexedDB.open("idol-empire", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("games");
    request.onerror = request.onblocked = () => reject(Error());
    request.onsuccess = () => {
      const db = request.result;
      const tx = db.transaction("games", world ? "readwrite" : "readonly");
      db.close();
      const store = tx.objectStore("games");
      const read = store.get("initial");
      tx.onabort = () => reject(Error());
      read.onsuccess = () => {
        if (!world) return;
        if (read.result?.worldSeed !== expected) {
          tx.abort();
          return;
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
