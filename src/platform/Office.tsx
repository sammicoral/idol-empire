import { gameDateText } from "./format";
import { ThisWeek } from "./Planner";
import { type Notice, labels } from "./officeView";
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

import { href } from "./routes";
import { Empty, Money } from "./Common";

export type Inbox = {
  messages: Notice[];
  read: string[];
  mark: (ids: string[]) => void;
};
export function NotificationCenter({ box }: { box: Inbox }) {
  const { messages, read, mark } = box;
  const [filter, set] = useVisitState("filter", ""),
    [unread, toggle] = useVisitState("unread", false),
    [limit, more] = useVisitState("limit", 24);
  const seen = new Set(read);
  const list = messages.filter(
    (n) => (!filter || n.category === filter) && (!unread || !seen.has(n.id)),
  );
  return (
    <div className="planner">
      <div className="calHead">
        <div className="calModes">
          {["全部通知", "未讀通知"].map((name, i) => (
            <button
              key={name}
              aria-pressed={unread === !!i}
              onClick={() => toggle(!!i)}
            >
              {name}
            </button>
          ))}
        </div>
        <button
          disabled={messages.every((n) => seen.has(n.id))}
          onClick={() =>
            mark([...new Set([...read, ...messages.map((n) => n.id)])])
          }
        >
          全部標記為已讀
        </button>
      </div>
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
      {!list.length && <Empty>尚無通知</Empty>}
      {list.slice(0, limit).map((n) => {
        const done = seen.has(n.id);
        const open = () => {
          if (!done) mark([...read, n.id]);
        };
        return (
          <div key={n.id} className="noticeRow">
            <a className="message" onClick={open} href={href(n.page)}>
              <small>
                {done ? "已讀" : "未讀"} · {n.category} · {labels[n.level]} ·{" "}
                {gameDateText(n.date)}
              </small>
              {gameDateText(n.title)}
            </a>
            {!done && <button onClick={open}>標記已讀</button>}
          </div>
        );
      })}
      {list.length > limit && (
        <button onClick={() => more(limit + 24)}>顯示更多</button>
      )}
    </div>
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
  };
  const pending = v.tasks.filter((t) => t.status === "待處理");
  const notices = box.messages.filter(
    (n) => n.level === 3 && !box.read.includes(n.id),
  );
  const latest = v.reports.at(-1);
  function highlights(kind: string) {
    const entries = v.highlights.filter((x) => x.kind === kind);
    return entries.length ? (
      <DashboardCard name={kind} to="行事曆">
        {entries.map((x) => (
          <p key={x.id}>{gameDateText(x.title)}</p>
        ))}
      </DashboardCard>
    ) : null;
  }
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
      <h3>公司概況</h3>
      {edit && <Customize prefs={prefs} change={change} />}
      <div className="dashboard">
        {prefs.order
          .filter((n) => !prefs.hidden.includes(n) && info[n])
          .map((n) => (
            <DashboardCard key={n} name={n} to={info[n][0]}>
              {info[n][1]}
            </DashboardCard>
          ))}
        <DashboardCard name="待辦事項及重要提醒" to="待辦事項">
          <div className="officeDigest">
            <div>
              <b>待辦事項</b>
              <small>{pending.length} 項待處理</small>
            </div>
            {pending.slice(0, 3).map((t) => {
              const [name, ...rest] = gameDateText(t.title).split(" · ");
              return (
                <a key={t.id} href={href(t.page)}>
                  <b>{name}</b>
                  {rest.length > 0 && <small>{rest.join(" · ")}</small>}
                  {t.deadline && (
                    <small>處理期限：{gameDateText(t.deadline)}</small>
                  )}
                </a>
              );
            })}
            {!!notices.length && <b>重要提醒</b>}
            {notices.slice(0, 2).map((n) => {
              const [title, ...body] = gameDateText(n.title).split(" · ");
              const counts = n.title.match(/(\d+) 人接受、(\d+) 人拒絕/);
              return (
                <a key={n.id} href={href(n.page)}>
                  <b>{title}</b>
                  <small>
                    {counts
                      ? body[0]
                      : body.join(" · ").replace("。查看詳細結果", "")}
                  </small>
                  {counts && (
                    <small>
                      {counts[1]} 人接受 · {counts[2]} 人拒絕
                    </small>
                  )}
                </a>
              );
            })}
            <a href={href("通知中心")}>
              <div>
                通知中心
                <small>
                  {box.messages.filter((n) => !box.read.includes(n.id)).length}{" "}
                  則未讀 〉
                </small>
              </div>
            </a>
          </div>
        </DashboardCard>
        <DashboardCard name="本週行事曆" to="行事曆">
          <ThisWeek v={v} />
        </DashboardCard>
        {highlights("旗下藝人活動")}
        <DashboardCard name="財務概況" to="財務總覽">
          <p>
            本月收入 <Money value={v.finance.current.income} /> · 實際支出{" "}
            <Money value={v.finance.current.expense} />
          </p>
          <Outlook v={v} />
        </DashboardCard>
        {highlights("練習生培育活動")}
        <DashboardCard name="最新營運週報" to="營運週報">
          {latest ? (
            <>
              <p>
                第 {latest.number} 週 · {gameDateText(latest.start)} ～{" "}
                {gameDateText(latest.end)}
                {latest.partial && "（部分週期）"}
              </p>
              <p>
                淨流量 <Money value={latest.net} />
              </p>
              <p>
                期末現金 <Money value={latest.closing} />
              </p>
            </>
          ) : (
            <p>週六結算後即可查看首份週報</p>
          )}
        </DashboardCard>
        {highlights("產業資訊")}
      </div>
      <a className="backhome" href={href("返回主選單")}>
        返回首頁
      </a>
    </>
  );
}
