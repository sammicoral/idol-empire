import { useEffect, useRef, useState } from "react";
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
  ArrowLeft,
  ChevronsRight,
} from "lucide-react";
import { Swatches } from "../ui/Swatches";
import { menu, href, pages, upcoming } from "./routes";
import { type View } from "./view";
import { usePrefs, useLocal } from "./preferences";
import {
  Dashboard,
  Calendar,
  NotificationCenter,
  Preferences,
  ImportantEvent,
  type Notice,
} from "./Office";
import { Detail, Finance } from "./Detail";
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
  const [focus, set] = useState("");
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
            open={focus ? focus === name : active}
            onToggle={(e) => {
              if (e.currentTarget.open && focus === name)
                e.currentTarget.scrollIntoView({ block: "nearest" });
            }}
          >
            <summary>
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
                {i}
              </a>
            ))}
          </details>
        );
      })}
    </div>
  );
}
export interface TimeActions {
  advanceWeek?: () => void;
}
function GameDateBar({ v, actions }: { v: View; actions: TimeActions }) {
  return (
    <div className="datebar">
      <time dateTime={v.date}>
        {v.date.replaceAll("-", ".")}　第 {v.week} 週
      </time>
      <button disabled={!actions.advanceWeek} onClick={actions.advanceWeek}>
        <ChevronsRight size={16} />
        推進下一週{!actions.advanceWeek && <small>尚未開放</small>}
      </button>
    </div>
  );
}
export function Layout({
  v,
  route,
  dark,
  toggle,
  actions = {},
}: {
  v: View;
  route: string;
  dark: boolean;
  toggle: () => void;
  actions?: TimeActions;
}) {
  const { prefs, change, failed } = usePrefs();
  const [drawer, open] = useState(false);
  const [read, mark, readError] = useLocal<string[]>(v.noticeKey, []);
  const messages: Notice[] = [
    {
      id: "created",
      title: "遊戲世界已建立",
      date: v.date,
      category: "系統",
      priority: "資訊",
      page: "公司資訊",
    },
  ];
  const box = { messages, read, mark };
  const unread = messages.filter((m) => !read.includes(m.id));
  const important = unread.find((m) => m.priority === "重大阻塞");
  const settings = route === "介面設定";
  const prior = useRef({ page: "", y: 0, returning: false });
  const background = settings ? prior.current.page || "公司總覽" : route;
  function back() {
    if (history.state?.inside && prior.current.returning) history.back();
    else location.replace(href("公司總覽"));
  }
  const content = useRef<HTMLDivElement>(null);
  useEffect(() => {
    open(false);
    const last = prior.current;
    if (settings) {
      last.returning = last.page !== "";
    } else {
      window.scrollTo(0, last.returning && last.page === route ? last.y : 0);
      prior.current = { page: route, y: window.scrollY, returning: false };
      const track = () => {
        if (location.hash === href(route)) prior.current.y = window.scrollY;
      };
      window.addEventListener("scroll", track);
      content.current?.focus({ preventScroll: true });
      return () => window.removeEventListener("scroll", track);
    }
    content.current?.focus({ preventScroll: true });
  }, [route]);
  const item = v.byId.get(route);
  const page =
    pages.includes(route) || route === "全站搜尋" || item ? route : "公司總覽";
  const group =
    menu.find(([, , items]) => items.some((i) => i === page))?.[1] ??
    "產業資料庫";
  function render(page: string) {
    const item = v.byId.get(page);
    if (item) return <Detail key={item.id} item={item} v={v} />;
    if (Object.hasOwn(v.lists, page))
      return <Directory page={page} v={v} prefs={prefs} change={change} />;
    switch (page) {
      case "公司總覽":
        return <Dashboard v={v} prefs={prefs} change={change} box={box} />;
      case "公司資訊":
        return <Detail item={v.byId.get(v.owner)!} v={v} />;
      case "通知中心":
        return <NotificationCenter box={box} />;
      case "行事曆":
        return (
          <div className="panel">
            <h3>本週行事曆</h3>
            <Calendar date={v.date} />
          </div>
        );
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
          <GameDateBar v={v} actions={actions} />
        </div>
        <div
          className="content"
          role="main"
          tabIndex={-1}
          ref={content}
          key={background}
        >
          {failed || readError ? (
            <p role="alert">此瀏覽器無法保存介面偏好。</p>
          ) : null}
          <div className="pageTitle">
            {settings && (
              <button aria-label="返回上一頁" onClick={back}>
                <ArrowLeft />
              </button>
            )}
            {item && (
              <button
                aria-label="返回上一頁"
                onClick={() =>
                  history.state?.inside
                    ? history.back()
                    : (location.hash = href("公司總覽"))
                }
              >
                <ArrowLeft />
              </button>
            )}
            <div>
              <small>
                {group}
                {page === "公司總覽" && (
                  <span className="fullName"> · {v.name}</span>
                )}
              </small>
              <div className="titleWithGrade">
                <h2>{item?.name ?? page}</h2>
                <GradeBadge item={item} />
              </div>
            </div>
          </div>
          <div hidden={settings}>{render(background)}</div>
          {settings && (
            <>
              {render(page)}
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
      {important && (
        <ImportantEvent
          notice={important}
          close={() => mark([...read, important.id])}
        />
      )}
    </div>
  );
}
