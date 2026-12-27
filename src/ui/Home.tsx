import { Modal } from "../platform/Common";
import { command } from "../engine/audition";
import { launch } from "../engine/recruitment";
import { answer } from "../engine/office";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  AudioLines,
  Sun,
  Moon,
  Play,
  History,
  FolderOpen,
  Upload,
  SlidersHorizontal,
  Info,
  ChevronRight,
  X,
} from "lucide-react";
import { useTheme } from "./useTheme";
import { RecordArt } from "./RecordArt";

import { Wizard } from "./Game";
import { rose, palette } from "./colors";
import { ColorContext } from "./Swatches";
import { CEOContext } from "../platform/CEO";
import { NameWriter } from "../platform/NameEditor";
import { Library } from "./Saves";
import {
  listSaves,
  load,
  commit,
  importSave,
  limit,
  fullMessage,
  message,
  version,
  type Save,
} from "../save";
import type { World } from "../engine/model";
import { TimeBar } from "../platform/TimeBar";
import { Layout } from "../platform/Layout";
import { current, href } from "../platform/routes";
import { project } from "../platform/view";
export function Home() {
  const [warning, showWarning] = useState<{ text: string; leave?: boolean }>();
  const { theme, choose, temporary } = useTheme();
  const dark = theme === "dark";
  const [saved, setWorld] = useState<World>();
  // Simulation drafts stay outside the displayed world until the transaction commits.
  const confirmed = useRef<World | undefined>(undefined);
  const gate = useRef(false);
  const [busy, setBusy] = useState(false);
  const fresh=useRef(false);
  const generation = useRef("");
  const [notice, notify] = useState("");
  function lock(value: boolean) {
    if (value && gate.current) return false;
    gate.current = value;
    setBusy(value);
    return true;
  }
  function save(w: World) {
    confirmed.current = w;
    setWorld(w);
  }
  function switchWorld(w: World, key: string, copy = false) {
    const destination = copy ? "存檔管理" : "公司總覽";
    history.replaceState(null, "", href(destination));
    notify(copy ? "已建立並切換至新存檔" : "");
    activate(w, key);
    navigate(destination);
    window.scrollTo(0, 0);
  }
  const [id, identify] = useState("");
  const [rows, setRows] = useState<Save[]>([]);
  const input = useRef<HTMLInputElement>(null);
  const [error, warn] = useState("");
  const refresh = async () => setRows(await listSaves());
  const [screen, show] = useState<"home" | "new" | "library">("home");
  const [route, navigate] = useState(current);
  const view = useMemo(() => (saved ? project(saved, id) : null), [saved, id]);
  useEffect(() => {
    let last = location.hash;
    function follow() {
      const active = confirmed.current?.recruitment?.events.find(
        (e) => e.process?.active,
      );
      if (active) {
        const page = "人才招募/" + active.id;
        history.replaceState(history.state, "", href(page));
        navigate(page);
        return;
      }

      if (
        last.startsWith("#/") &&
        last !== "#/" &&
        location.hash &&
        history.state == null
      )
        history.replaceState({ inside: true, from: last }, "");
      last = location.hash;
      if (current() !== "存檔管理") notify("");
      if (
        current() &&
        history.state?.world &&
        history.state.world !== generation.current
      ) {
        history.replaceState(null, "", href("公司總覽"));
      }
      navigate(current());
      if (!current()) refresh().catch((e) => warn(message(e)));
      show("home");
      setPreview(undefined);
      if (!location.hash.startsWith("#/")) window.scrollTo(0, 0);
    }
    window.addEventListener("hashchange", follow);
    return () => window.removeEventListener("hashchange", follow);
  }, []);
  const [preview, setPreview] = useState<string>();
  const [status, setStatus] = useState("讀取存檔中…");
  function activate(w: World, key: string, sessionKey?: string) {
    fresh.current=false;
    generation.current = sessionKey ?? crypto.randomUUID();
    identify(key);
    save(w);
    setPreview(undefined);
    try {
      sessionStorage.setItem("idol.active", key);
    } catch {}
  }
  function enter(w: World, key: string) {
    activate(w, key);
    show("home");
    warn("");
    location.hash = href("公司總覽");
    navigate("公司總覽");
    window.scrollTo(0, 0);
  }
  async function resume(start = false) {
    setStatus("讀取存檔中…");
    try {
      const entries = await listSaves();
      setRows(entries);
      if (start && !current()) return;
      let active = "";
      try {
        active = sessionStorage.getItem("idol.active") ?? "";
      } catch {}
      const choices =
        start && active ? entries.filter((s) => s.id === active) : entries;
      for (const row of choices) {
        try {
          const { world } = await load(row.id);
          if (start)
            activate(
              world,
              row.id,
              active === row.id ? history.state?.world : undefined,
            );
          else enter(world, row.id);
          return;
        } catch (e) {
          if (start && active) throw e;
        }
      }
      if (entries.length || (active && start))
        throw Error("沒有可讀取的有效進度。");
    } catch (e) {
      warn("無法讀取存檔。" + message(e));
      if (start && current()) location.hash = "#/";
    } finally {
      setStatus("");
    }
  }
  useEffect(() => {
    void resume(true);
  }, []);
  async function upload(file: File) {
    setStatus("匯入中…");
    warn("");
    try {
      await importSave(file);
      await refresh();
      show("library");
    } catch (e) {
      warn(message(e));
    } finally {
      setStatus("");
    }
  }
  const color =
    preview ??
    (saved && saved.companies[saved.playerCompanyId].brandColor) ??
    rose;
  function home() {
    show("home");
    setPreview(undefined);
    window.scrollTo(0, 0);
  }
  const dialog = useRef<HTMLDialogElement>(null);
  const [panel, setPanel] = useState("遊戲設定");
  function open(title: string) {
    setPanel(title);
    dialog.current?.showModal();
  }
  const activeId = id;
  async function change(update: Parameters<typeof commit>[2]) {
    if (!lock(true)) throw Error("存檔處理中");
    try {
      save(await commit(activeId, saved!, update));
    } catch (e) {
      showWarning({ text: message(e) });
      throw e;
    } finally {
      lock(false);
    }
  }

  const trial = view?.recruitment.events.find((e) => e.active);
  useEffect(() => {
    if (trial && current() !== "人才招募/" + trial.id) {
      history.replaceState(history.state, "", href("人才招募/" + trial.id));
      navigate("人才招募/" + trial.id);
    }
  }, [trial, route]);
  if (route && status)
    return (
      <div className="page" data-theme={theme} style={palette(color, dark)}>
        <p role="status">{status}</p>
      </div>
    );
  if ((route || trial) && view)
    return (
      <div
        className="page managed"
        onClickCapture={async (event) => {
          if (
            !(event.target instanceof Element) ||
            !event.target.closest('a[href="#/"]')
          )
            return;
          event.preventDefault();
          if (gate.current) return;
          try {
            const entry = (await listSaves()).find((s) => s.id === id);
            if (
              !entry ||
              entry.current.revision !== (saved!.saveRevision ?? 0)
            ) {
              showWarning({
                leave: true,
                text: "此進度已由其他分頁變更或刪除，無法儲存。確定離開目前畫面並返回主選單？",
              });
              return;
            }
            location.hash = "#/";
          } catch (e) {
            showWarning({ text: message(e) });
          }
        }}
        data-theme={theme}
        style={palette(color, dark)}
      >
        {warning && (
          <Modal
            title={warning.leave ? "確認離開" : "存檔提示"}
            close={() => showWarning(undefined)}
          >
            <p role="alert">{warning.text}</p>
            <div className="stopActions">
              {warning.leave && (
                <button onClick={() => showWarning(undefined)}>取消</button>
              )}
              <button
                onClick={() => {
                  showWarning(undefined);
                  if (warning.leave) location.hash = "#/";
                }}
              >
                {warning.leave ? "確認離開" : "知道了"}
              </button>
            </div>
          </Modal>
        )}
        <NameWriter.Provider value={(id, name) => change({ id, name })}>
          <CEOContext.Provider value={(ceo) => change({ ceo })}>
            <ColorContext.Provider value={(color) => change({ color })}>
              <Layout
                key={generation.current}
                fresh={fresh.current}
                sessionKey={generation.current}
                management={
                  <Library
                    rows={rows}
                    refresh={refresh}
                    enter={switchWorld}
                    session={{
                      world: saved!,
                      confirmed: confirmed.current!,
                      publish: save,
                      id,
                      busy,
                      lock,
                      notice,
                      fork: (w, key) => switchWorld(w, key, true),
                    }}
                  />
                }
                busy={busy}
                send={(key, c) => change(command(saved!, key, c))}
                recruit={async (o) => {
                  if (gate.current) throw Error("正在儲存");
                  await change(launch(saved!, o));
                }}
                decide={(id, value) => change(answer(saved!, id, value))}
                dateBar={
                  <TimeBar
                    send={(key, c) => change(command(saved!, key, c))}
                    saveId={id}
                    world={saved!}
                    update={save}
                    busy={busy}
                    lock={lock}
                  />
                }
                route={route}
                v={view}
                dark={dark}
                toggle={() => choose(dark ? "light" : "dark")}
              />
            </ColorContext.Provider>
          </CEOContext.Provider>
        </NameWriter.Provider>
      </div>
    );
  return (
    <div className="page" data-theme={theme} style={palette(color, dark)}>
      <header>
        <span className="logo">
          <AudioLines />
          IDOL EMPIRE
        </span>
        <button
          className="switch"
          aria-label={dark ? "切換至淺色主題" : "切換至深色主題"}
          onClick={() => choose(dark ? "light" : "dark")}
        >
          {dark ? <Sun /> : <Moon />}
        </button>
      </header>
      {screen === "library" && status && <p role="status">{status}</p>}
      <input
        hidden
        type="file"
        accept=".json,application/json"
        ref={input}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void upload(file);
          e.target.value = "";
        }}
      />
      {error && <p role="alert">{error}</p>}
      {screen === "library" ? (
        <Library
          rows={rows}
          refresh={refresh}
          back={home}
          pick={() => input.current?.click()}
          enter={enter}
        />
      ) : (
        <main className={screen}>
          {screen === "new" ? (
            <Wizard
              color={color}
              preview={setPreview}
              cancel={home}
              done={(w,k)=>{enter(w,k);fresh.current=true}}
            />
          ) : (
            <section>
              <div className="kicker">偶像經紀公司經營模擬</div>
              <h1>
                IDOL <span>EMPIRE</span>
              </h1>
              <nav aria-label="主選單">
                <button
                  disabled={!!status || rows.length >= limit}
                  onClick={() => {
                    setPreview(rose);
                    show("new");
                    window.scrollTo(0, 0);
                  }}
                >
                  <Play fill="currentColor" />
                  開始新遊戲
                  <ChevronRight />
                </button>
                <button
                  disabled={!rows.length || !!status}
                  onClick={() => resume()}
                >
                  <History />
                  繼續遊戲
                  {rows.length ? <ChevronRight /> : <small>尚無存檔</small>}
                </button>
                <button
                  disabled={!!status}
                  onClick={() => {
                    warn("");
                    refresh().catch((e) => warn(message(e)));
                    show("library");
                    window.scrollTo(0, 0);
                  }}
                >
                  <FolderOpen />
                  載入遊戲
                  <ChevronRight />
                </button>
                <button
                  disabled={!!status || rows.length >= limit}
                  onClick={() => input.current?.click()}
                >
                  <Upload />
                  匯入存檔
                  <ChevronRight />
                </button>
                <button onClick={() => open("遊戲設定")}>
                  <SlidersHorizontal />
                  遊戲設定
                  <ChevronRight />
                </button>
                <button onClick={() => open("關於遊戲")}>
                  <Info />
                  關於遊戲
                  <ChevronRight />
                </button>
              </nav>
              {rows.length >= limit && <p>{fullMessage}</p>}
              {temporary && (
                <p role="status">瀏覽器無法儲存主題，僅本次有效。</p>
              )}
              {status && <p role="status">{status}</p>}
            </section>
          )}
          <RecordArt />
        </main>
      )}
      <footer>
        <span>© IDOL EMPIRE</span>開發版本　V{version}
      </footer>
      <dialog ref={dialog} aria-labelledby="title">
        <div className="heading">
          <h2 id="title">{panel}</h2>
          <button aria-label="關閉" onClick={() => dialog.current?.close()}>
            <X />
          </button>
        </div>
        {panel === "遊戲設定" ? (
          <>
            <p>介面主題</p>
            <div className="options">
              <button aria-pressed={!dark} onClick={() => choose("light")}>
                <Sun />
                淺色
              </button>
              <button aria-pressed={dark} onClick={() => choose("dark")}>
                <Moon />
                深色
              </button>
            </div>
            <p role="status">
              {temporary
                ? "瀏覽器無法儲存主題，僅本次有效。"
                : "此瀏覽器會記住你的選擇。"}
            </p>
          </>
        ) : (
          <>
            <p>IDOL EMPIRE　V{version}</p>
            <p>
              本作採架空歷史。部分團名及粉絲名稱取自現實，人物、外貌、經歷、作品與事件均為虛構，與真實藝人無關，亦不代表官方合作或背書。
            </p>
            <p>存檔保存在此瀏覽器，請定期匯出重要進度。</p>
          </>
        )}
      </dialog>
    </div>
  );
}
