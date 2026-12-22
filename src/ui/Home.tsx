import { useEffect, useRef, useState } from "react";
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

import { Wizard, Overview } from "./Game";
import { rose, palette } from "./colors";
import { slot } from "../save";
import type { World } from "../engine/model";
export function Home() {
  const { theme, choose, temporary } = useTheme();
  const dark = theme === "dark";
  const [saved, save] = useState<World>();
  const [screen, show] = useState<"home" | "new" | "overview">("home");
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
              show("overview");
            }}
          />
        ) : screen === "overview" && saved ? (
          <Overview world={saved} home={home} />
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
                  show("overview");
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
        <span>© IDOL EMPIRE</span>開發版本　V0.1.2.1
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
            <p>IDOL EMPIRE　V0.1.2.1</p>
            <p>
              在虛構的韓國娛樂圈中，你將經營一家經紀公司，培育練習生、策劃出道，並為每一次發片安排資源。
            </p>
            <p>可建立世界並繼續遊戲。經營模擬與多存檔管理尚未開放。</p>
          </>
        )}
      </dialog>
    </div>
  );
}
