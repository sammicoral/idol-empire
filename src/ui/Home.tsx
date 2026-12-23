import { answer } from "../engine/office";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  AudioLines,
  Sun,
  Moon,
  Play,
  History,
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
import { slot } from "../save";
import type { World } from "../engine/model";
import { TimeBar } from "../platform/TimeBar";
import { Layout } from "../platform/Layout";
import { current, href } from "../platform/routes";
import { project } from "../platform/view";
export function Home() {
  const { theme, choose, temporary } = useTheme();
  const dark = theme === "dark";
  const [saved, save] = useState<World>();
  const [screen, show] = useState<"home" | "new">("home");
  const [route, navigate] = useState(current);
  const view = useMemo(() => (saved ? project(saved) : null), [saved]);
  useEffect(() => {
    let last = location.hash;
    function follow() {
      if (
        last.startsWith("#/") &&
        last !== "#/" &&
        location.hash &&
        history.state == null
      )
        history.replaceState({ inside: true }, "");
      last = location.hash;
      navigate(current());
      show("home");
      setPreview(undefined);
      if (!location.hash.startsWith("#/")) window.scrollTo(0, 0);
    }
    window.addEventListener("hashchange", follow);
    return () => window.removeEventListener("hashchange", follow);
  }, []);
  function enter() {
    show("home");
    location.hash = href("公司總覽");
    navigate("公司總覽");
  }
  const [preview, setPreview] = useState<string>();
  const [status, setStatus] = useState("讀取存檔中…");
  useEffect(() => {
    slot()
      .then((w) => {
        save(w);
        setStatus("");
      })
      .catch(() =>
        setStatus("無法讀取存檔，請確認瀏覽器允許網站儲存後重新整理。"),
      );
  }, []);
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
  if (route && status)
    return (
      <div className="page" data-theme={theme} style={palette(color, dark)}>
        <p role="status">{status}</p>
      </div>
    );
  if (route && view)
    return (
      <div
        className="page managed"
        data-theme={theme}
        style={palette(color, dark)}
      >
        <NameWriter.Provider
          value={async (id, name) => {
            const result = await slot(undefined, saved!.worldSeed, {
              id,
              name,
            });
            if (!result) throw Error();
            save(result);
          }}
        >
          <CEOContext.Provider
            value={async (ceo) => {
              const w = await slot(undefined, saved!.worldSeed, { ceo });
              if (!w) throw Error();
              save(w);
            }}
          >
            <ColorContext.Provider
              value={async (color) => {
                const w = await slot(undefined, saved!.worldSeed, { color });
                if (!w) throw Error();
                save(w);
              }}
            >
              <Layout
                decide={async (id, value) => {
                  const next = answer(saved!, id, value);
                  const result = await slot(
                    next,
                    saved!.worldSeed,
                    undefined,
                    saved!.saveRevision ?? 0,
                  );
                  if (!result) throw Error();
                  save(result);
                }}
                dateBar={<TimeBar world={saved!} update={save} />}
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
      <main className={screen}>
        {screen === "new" ? (
          <Wizard
            saved={saved}
            color={color}
            preview={setPreview}
            cancel={home}
            done={(w) => {
              save(w);
              setPreview(undefined);
              enter();
            }}
          />
        ) : (
          <section>
            <div className="kicker">偶像經紀公司經營模擬</div>
            <h1>
              IDOL <span>EMPIRE</span>
            </h1>
            <nav aria-label="主選單">
              <button
                disabled={!!status}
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
                disabled={!saved}
                onClick={() => {
                  enter();
                  window.scrollTo(0, 0);
                }}
              >
                <History />
                繼續遊戲{saved ? <ChevronRight /> : <small>尚無存檔</small>}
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
            {temporary && <p role="status">瀏覽器無法儲存主題，僅本次有效。</p>}
            {status && <p role="status">{status}</p>}
          </section>
        )}
        <RecordArt />
      </main>
      <footer>
        <span>© IDOL EMPIRE</span>開發版本　V0.1.4.4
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
            <p>IDOL EMPIRE　V0.1.4.4</p>
            <p>
              本作採架空歷史。部分團名及粉絲名稱取自現實，人物、外貌、經歷、作品與事件均為虛構，與真實藝人無關，亦不代表官方合作或背書。
            </p>
            <p>可建立世界並繼續遊戲。經營模擬與多存檔管理尚未開放。</p>
          </>
        )}
      </dialog>
    </div>
  );
}
