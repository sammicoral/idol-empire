import { useRef, useState } from "react";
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

export function Home() {
  const { theme, choose, temporary } = useTheme();
  const dark = theme === "dark";
  const dialog = useRef<HTMLDialogElement>(null);
  const [panel, setPanel] = useState("遊戲設定");
  function open(title: string) {
    setPanel(title);
    dialog.current?.showModal();
  }
  return (
    <div className="page" data-theme={theme}>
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
      <main>
        <section>
          <div className="kicker">偶像經紀公司經營模擬</div>
          <h1>
            IDOL <span>EMPIRE</span>
          </h1>
          <nav aria-label="主選單">
            <button disabled>
              <Play fill="currentColor" />
              開始新遊戲<small>尚未開放</small>
            </button>
            <button disabled>
              <History />
              繼續遊戲<small>尚未開放</small>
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
        </section>
        <RecordArt />
      </main>
      <footer>
        <span>© IDOL EMPIRE</span>開發版本　V0.1.1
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
            <p>IDOL EMPIRE　V0.1.1</p>
            <p>
              在虛構的韓國娛樂圈中，你將經營一家經紀公司，培育練習生、策劃出道，並為每一次發片安排資源。
            </p>
            <p>目前僅開放主選單與主題設定。經營模擬與存檔功能尚未開放。</p>
          </>
        )}
      </dialog>
    </div>
  );
}
