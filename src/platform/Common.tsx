import { gameDateText } from "./format";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { X, Inbox, Search } from "lucide-react";
import { amount } from "./format";
export function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="empty">
      <Inbox size={20} />
      {children}
    </div>
  );
}
export function Modal({
  locked,
  focusTitle,
  title,
  close,
  children,
}: {
  locked?: boolean;
  focusTitle?: boolean;
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    const heading = dialog.querySelector<HTMLElement>("[data-initial-heading]");
    heading?.setAttribute("autofocus", "");
    dialog.showModal();
    if (heading) {
      heading.focus({ preventScroll: true });
      dialog.scrollTop = 0;
    }
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => (locked ? e.preventDefault() : close())}
    >
      <div className="heading">
        <h2
          tabIndex={focusTitle ? -1 : undefined}
          data-initial-heading={focusTitle}
        >
          {title}
        </h2>
        {!locked && (
          <button className="modalClose" aria-label="關閉" onClick={close}>
            <X size={20} aria-hidden="true" />
          </button>
        )}
      </div>
      {children}
    </dialog>
  );
}
export function Money({
  value,
  debt = false,
}: {
  value: number | null;
  debt?: boolean;
}) {
  const [full, toggle] = useState(false);
  if (value === null) return <>未有資料</>;
  return (
    <button
      className={"money " + (value < 0 || (debt && value > 0) ? "loss" : "")}
      aria-pressed={full}
      title="切換完整韓元金額"
      onClick={() => toggle(!full)}
    >
      {full ? "₩" + value.toLocaleString("zh-TW") : amount(value)}
    </button>
  );
}
export function SearchBar({
  value,
  set,
  label = "搜尋名稱",
}: {
  value: string;
  set: (s: string) => void;
  label?: string;
}) {
  return (
    <label className="query">
      <Search size={18} />
      <input
        type="search"
        value={value}
        onChange={(e) => set(e.target.value)}
        placeholder={label}
        aria-label={label}
      />
    </label>
  );
}
export function Fields({ values }: { values: Record<string, ReactNode> }) {
  return (
    <dl>
      {Object.entries(values).map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{typeof v === "string" ? gameDateText(v) : (v ?? "未有資料")}</dd>
        </div>
      ))}
    </dl>
  );
}

export function StopDates({
  date,
  target,
  datesOnly,
}: {
  date: string;
  target: string;
  datesOnly?: boolean;
}) {
  return (
    <p>
      {!datesOnly && (
        <>
          {date < target ? "時間推進已中斷" : "已抵達目標日期，請處理待辦事項"}
          <br />
        </>
      )}
      原定推進日期：{gameDateText(target)}
      <br />
      目前遊戲日期：{gameDateText(date)}
    </p>
  );
}
