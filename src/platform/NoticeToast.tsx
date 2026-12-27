import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import type { Notice } from "./officeView";
import { href, goTo } from "./routes";
import { gameDateText } from "./format";

// Only new committed messages in this play session. Opening a save seeds the
// cursor without acknowledging any message or replaying previous notifications.
export function toastable(n: Notice) {
  return (
    n.level === 3 &&
    !/^agenda:(audition|direct):.*:(result$|answers:)/.test(n.id)
  );
}
export function NoticeToast({
  messages,
  paused,
  fresh,
}: {
  messages: Notice[];
  paused: boolean;
  fresh?: boolean;
}) {
  const seen = useRef(
    new Set(
      messages
        .filter(
          (m) => !fresh || !m.id.startsWith("agenda:intake:自主報名:batch:"),
        )
        .map((m) => m.id),
    ),
  );
  const [queue, enqueue] = useState<Notice[]>([]);
  useEffect(() => {
    const fresh = messages
      .filter((m) => !seen.current.has(m.id) && toastable(m))
      .reverse();
    for (const n of messages) seen.current.add(n.id);
    if (fresh.length) enqueue((q) => [...q, ...fresh]);
  }, [messages]);
  const current = queue[0];
  function close() {
    enqueue((q) => (q[0] === current ? q.slice(1) : q));
  }
  useEffect(() => {
    if (!current || paused) return;
    const id = window.setTimeout(close, 6000);
    return () => window.clearTimeout(id);
  }, [current, paused]);
  if (!current || paused) return null;
  const application = current.id.startsWith("agenda:intake:自主報名:batch:");
  return (
    <div role="status" className="noticeToast">
      <button
        onClick={() => {
          goTo(href(current.page));
          close();
        }}
      >
        <strong>
          {application ? "收到新的自主報名" : gameDateText(current.title)}
        </strong>
        {application && (
          <span>
            {current.title} · 處理期限 {gameDateText(current.deadline)}
          </span>
        )}
        <small>{application ? "查看報名資料" : "查看詳情"} ›</small>
      </button>
      <button aria-label="關閉即時通知" onClick={close}>
        <X size={18} />
      </button>
    </div>
  );
}
