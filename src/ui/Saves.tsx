import { Modal } from "../platform/Common";
import { switchSave, type LoadChoice } from "./switchSave";
import { useEffect, useRef, useState } from "react";
import { levels, scenarios } from "../data/balance";
import type { World } from "../engine/model";
import {
  commit,
  create,
  exportSave,
  fullMessage,
  kinds,
  limit,
  importSave,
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
type Session = {
  id: string;
  world: World;
  confirmed: World;
  publish: (w: World) => void;
  busy: boolean;
  lock: (value: boolean) => boolean;
  fork: Enter;
  notice: string;
};
export function Library({
  rows,
  refresh,
  enter,
  back,
  pick,
  session,
}: {
  rows: Save[];
  refresh: () => Promise<void>;
  enter: Enter;
  back?: () => void;
  pick?: () => void;
  session?: Session;
}) {
  const [reading, tab] = useState(!session),
    [copy, select] = useState(false),
    [name, rename] = useState(""),
    [info, say] = useState(session?.notice ?? ""),
    [working, setWorking] = useState(false),
    [target, ask] = useState<string>();
  const input = useRef<HTMLInputElement>(null);
  const [ready, setReady] = useState(!session);
  const busy = working || !!session?.busy || !ready;
  const full = rows.length >= limit;
  const entry = rows.find((s) => s.id === session?.id);
  const dirty = session && session.world !== session.confirmed;
  const stale = entry?.current.revision !== (session?.world.saveRevision ?? 0);
  useEffect(() => {
    if (session) {
      setReady(false);
      refresh()
        .catch((e) => say(message(e)))
        .finally(() => setReady(true));
    }
  }, [session?.world]);
  async function act(fn: () => Promise<unknown>, success = "操作完成") {
    if (busy || (session && !session.lock(true))) return;
    setWorking(true);
    say("");
    try {
      await fn();
      await refresh();
      say(success);
    } catch (e) {
      say(message(e));
      await refresh().catch(() => {});
    } finally {
      setWorking(false);
      session?.lock(false);
    }
  }
  async function persist() {
    if (!entry || !session || stale)
      throw Error("存檔已變更，請讀取最新進度。");
    if (dirty)
      session.publish(
        await commit(session.id, session.confirmed, session.world),
      );
    else await manage(entry, "manual");
  }
  function open(id: string, choice: LoadChoice) {
    ask(undefined);
    if (choice === "cancel") return;
    void act(() =>
      switchSave(choice, persist, async () => {
        const { world } = await load(id);
        enter(world, id);
      }),
    );
  }
  return (
    <section className="shelf">
      <div className="heading">
        {back && <button onClick={back}>← 返回</button>}
        <strong>
          {rows.length} / {limit}
        </strong>
        {reading && (
          <button
            disabled={full || busy}
            onClick={pick ?? (() => input.current?.click())}
          >
            匯入存檔
          </button>
        )}
      </div>
      {session ? (
        <>
          <input
            hidden
            type="file"
            accept=".json,application/json"
            ref={input}
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) void act(() => importSave(file), "已匯入獨立存檔");
            }}
          />
          <div className="saveTabs" role="group" aria-label="存讀檔方式">
            {["儲存遊戲", "讀取遊戲"].map((label, i) => (
              <button
                key={label}
                disabled={busy}
                aria-pressed={reading === !!i}
                onClick={() => {
                  tab(!!i);
                  say("");
                }}
              >
                {label}
              </button>
            ))}
          </div>
        </>
      ) : (
        <h2>載入遊戲</h2>
      )}
      {full && <p>{fullMessage}</p>}
      <p role="status">{busy ? "處理中…" : info}</p>
      {session && !reading && (
        <>
          {ready && stale && <p>存檔已變更或無法使用，請讀取最新進度。</p>}
          <fieldset className="destinations" disabled={busy || stale}>
            <legend>儲存位置</legend>
            <label>
              <input
                type="radio"
                name="destination"
                checked={!copy}
                onChange={() => select(false)}
              />
              <span>
                儲存至目前存檔 · {entry?.name}
                <small>更新目前遊戲進度</small>
              </span>
            </label>
            <label>
              <input
                type="radio"
                name="destination"
                disabled={full}
                checked={copy}
                onChange={() => select(true)}
              />
              <span>
                建立新存檔<small>保留原存檔，建立獨立遊戲進度</small>
              </span>
            </label>
            {copy && (
              <input
                className="saveName"
                aria-label="新存檔名稱"
                placeholder="新存檔名稱"
                value={name}
                onChange={(e) => rename(e.target.value)}
              />
            )}
            <button
              className="playSave"
              disabled={copy && (full || !name.trim())}
              onClick={() =>
                act(async () => {
                  if (!copy) return persist();
                  const result = await create(
                    session.world,
                    name,
                    true,
                    session.id,
                  );
                  session.fork(result.world, result.entry.id);
                }, "存檔成功")
              }
            >
              確認儲存
            </button>
          </fieldset>
        </>
      )}
      {target && (
        <Modal title="目前進度尚未儲存" close={() => ask(undefined)}>
          <p>讀取存檔會取代尚未儲存的變更。</p>
          <button onClick={() => open(target, "save")}>儲存後讀取</button>
          <button onClick={() => open(target, "discard")}>
            不儲存直接讀取
          </button>
          <button onClick={() => ask(undefined)}>取消</button>
        </Modal>
      )}
      {reading && (
        <>
          {!rows.length && (
            <p>尚無存檔，可匯入 JSON 或返回主選單開始新遊戲。</p>
          )}
          {rows.map((s, i) => {
            const c = s.current,
              active = s.id === session?.id;
            return (
              <article key={s.id} style={{ borderInlineStartColor: c.color }}>
                <small>
                  {active
                    ? "目前遊玩中 · "
                    : !i && !!s.played
                      ? "最近遊玩 · "
                      : ""}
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
                    onClick={() => (dirty ? ask(s.id) : open(s.id, "discard"))}
                  >
                    {session ? "讀取存檔" : "載入遊戲"}
                  </button>
                  <details>
                    <summary>歷史備份</summary>{" "}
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
                                {stamp(b.time)} · V{b.version} · 修訂{" "}
                                {b.revision}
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
                                      if (
                                        (world.saveRevision ?? 0) !== c.revision
                                      )
                                        throw Error("存檔已更新，請重新載入。");
                                      const restored = await commit(
                                        s.id,
                                        world,
                                        k,
                                      );
                                      if (active) enter(restored, s.id);
                                    });
                                }}
                              >
                                {b.key === c.key
                                  ? "目前進度"
                                  : "恢復" + kinds[k]}
                              </button>
                            </>
                          )}
                        </div>
                      );
                    })}
                  </details>{" "}
                  <details>
                    <summary>更多操作</summary>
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
                    {active && (
                      <p>請先切換存檔或返回主選單，才能刪除目前存檔。</p>
                    )}
                    <button
                      disabled={active}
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
        </>
      )}
      <p>{warning}</p>
      {session && (
        <div className="exitSave">
          <button
            disabled={busy || stale}
            onClick={() =>
              act(async () => {
                await persist();
                location.hash = "#/";
              })
            }
          >
            儲存並返回主選單
          </button>
        </div>
      )}
    </section>
  );
}
