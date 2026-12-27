import { SortDirection } from "./SortDirection";
import { Disclosure } from "./Disclosure";
import { gameDateText } from "./format";
import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { week, plusDays, plusMonths, weekday } from "../engine/calendar";
import { type Decide, type Item, labels } from "./officeView";
import type { View } from "./view";
import type { Weekly } from "../engine/office";
import { useDisclosure, useVisitState } from "./visit";
import { href } from "./routes";
import { Empty, Fields, Money } from "./Common";

function Lines({ items }: { items: Item[] }) {
  return items.length ? (
    <div className="planLines">
      {items.map((x, i) => (
        <div key={i}>
          <small>
            {gameDateText(x.date)} · {x.slot ?? "全天"} · {x.category} ·{" "}
            {x.status}
          </small>
          <div>
            {x.page && x.page !== "行事曆" ? (
              <a href={href(x.page)}>{gameDateText(x.title)}</a>
            ) : (
              gameDateText(x.title)
            )}{" "}
            {x.amount != null && <Money value={x.amount} />}
          </div>
        </div>
      ))}
    </div>
  ) : (
    <Empty>沒有符合條件的事項</Empty>
  );
}
export function ThisWeek({ v }: { v: View }) {
  const days = week(v.date),
    items = v.calendar(days[0].date, days[6].date);
  return (
    <>
      <div className="week">
        {days.map((d) => (
          <time
            key={d.date}
            dateTime={d.date}
            aria-current={d.date === v.date ? "date" : undefined}
          >
            <small>{d.weekday}</small>
            {d.date.slice(-2)}
            <small>{items.some((x) => x.date === d.date) ? "●" : "·"}</small>
          </time>
        ))}
      </div>
      {items.length ? (
        <Lines items={items.slice(0, 3)} />
      ) : (
        <p>本週尚無活動安排</p>
      )}
      {items.length > 3 && (
        <a href={href("行事曆")}>前往行事曆 · 本週共 {items.length} 項</a>
      )}
    </>
  );
}
export function Calendar({ v }: { v: View }) {
  const [mode, setMode] = useVisitState("mode", "月"),
    [chosen, select] = useVisitState("date", ""),
    [company, setCompany] = useVisitState("company", ""),
    [group, setGroup] = useVisitState("group", ""),
    [person, setPerson] = useVisitState("person", ""),
    [category, setCategory] = useVisitState("category", "");
  const date = chosen || v.date,
    isWeek = mode === "週",
    first = date.slice(0, 7) + "-01";
  const from = isWeek ? week(date)[0].date : first,
    to = isWeek ? plusDays(from, 6) : plusDays(plusMonths(first, 1), -1);
  const all = useMemo(() => v.calendar(from, to), [v, from, to]);
  const items = all.filter(
    (x) =>
      (!company || company === x.company) &&
      (!group || group === x.group || x.groups?.includes(group)) &&
      (!person || person === x.person || x.people?.includes(person)) &&
      (!category || category === x.category),
  );
  const days: string[] = [];
  for (let d = from; d <= to; d = plusDays(d, 1)) days.push(d);
  const shift = (n: number) =>
    select(isWeek ? plusDays(date, n * 7) : plusMonths(date, n));
  function filter(
    label: string,
    value: string,
    change: (s: string) => void,
    values: string[],
  ) {
    return (
      <select
        aria-label={label}
        value={value}
        onChange={(e) => change(e.target.value)}
      >
        <option value="">全部{label}</option>
        {values.map((id) => (
          <option value={id} key={id}>
            {v.byId.get(id)?.name ?? id}
          </option>
        ))}
      </select>
    );
  }
  return (
    <section className="planner">
      <div className="calHead">
        <div className="calModes">
          {["月", "週", "列表"].map((m) => (
            <button
              key={m}
              aria-pressed={mode === m}
              onClick={() => setMode(m)}
            >
              {m}檢視
            </button>
          ))}
        </div>
        <button onClick={() => select("")}>今天</button>
      </div>
      <div className="calHead panel">
        <button
          aria-label={isWeek ? "上一週" : "上個月"}
          onClick={() => shift(-1)}
        >
          <ChevronLeft />
        </button>
        <strong>
          {isWeek
            ? gameDateText(from) + " ～ " + gameDateText(to)
            : date.slice(0, 7)}
        </strong>
        <button
          aria-label={isWeek ? "下一週" : "下個月"}
          onClick={() => shift(1)}
        >
          <ChevronRight />
        </button>
      </div>
      <div className="calFilters">
        {filter("公司", company, setCompany, [v.owner])}
        {filter(
          "團體",
          group,
          setGroup,
          v.lists.旗下團體.map((g) => g.id),
        )}
        {filter("個人", person, setPerson, v.contacts)}
        {filter("活動類型", category, setCategory, [
          ...new Set([
            "財務",
            "生日",
            "培育",
            "合約",
            "決策期限",
            "備忘",
            "規劃",
            ...all.map((x) => x.category),
            ...(category ? [category] : []),
          ]),
        ])}
      </div>
      {mode === "列表" ? (
        <div className="panel calList">
          {days
            .filter((d) => items.some((x) => x.date === d))
            .map((d) => (
              <button
                key={d}
                aria-pressed={d === date}
                onClick={() => select(d)}
              >
                {gameDateText(d)} ·{" "}
                {d === v.date ? "今天" : d < v.date ? "已過" : "未來"} ·{" "}
                {items.filter((x) => x.date === d).length} 項
              </button>
            ))}
          {!items.length && <Empty>本月沒有符合條件的事項</Empty>}
        </div>
      ) : (
        <div className="calGrid">
          {[..."日一二三四五六"].map((l) => (
            <span key={l}>{l}</span>
          ))}
          {days.map((d, i) => {
            const count = items.filter((x) => x.date === d).length;
            return (
              <button
                key={d}
                style={
                  i === 0 ? { gridColumnStart: weekday(d) + 1 } : undefined
                }
                aria-label={gameDateText(d) + "，" + count + " 項"}
                aria-current={d === v.date ? "date" : undefined}
                data-past={d < v.date}
                aria-pressed={d === date}
                onClick={() => select(d)}
              >
                {d.slice(-2)}
                <small>{count ? "●".repeat(Math.min(count, 3)) : ""}</small>
              </button>
            );
          })}
        </div>
      )}
      <section className="panel">
        <h3>
          {gameDateText(date)} ·{" "}
          {date === v.date ? "今天" : date < v.date ? "已過日期" : "未來日期"}
        </h3>
        <Lines items={items.filter((x) => x.date === date)} />
      </section>
      {mode !== "月" && (
        <section className="panel">
          <h3>{isWeek ? "本週其他日期" : "本月其他日期"}</h3>
          <Lines items={items.filter((x) => x.date !== date)} />
        </section>
      )}
    </section>
  );
}
export function Tasks({ v, decide }: { v: View; decide: Decide }) {
  const [busy, set] = useState(false),
    [error, fail] = useState(false);
  const [history, tab] = useVisitState("taskHistory", false);
  const [oldest, sort] = useVisitState("taskOrder", false);
  const count = v.tasks.filter((t) => t.status === "待處理").length;
  const rows = v.tasks
    .filter((t) => (t.status !== "待處理") === history)
    .sort(
      (a, b) =>
        (oldest ? 1 : -1) * a.date.localeCompare(b.date) || a.level - b.level,
    );
  return (
    <div className="taskPage">
      <div className="taskTabs">
        {["待處理（" + count + "）", "已完成"].map((label, i) => (
          <button
            key={i}
            aria-pressed={history === !!i}
            onClick={() => tab(!!i)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="taskPair">
        共 {rows.length} 筆
        <SortDirection
          asc={oldest}
          label={"建立日期 " + (oldest ? "↑" : "↓")}
          onClick={() => sort(!oldest)}
        />
      </div>
      {error && <p role="alert">未能儲存決定，請重新載入後再試。</p>}
      {!rows.length && (
        <Empty>{history ? "尚無已完成事項" : "目前沒有待辦事項"}</Empty>
      )}
      {rows.map((t) => {
        const e = v.recruitment.events.find(
          (x) => t.page === "人才招募/" + x.id,
        );
        const subject = e?.name ?? v.byId.get(t.person ?? t.group ?? "")?.name;
        const title = e?.source
          ? gameDateText(t.title)
          : e
            ? t.id.includes(":trial:")
              ? gameDateText(t.title.replace(e.name + " · ", ""))
              : e.result
                ? "查看試鏡結果及邀約"
                : e.end
                  ? "公開選秀試鏡進行中"
                  : "查看候選人報告"
            : gameDateText(t.title);
        const action = e
          ? e.closed
            ? "查看招募歷史"
            : e.result
              ? e.candidates?.some(
                  (c) => c.record?.pass && !c.record.offer && !c.record.waived,
                )
                ? "處理簽約邀約"
                : "查看試鏡結果"
              : e.end
                ? "查看試鏡安排"
                : "查看候選人報告"
          : t.id.startsWith("intake:")
            ? "前往" + t.page.split("/")[1]
            : t.page === "收入及支出"
              ? "查看收入及支出"
              : subject
                ? "查看" + subject
                : "";
        const link = action && (
          <a className={history ? "" : "hubAction"} href={href(t.page)}>
            {action}
            <ChevronRight size={16} aria-hidden />
          </a>
        );
        if (history)
          return (
            <article className="taskPast" key={t.id}>
              <strong>
                {e ? gameDateText(t.title.replace(e.name + " · ", "")) : title}
              </strong>
              {subject && <small>{subject}</small>}
              <small>
                {t.status} · 建立 {gameDateText(t.date)}{" "}
                {e?.closedOn && " · 結案 " + gameDateText(e.closedOn)}
                {t.deadline && " · 期限 " + gameDateText(t.deadline)}
              </small>
              {link}
            </article>
          );
        return (
          <article className="panel taskCard" key={t.id}>
            <small className="taskPair">
              {labels[t.level]}
              {t.priority != null && " · 優先序 " + t.priority}
              <time>{gameDateText(t.date)}</time>
            </small>
            <strong>{title}</strong>
            {subject && <small>{subject}</small>}
            <div className="taskDates">
              {e?.end && (
                <div className="taskPair">
                  結果公布<time>{gameDateText(e.end)}</time>
                </div>
              )}
              <div className="taskPair">
                期限<span>{gameDateText(t.deadline) || "無指定期限"}</span>
              </div>
            </div>
            {t.actions.length ? (
              t.actions.map((value) => (
                <button
                  className="taskDecision"
                  key={value}
                  disabled={busy}
                  onClick={async () => {
                    set(true);
                    fail(false);
                    try {
                      await decide(t.id, value);
                    } catch {
                      fail(true);
                    } finally {
                      set(false);
                    }
                  }}
                >
                  {value === "已完成" ? "確認完成" : "拒絕"}
                </button>
              ))
            ) : (
              <small>
                {t.level === 1
                  ? "依時間列的緊急提示處理"
                  : e
                    ? "依選秀進度自動結案"
                    : "目前沒有可執行的操作"}
              </small>
            )}
            {link}
          </article>
        );
      })}
    </div>
  );
}

function Report({ r, latest }: { r: Weekly; latest: boolean }) {
  const expand = useDisclosure("report:" + r.end);
  return (
    <Disclosure className="panel" {...expand}>
      <summary>
        {latest ? "最新 · " : ""}第 {r.number} 週　{gameDateText(r.start)} ～{" "}
        {gameDateText(r.end)}
        {r.partial ? "（部分週期）" : ""}
      </summary>
      <Fields
        values={{
          期初現金: <Money value={r.opening} />,
          期末現金: <Money value={r.closing} />,
          實際收入: <Money value={r.income} />,
          實際支出: <Money value={r.expense} />,
          現金淨流量: <Money value={r.net} />,
          新增未付款: <Money value={r.unpaid} debt />,
        }}
      />
      {Object.entries({
        重要事項: r.events,
        管理活動: r.activities,
        後續提醒: r.followUp,
      }).map(([name, items]) =>
        items.length ? (
          <div key={name}>
            <h4>{name}</h4>
            {items.map((x, i) => (
              <p key={i}>{gameDateText(x)}</p>
            ))}
          </div>
        ) : null,
      )}
    </Disclosure>
  );
}
export function Reports({ v }: { v: View }) {
  const [limit, show] = useVisitState("limit", 24);
  return (
    <div className="planner">
      {v.reports.length ? (
        v.reports
          .slice(-limit)
          .reverse()
          .map((r, i) => <Report key={r.end} r={r} latest={!i} />)
      ) : (
        <Empty>週六結算後即可查看首份週報</Empty>
      )}
      {limit < v.reports.length && (
        <button onClick={() => show(limit + 24)}>顯示更多</button>
      )}
    </div>
  );
}
