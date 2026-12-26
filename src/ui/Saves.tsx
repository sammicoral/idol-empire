import { Disclosure } from "../platform/Disclosure";
import { gameDateText } from "../platform/format";
import { Modal } from "../platform/Common";
import { saveCash, switchSave, type LoadChoice } from "./switchSave";
import { useEffect, useRef, useState } from "react";
import { levels, scenarios } from "../data/balance";
import type { World } from "../engine/model";
import {
  listSaves,
  checkpoint,
  reference,
  type Source,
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
type Target = { slot: Save; source: Source };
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
    [target, ask] = useState<Target>();
  const [operation, setOperation] = useState<{
    slot: Save;
    type: "clearLegacy" | "delete" | "rename";
    title: string;
    text: string;
  }>();
  const [rollback, confirmLoad] = useState<Target>();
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
  async function persist(manual = true) {
    if (!entry || !session || stale)
      throw Error("存檔已變更，請讀取最新進度。");
    const w = dirty
      ? await commit(session.id, session.confirmed, session.world, {}, manual)
      : await checkpoint(entry, manual);
    if (manual || dirty) session.publish(w);
  }
  async function selectWorld({ slot, source }: Target, preserve = false) {
    const { world } = await load(slot.id, {
      source,
      revision: slot.current.revision,
      preserve,
    });
    enter(world, slot.id);
  }
  function open(t: Target, choice: LoadChoice) {
    ask(undefined);
    if (choice === "cancel") return;
    void act(
      () =>
        switchSave(
          choice,
          () => persist(false),
          async () => {
            if (choice === "save" && t.slot.id === session?.id) {
              const updated = (await listSaves()).find(
                (s) => s.id === t.slot.id,
              );
              if (
                !updated ||
                updated.current.revision !== t.slot.current.revision + 1
              )
                throw Error("請重新載入存檔。");
              t = { ...t, slot: updated };
            }
            if (reference(t.slot, t.source)?.key !== t.slot.current.key)
              confirmLoad(t);
            else await selectWorld(t);
          },
        ),
      "",
    );
  }
  function choose(slot: Save, source: Source) {
    const t = { slot, source };
    if (dirty) ask(t);
    else open(t, "discard");
  }
  function proceed(t: Target, preserve: boolean) {
    confirmLoad(undefined);
    void act(() => selectWorld(t, preserve));
  }
  return (
    <section className="shelf">
      {operation && (
        <Modal title={operation.title} close={() => setOperation(undefined)}>
          <form
            className="saveQuestion"
            onSubmit={(event) => {
              event.preventDefault();
              const { slot, type } = operation;
              const value = String(
                new FormData(event.currentTarget).get("name") ?? "",
              );
              setOperation(undefined);
              void act(() =>
                type === "rename"
                  ? manage(slot, type, value)
                  : manage(slot, type),
              );
            }}
          >
            {operation.type === "rename" ? (
              <input
                aria-label="存檔名稱"
                name="name"
                defaultValue={operation.text}
              />
            ) : (
              <p>{operation.text}</p>
            )}
            <div className="stopActions">
              <button type="button" onClick={() => setOperation(undefined)}>
                取消
              </button>
              <button type="submit" disabled={busy}>
                確認
                {operation.type === "rename"
                  ? "重新命名"
                  : operation.type === "delete"
                    ? "刪除"
                    : "清除"}
              </button>
            </div>
          </form>
        </Modal>
      )}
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
                <small>更新手動存檔，保留目前遊戲進度。</small>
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
                建立新存檔<small>保留原存檔，建立獨立遊戲進度。</small>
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
                }, "手動存檔成功")
              }
            >
              確認儲存
            </button>
          </fieldset>
        </>
      )}
      {rollback && (
        <Modal title="切換遊玩進度" close={() => confirmLoad(undefined)}>
          <p>
            讀取「{rollback.slot.name}」的
            {rollback.source === "manual" ? "手動存檔" : kinds[rollback.source]}
            （{gameDateText(reference(rollback.slot, rollback.source)?.date)}
            ）將取代最近自動存檔（{gameDateText(rollback.slot.current.date)}
            ），並移除之後的週、月結算。手動存檔不變。
          </p>
          <button
            disabled={full || busy}
            onClick={() => proceed(rollback, true)}
          >
            先另存新檔再讀取
          </button>
          {full && <p>{fullMessage}</p>}
          <button disabled={busy} onClick={() => proceed(rollback, false)}>
            直接讀取
          </button>
          <button onClick={() => confirmLoad(undefined)}>取消</button>
        </Modal>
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
            const c = s.manual,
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
                  手動存檔 · {gameDateText(c.date)} · {saveCash(c.cash)}
                </strong>
                <p>最後手動存檔　{stamp(s.saved)}</p>
                <fieldset disabled={busy}>
                  <button
                    className="playSave"
                    onClick={() => choose(s, "manual")}
                  >
                    讀取存檔
                  </button>
                  <Disclosure>
                    <summary>自動存檔</summary>
                    {(Object.keys(kinds) as Kind[]).map((k) => {
                      const b = reference(s, k);
                      return (
                        <div key={k}>
                          <h4>{kinds[k]}</h4>
                          {!b ? (
                            "尚無紀錄"
                          ) : (
                            <>
                              <p>
                                {gameDateText(b.date)} · {saveCash(b.cash)}
                              </p>
                              <small style={{ display: "block" }}>
                                {stamp(b.time)}{" "}
                                {active &&
                                  !dirty &&
                                  !stale &&
                                  b.key === s.current.key &&
                                  " · 目前進度"}
                              </small>
                              <button
                                aria-label={"讀取" + kinds[k]}
                                onClick={() => choose(s, k)}
                              >
                                讀取
                              </button>
                            </>
                          )}
                        </div>
                      );
                    })}
                  </Disclosure>
                  {s.legacy && (
                    <Disclosure>
                      <summary>舊版備份待處理</summary>
                      <p>
                        {gameDateText(s.legacy.date)} ·{" "}
                        {saveCash(s.legacy.cash)}
                        。請先匯出並確認檔案可用，再清除過渡副本。
                      </p>
                      <button
                        onClick={() => act(() => exportSave(s, "legacy"))}
                      >
                        匯出舊版備份
                      </button>
                      <button
                        onClick={() =>
                          setOperation({
                            slot: s,
                            type: "clearLegacy",
                            title: "清除舊版備份",
                            text: "確定已另行保存？清除後無法復原舊版備份。",
                          })
                        }
                      >
                        清除舊版備份
                      </button>
                    </Disclosure>
                  )}
                  <Disclosure>
                    <summary>更多操作</summary>
                    <p>複製與匯出使用手動存檔。</p>
                    <button
                      onClick={() =>
                        setOperation({
                          slot: s,
                          type: "rename",
                          title: "重新命名存檔",
                          text: s.name,
                        })
                      }
                    >
                      重新命名
                    </button>
                    <button
                      disabled={full}
                      onClick={() => act(() => manage(s, "copy"))}
                    >
                      複製存檔
                    </button>
                    <button onClick={() => act(() => exportSave(s))}>
                      匯出存檔
                    </button>
                    {active && (
                      <p>請先切換存檔或返回主選單，才能刪除目前存檔。</p>
                    )}
                    <button
                      disabled={active}
                      onClick={() =>
                        setOperation({
                          slot: s,
                          type: "delete",
                          title: "刪除存檔",
                          text:
                            "確定永久刪除「" +
                            s.name +
                            "」（" +
                            c.company +
                            "）及所有專屬備份？",
                        })
                      }
                    >
                      刪除存檔
                    </button>
                  </Disclosure>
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
                await persist(false);
                location.hash = "#/";
              })
            }
          >
            返回主選單
          </button>
        </div>
      )}
    </section>
  );
}
