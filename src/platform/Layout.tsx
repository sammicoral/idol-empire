import { NoticeToast } from "./NoticeToast";
import { Channels } from "./Channels";
import { keepVisible } from "./Disclosure";
import { Prompt, type Control } from "./Audition";
import { Recruitment } from "./Recruitment";
import type { Options } from "../engine/recruitment";
import { Calendar, Tasks, Reports } from "./Planner";
import { visibleNotices, type Decide } from "./officeView";
import { VisitContext, type Visit } from "./visit";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  Menu,
  PanelLeft,
  Bell,
  Search,
  Settings,
  AudioLines,
  LayoutDashboard,
  MicVocal,
  Sprout,
  Wallet,
  Ellipsis,
  ChevronDown,
  UserPlus,
  ArrowRight,
  ArrowLeft,
} from "lucide-react";
import { Swatches } from "../ui/Swatches";
import { menu, href, pages, upcoming } from "./routes";
import { type View } from "./view";
import { usePrefs, useLocal } from "./preferences";
import { Dashboard, NotificationCenter, Preferences } from "./Office";
import { Detail } from "./Detail";
import { Finance, Transactions } from "./Finance";
import { Directory, GlobalSearch, GradeBadge } from "./Directory";
import { Empty, Modal } from "./Common";

function Sidebar({
  page,
  mini,
  expand,
  close,
}: {
  page: string;
  mini: boolean;
  expand: () => void;
  close?: () => void;
}) {
  const [focus, set] = useState<string>();
  useLayoutEffect(() => set(undefined), [page]);
  return (
    <div className="sideLinks" role="navigation" aria-label="完整功能選單">
      {menu.map(([Icon, name, items]) => {
        const active = items.some((i) => i === page);
        return mini ? (
          <button
            key={name}
            title={name}
            aria-label={name}
            onClick={() => {
              set(name);
              expand();
            }}
          >
            <Icon />
          </button>
        ) : (
          <details
            key={name}
            open={focus === undefined ? active : focus === name}
          >
            <summary
              onClick={(event) => {
                // Native keyboard activation also dispatches click. React owns
                // open so queued toggle events cannot undo the latest choice.
                event.preventDefault();
                const summary = event.currentTarget;
                set((old) =>
                  (old === undefined ? active : old === name) ? "" : name,
                );
                keepVisible(summary);
              }}
            >
              <Icon size={19} />
              {name}
              <ChevronDown size={15} />
            </summary>
            {items.map((i) => (
              <a
                href={href(i)}
                key={i}
                aria-current={page === i ? "page" : undefined}
                onClick={close}
              >
                {i === "人才招募" ? "招募中心" : i}
              </a>
            ))}
          </details>
        );
      })}
    </div>
  );
}
export function Layout({
  v,
  route,
  dark,
  toggle,
  dateBar,
  management,
  send,
  recruit,
  busy,
  sessionKey,
  fresh,
  decide,
}: {
  v: View;
  route: string;
  dark: boolean;
  toggle: () => void;
  dateBar: React.ReactNode;
  management: React.ReactNode;
  send: Control["send"];
  recruit: (o: Options) => Promise<void>;
  busy: boolean;
  sessionKey: string;
  fresh?: boolean;
  decide: Decide;
}) {
  const { prefs, change, failed } = usePrefs();
  const [drawer, open] = useState(false);
  const [read, mark, readError] = useLocal<string[]>(v.noticeKey, []);
  const messages = visibleNotices(v.messages, read, v.date);
  const box = { messages, read, mark };
  const unread = messages.filter((m) => !read.includes(m.id));
  const settings = route === "介面設定";
  const visits = useRef(new Map<string, Visit>());
  const visit = useMemo(() => {
    const id = history.state?.visit;
    return (
      visits.current.get(id) ?? { y: 0, fields: new Map<string, unknown>() }
    );
  }, [route]);
  function back() {
    if (event?.source && history.state?.inside) history.back();
    else if ((event || channel) && history.state?.from !== href("人才招募"))
      location.replace(href("人才招募"));
    else if (history.state?.inside) history.back();
    else
      location.replace(
        href(
          route === "人才招募"
            ? "練習生"
            : route === "收入及支出"
              ? "財務總覽"
              : "公司總覽",
        ),
      );
  }
  const content = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const previous = history.scrollRestoration;
    history.scrollRestoration = "manual";
    return () => {
      history.scrollRestoration = previous;
    };
  }, []);
  useLayoutEffect(() => {
    open(false);
    const id = history.state?.visit ?? crypto.randomUUID();
    history.replaceState(
      { ...history.state, world: sessionKey, visit: id },
      "",
    );
    const cache = visits.current;
    cache.delete(id);
    cache.set(id, visit);
    if (cache.size > 100) cache.delete(cache.keys().next().value!);
    content.current?.focus({ preventScroll: true });
    window.scrollTo(0, visit.y);
    const track = () => {
      if (history.state?.visit === id) visit.y = window.scrollY;
    };
    window.addEventListener("scroll", track);
    return () => window.removeEventListener("scroll", track);
  }, [visit]);
  const item = v.byId.get(route);
  const page = route.startsWith("人才招募/")
    ? "人才招募"
    : pages.includes(route) || route === "全站搜尋" || item
      ? route
      : "公司總覽";
  const group =
    menu.find(([, , items]) => items.some((i) => i === page))?.[1] ??
    "產業資料庫";
  const event =
    page === "人才招募"
      ? v.recruitment.events.find((e) => e.id === route.split("/")[1])
      : undefined;
  const channel =
    event?.source ??
    (route === "星探" || route.split("/")[1] === "星探發掘"
      ? "星探發掘"
      : route.split("/")[1] === "自主報名"
        ? "自主報名"
        : route.split("/")[1] === "自由練習生市場"
          ? "自由練習生市場"
          : undefined);
  const title =
    channel ??
    item?.name ??
    (event
      ? event.closed
        ? "招募歷史"
        : event.result
          ? "試鏡結果及簽約邀約"
          : event.end
            ? "試鏡安排"
            : event.candidates
              ? "候選人報告"
              : "公開選秀"
      : page === "人才招募"
        ? "招募中心"
        : page);
  const profile = item?.kind === "藝人" || item?.kind === "練習生";
  const previousPage = useRef("");
  useLayoutEffect(() => {
    if (!visit.fields.has("source"))
      visit.fields.set("source", previousPage.current);
    previousPage.current = title;
  }, [visit, item, page]);
  function render(page: string) {
    const item = v.byId.get(page);
    if (item) return <Detail key={item.id} item={item} v={v} />;
    if (channel)
      return (
        <Channels
          target={event?.id ?? route.split("/")[3]}
          initial={event ? "試鏡與簽約" : route.split("/")[2]}
          source={channel}
          v={v}
          busy={busy}
          send={send}
        />
      );
    if (page === "人才招募")
      return (
        <Recruitment
          send={send}
          eventId={route.split("/")[1]}
          target={route.split("/")[2]}
          v={v}
          submit={recruit}
          busy={busy}
        />
      );
    if (page === "練習生")
      return (
        <>
          <a className="recruitEntry" href={href("人才招募")}>
            <UserPlus size={19} aria-hidden />
            招募中心
            <ArrowRight size={18} aria-hidden />
          </a>
          <Directory page={page} v={v} prefs={prefs} change={change} />
        </>
      );
    if (Object.hasOwn(v.lists, page))
      return <Directory page={page} v={v} prefs={prefs} change={change} />;
    switch (page) {
      case "存檔管理":
        return management;
      case "公司總覽":
        return <Dashboard v={v} prefs={prefs} change={change} box={box} />;
      case "公司資訊":
        return <Detail item={v.byId.get(v.owner)!} v={v} />;
      case "通知中心":
        return <NotificationCenter box={box} />;
      case "行事曆":
        return <Calendar v={v} />;
      case "營運週報":
        return <Reports v={v} />;
      case "待辦事項":
        return <Tasks v={v} decide={decide} />;
      case "收入及支出":
        return <Transactions v={v} />;
      case "財務總覽":
        return <Finance v={v} />;
      case "介面設定":
      case "通知偏好":
        return (
          <Preferences
            prefs={prefs}
            change={change}
            dark={dark}
            toggle={toggle}
            only={page === "通知偏好"}
          />
        );
      case "全站搜尋":
        return <GlobalSearch v={v} />;
      default:
        return (
          <div className="panel">
            <p>{upcoming[page]}</p>
            <Empty>尚未開放</Empty>
          </div>
        );
    }
  }
  return (
    <div className={"platform " + (prefs.collapsed ? "mini" : "")}>
      <Prompt v={v} send={send} busy={busy} />
      <aside>
        <div className="rail">
          <a href={href("公司總覽")} className="logo">
            <AudioLines />
            {!prefs.collapsed && "IDOL EMPIRE"}
          </a>
        </div>
        <Sidebar
          page={page}
          mini={prefs.collapsed}
          expand={() => change({ collapsed: false })}
        />
      </aside>
      <div className="workspace">
        <div className="toolbar">
          <div className="tools">
            <button
              className="mobile"
              aria-label="展開功能選單"
              onClick={() => open(true)}
            >
              <Menu />
            </button>
            <button
              className="desktop"
              aria-label={prefs.collapsed ? "展開側欄" : "收合側欄"}
              onClick={() => change({ collapsed: !prefs.collapsed })}
            >
              <PanelLeft />
            </button>
            <a className="brand" href={href("公司資訊")}>
              <i className="dot" />
              <span>{v.name}</span>
            </a>
            <a aria-label="全站搜尋" href={href("全站搜尋")}>
              <Search />
            </a>
            <a
              aria-label={"通知中心，" + unread.length + " 則未讀"}
              href={href("通知中心")}
            >
              <Bell />
              {prefs.badge && unread.length > 0 && (
                <small>{unread.length}</small>
              )}
            </a>
            <a
              onClick={(e) => {
                if (settings) {
                  e.preventDefault();
                  back();
                }
              }}
              aria-label="遊戲設定"
              href={href("介面設定")}
            >
              <Settings />
            </a>
          </div>
          {dateBar}
          <NoticeToast
            fresh={fresh}
            messages={messages}
            paused={
              busy ||
              drawer ||
              !!v.intake.alert ||
              v.recruitment.events.some(
                (e) => !!(e.popup || e.repliesOn || e.active),
              )
            }
          />
        </div>
        <div
          className="content"
          role="main"
          tabIndex={-1}
          ref={content}
          key={route}
        >
          {failed || readError ? (
            <p role="alert">此瀏覽器無法保存介面偏好。</p>
          ) : null}
          <div className="pageTitle">
            {(channel ||
              event ||
              settings ||
              item ||
              [
                "人才招募",
                "存檔管理",
                "公司資訊",
                "財務總覽",
                "收入及支出",
                "行事曆",
                "待辦事項",
                "通知中心",
                "營運週報",
              ].includes(route)) && (
              <button aria-label="返回上一頁" onClick={back}>
                <ArrowLeft />
              </button>
            )}
            <div>
              <small>
                {profile
                  ? String(
                      visit.fields.get("source") ||
                        previousPage.current ||
                        group,
                    )
                  : group}
                {page === "公司總覽" && (
                  <span className="fullName"> · {v.name}</span>
                )}
              </small>
              {!profile && (
                <div className="titleWithGrade">
                  <h2>{title}</h2>
                  <GradeBadge item={item} />
                </div>
              )}
            </div>
          </div>
          <VisitContext.Provider value={visit}>
            {render(page)}
          </VisitContext.Provider>
          {settings && (
            <>
              <h3>公司代表色</h3>
              <Swatches color={v.color ?? ""} />
            </>
          )}
        </div>
      </div>
      <div className="dock" role="navigation" aria-label="常用功能">
        {(
          [
            [LayoutDashboard, "總覽", "公司總覽"],
            [MicVocal, "藝人", "個人藝人"],
            [Sprout, "培育", "練習生"],
            [Wallet, "財務", "財務總覽"],
          ] as const
        ).map(([Icon, label, to]) => (
          <a
            key={to}
            aria-current={page === to ? "page" : undefined}
            href={href(to)}
          >
            <Icon size={20} />
            {label}
          </a>
        ))}
        <button onClick={() => open(true)}>
          <Ellipsis size={20} />
          更多
        </button>
      </div>
      {drawer && (
        <Modal title="完整功能選單" close={() => open(false)}>
          <Sidebar
            page={page}
            mini={false}
            expand={() => {}}
            close={() => open(false)}
          />
        </Modal>
      )}
    </div>
  );
}
