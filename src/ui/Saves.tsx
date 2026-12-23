import { useEffect, useState } from "react";
import { levels, scenarios } from "../data/balance";
import type { World } from "../engine/model";
import {
  commit,
  create,
  exportSave,
  fullMessage,
  kinds,
  limit,
  listSaves,
  load,
  manage,
  message,
  type Save,
  type Kind,
} from "../save";
const stamp = (n: number) => new Date(n).toLocaleString("zh-TW");
const warning =
  "存檔依賴此瀏覽器的可用空間。清除網站資料可能遺失進度，請定期匯出重要存檔。";
type Enter = (w: World, id: string) => void;
export function InGame({
  id,
  world,
  enter,
}: {
  id: string;
  world: World;
  enter: Enter;
}) {
  const [entry, set] = useState<Save>(),
    [count, total] = useState(0),
    [info, say] = useState("讀取中…"),
    [busy, lock] = useState(false);
  useEffect(() => {
    listSaves()
      .then((rows) => {
        const s = rows.find((x) => x.id === id);
        if (!s || s.current.revision !== (world.saveRevision ?? 0))
          throw Error("進度已變更，請重新載入。");
        set(s);
        total(rows.length);
        say("");
      })
      .catch((e) => say(message(e)));
  }, [world, id]);
  async function save(as = false, exit = false) {
    if (!entry || busy) return;
    lock(true);
    try {
      if (as) {
        const name = prompt("另存新檔名稱", entry.name + " 副本");
        if (name === null) return;
        const copy = await create(world, name, true, id);
        enter(copy.world, copy.entry.id);
      } else {
        await manage(entry, "manual");
        say("存檔成功");
        if (exit) location.hash = "#/";
      }
    } catch (e) {
      say(message(e));
    } finally {
      lock(false);
    }
  }
  return (
    <section className="shelf">
      <h3>
        {entry?.name} · {count} / {limit}
      </h3>
      <p>{warning}</p>
      <fieldset disabled={!entry || busy}>
        <button onClick={() => save()}>手動存檔</button>
        <button disabled={count >= limit} onClick={() => save(true)}>
          另存新檔
        </button>
        <button onClick={() => save(false, true)}>儲存並返回主選單</button>
      </fieldset>
      <p role="status">{busy ? "儲存中…" : info}</p>
      {count >= limit && <p>{fullMessage}</p>}
    </section>
  );
}
export function Library({
  rows,
  refresh,
  enter,
  back,
  pick,
}: {
  rows: Save[];
  refresh: () => Promise<void>;
  enter: Enter;
  back: () => void;
  pick: () => void;
}) {
  const [info, say] = useState(""),
    [busy, lock] = useState(false);
  async function act(fn: () => Promise<unknown>) {
    lock(true);
    say("");
    try {
      await fn();
      await refresh();
      say("操作完成");
    } catch (e) {
      say(message(e));
    } finally {
      lock(false);
    }
  }
  const full = rows.length >= limit;
  return (
    <section className="shelf">
      <div className="heading">
        <button onClick={back}>← 返回</button>
        <strong>
          {rows.length} / {limit}
        </strong>
        <button disabled={full || busy} onClick={pick}>
          匯入存檔
        </button>
      </div>
      <h2>載入遊戲</h2>
      <p>{warning}</p>
      {full && <p>{fullMessage}</p>}
      <p role="status">{busy ? "處理中…" : info}</p>
      {!rows.length && <p>尚無存檔，可匯入 JSON 或返回主選單開始新遊戲。</p>}
      {rows.map((s, i) => {
        const c = s.current;
        return (
          <article key={s.id} style={{ borderInlineStartColor: c.color }}>
            <small>
              {!i && !!s.played ? "最近遊玩 · " : ""}
              {scenarios[s.settings.mode].name} ·{" "}
              {levels[s.settings.difficulty].name}
            </small>
            <h3>{s.name}</h3>
            <p>
              {c.company} {c.ceo && " · CEO " + c.ceo}
            </p>
            <strong>
              {c.date} · ₩{c.cash.toLocaleString("zh-TW")}
            </strong>
            <p>最後存檔　{stamp(s.saved)}</p>
            <fieldset disabled={busy}>
              <button
                className="playSave"
                onClick={() =>
                  act(async () => enter((await load(s.id)).world, s.id))
                }
              >
                載入遊戲
              </button>
              <details>
                <summary>更多操作與備份</summary>
                <button
                  onClick={() => {
                    const n = prompt("重新命名存檔", s.name);
                    if (n !== null) act(() => manage(s, "rename", n));
                  }}
                >
                  重新命名
                </button>
                <button
                  disabled={full}
                  onClick={() => act(() => manage(s, "copy"))}
                >
                  複製存檔
                </button>
                <button onClick={() => act(() => exportSave(s.id))}>
                  匯出存檔
                </button>
                {(Object.keys(kinds) as Kind[]).map((k) => {
                  const b = s.backups[k];
                  return (
                    <div key={k}>
                      <h4>{kinds[k]}</h4>
                      {!b ? (
                        "尚無備份"
                      ) : (
                        <>
                          <p>
                            {b.company} · {b.date} · ₩
                            {b.cash.toLocaleString("zh-TW")}
                          </p>
                          <small>
                            {stamp(b.time)} · V{b.version} · 修訂 {b.revision}
                          </small>
                          <button
                            disabled={b.key === c.key}
                            onClick={() => {
                              if (
                                confirm(
                                  "「" +
                                    s.name +
                                    "」將回到 " +
                                    b.date +
                                    " 的進度，並替換上一次備份。確定恢復？",
                                )
                              )
                                act(async () => {
                                  const { world } = await load(s.id, false);
                                  if ((world.saveRevision ?? 0) !== c.revision)
                                    throw Error("存檔已更新，請重新載入。");
                                  await commit(s.id, world, k);
                                });
                            }}
                          >
                            {b.key === c.key ? "目前進度" : "恢復" + kinds[k]}
                          </button>
                        </>
                      )}
                    </div>
                  );
                })}
                <button
                  onClick={() => {
                    if (
                      confirm(
                        "確定永久刪除「" +
                          s.name +
                          "」（" +
                          c.company +
                          "）及所有專屬備份？",
                      )
                    )
                      act(() => manage(s, "delete"));
                  }}
                >
                  刪除存檔
                </button>
              </details>
            </fieldset>
          </article>
        );
      })}
    </section>
  );
}
