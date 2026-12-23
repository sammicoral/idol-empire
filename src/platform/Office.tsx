import { Outlook } from "./Finance";
import { useVisitState } from "./visit";
import { useState, type ReactNode } from "react";
import {
  Wallet,
  Landmark,
  Award,
  Activity,
  Users,
  MicVocal,
  Sprout,
  BriefcaseBusiness,
  ArrowUp,
  ArrowDown,
  SlidersHorizontal,
  ChevronRight,
} from "lucide-react";
import { type View } from "./view";
import { cards, type Prefs, type Change } from "./preferences";
import { week } from "./format";
import { href } from "./routes";
import { Empty, Modal, Money } from "./Common";

export interface Notice {
  id: string;
  title: string;
  category: string;
  priority: "資訊" | "需處理" | "重大阻塞";
  page: string;
  date: string;
}
export type Inbox = {
  messages: Notice[];
  read: string[];
  mark: (ids: string[]) => void;
};
export function NotificationCenter({
  box,
  short = false,
}: {
  box: Inbox;
  short?: boolean;
}) {
  const { messages, read, mark } = box;
  const [filter, set] = useVisitState("filter", "");
  const list = messages.filter((n) => !filter || n.category === filter);
  return (
    <>
      {!short && (
        <div className="filters">
          <select
            aria-label="通知分類"
            value={filter}
            onChange={(e) => set(e.target.value)}
          >
            <option value="">全部分類</option>
            {[...new Set(messages.map((n) => n.category))].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <button
            disabled={messages.every((n) => read.includes(n.id))}
            onClick={() => mark(messages.map((n) => n.id))}
          >
            全部標記為已讀
          </button>
        </div>
      )}
      {!list.length ? (
        <Empty>尚無通知</Empty>
      ) : (
        list.slice(0, short ? 2 : undefined).map((n) => (
          <a
            className="message"
            key={n.id}
            onClick={() => mark([...new Set([...read, n.id])])}
            href={href(n.page)}
          >
            <small>
              {read.includes(n.id) ? "已讀" : "未讀"} · {n.category} ·{" "}
              {n.priority} · {n.date}
            </small>
            {n.title}
          </a>
        ))
      )}
    </>
  );
}
export function ImportantEvent({
  notice,
  close,
}: {
  notice: Notice;
  close: () => void;
}) {
  return (
    <Modal title="重要事件" close={close}>
      <p>{notice.title}</p>
      <a href={href(notice.page)} onClick={close}>
        查看詳情
      </a>
    </Modal>
  );
}
export function Calendar({
  date,
  activities = [],
}: {
  date: string;
  activities?: { date: string; name: string }[];
}) {
  return (
    <>
      <div className="week">
        {week(date).map((d) => (
          <time key={d.date} dateTime={d.date} title={d.date}>
            <small>{d.weekday}</small>
            {d.date.slice(-2)}
          </time>
        ))}
      </div>
      {activities.length ? (
        activities.map((a) => (
          <p key={a.date + a.name}>
            {a.date} {a.name}
          </p>
        ))
      ) : (
        <p>本週尚無活動安排</p>
      )}
    </>
  );
}
type Config = { prefs: Prefs; change: Change };
function Customize({ prefs, change }: Config) {
  const { order, hidden } = prefs;
  function move(i: number, j: number) {
    const copy = order.slice();
    [copy[i], copy[j]] = [copy[j], copy[i]];
    change({ order: copy });
  }
  return (
    <>
      <div className="panel">
        {order.map((name, i) => (
          <div className="setting" key={name}>
            <label>
              <input
                type="checkbox"
                checked={!hidden.includes(name)}
                onChange={(e) =>
                  change({
                    hidden: e.target.checked
                      ? hidden.filter((t) => t !== name)
                      : [...hidden, name],
                  })
                }
              />
              {name}
            </label>
            <button
              aria-label={"上移" + name}
              disabled={!i}
              onClick={() => move(i, i - 1)}
            >
              <ArrowUp />
            </button>
            <button
              aria-label={"下移" + name}
              disabled={i === order.length - 1}
              onClick={() => move(i, i + 1)}
            >
              <ArrowDown />
            </button>
          </div>
        ))}
      </div>
      <button onClick={() => change({ order: cards, hidden: [] })}>
        恢復預設配置
      </button>
    </>
  );
}
export function Preferences({
  prefs,
  change,
  dark,
  toggle,
  only = false,
}: Config & { dark: boolean; toggle: () => void; only?: boolean }) {
  const switches = {
    artists: "藝人預設表格模式",
    trainees: "練習生預設表格模式",
    collapsed: "收合桌面選單",
    badge: "顯示未讀通知數量",
  };
  return (
    <>
      <div className="panel">
        {!only && (
          <div className="setting">
            <label>
              <input type="checkbox" checked={dark} onChange={toggle} />
              深色模式
            </label>
          </div>
        )}
        {(Object.keys(switches) as (keyof typeof switches)[])
          .filter((k) => !only || k === "badge")
          .map((k) => (
            <div className="setting" key={k}>
              <label>
                <input
                  type="checkbox"
                  checked={prefs[k]}
                  onChange={() => change({ [k]: !prefs[k] })}
                />
                {switches[k]}
              </label>
            </div>
          ))}
      </div>
      {!only && (
        <>
          <p>關閉表格模式即使用卡片。</p>
          <h3>儀表板配置</h3>
          <Customize prefs={prefs} change={change} />
        </>
      )}
    </>
  );
}
function DashboardCard({
  name,
  to,
  children,
}: {
  name: string;
  to?: string;
  children: ReactNode;
}) {
  const Icon = [
    Wallet,
    Landmark,
    Award,
    Activity,
    Users,
    MicVocal,
    Sprout,
    BriefcaseBusiness,
  ][cards.indexOf(name)];
  return (
    <article className={"panel metric " + (!Icon ? "wide" : "")}>
      <div className="caption">
        {to ? (
          <a href={href(to)}>
            {Icon && <Icon size={16} />}
            {name}
            <ChevronRight size={15} />
          </a>
        ) : (
          name
        )}
      </div>
      {children}
    </article>
  );
}
export function Dashboard({
  v,
  prefs,
  change,
  box,
}: { v: View; box: Inbox } & Config) {
  const [edit, set] = useState(false);
  const info: Record<string, [string | undefined, ReactNode]> = {
    可用資金: ["財務總覽", <Money value={v.cash} />],
    公司債務: ["財務總覽", <Money value={v.debt} debt />],
    公司聲望: ["公司資訊", <b>尚未評級</b>],
    營運狀態: ["公司資訊", <b>{v.state}</b>],
    旗下團體: ["旗下團體", <b>{v.lists.旗下團體.length} 組</b>],
    已出道藝人: ["個人藝人", <b>{v.lists.個人藝人.length} 人</b>],
    練習生: ["練習生", <b>{v.lists.練習生.length} 人</b>],
    核心員工: ["員工管理", <b>{v.lists.員工管理.length} 人</b>],
    待辦事項: ["待辦事項", <p>待辦管理尚未開放</p>],
    本週行事曆: [
      "行事曆",
      <Calendar date={v.date} activities={v.activities} />,
    ],
    最新通知: ["通知中心", <NotificationCenter box={box} short />],
    娛樂產業動態: ["產業歷史", <p>即時產業動態尚未開放，可查看歷史紀錄。</p>],
  };
  return (
    <>
      <div className="summaryBar">
        <span>
          {v.ceo ? (
            <>CEO　{v.ceo} · </>
          ) : (
            <a href={href("公司資訊")}>補填 CEO 姓名 · </a>
          )}
          {v.mode}　／　{v.difficulty}
        </span>
        <button onClick={() => set(!edit)}>
          <SlidersHorizontal size={17} />
          {edit ? "完成配置" : "自訂儀表板"}
        </button>
      </div>
      <Outlook v={v} />
      {edit && <Customize prefs={prefs} change={change} />}
      <div className="dashboard">
        {prefs.order
          .filter((n) => !prefs.hidden.includes(n) && info[n])
          .map((n) => (
            <DashboardCard key={n} name={n} to={info[n][0]}>
              {info[n][1]}
            </DashboardCard>
          ))}
      </div>
      <a className="backhome" href={href("返回主選單")}>
        返回首頁
      </a>
    </>
  );
}
