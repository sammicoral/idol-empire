import { SortDirection } from "./SortDirection";
import { Disclosure, keepVisible } from "./Disclosure";
import { gameDateText } from "./format";
import { useVisitState, useDisclosure } from "./visit";
import { companySizes } from "../engine/companySize";
import {
  Summary,
  TraineeFilters,
  traineeRows,
  defaults,
  numeric,
} from "./Trainees";
import { activities } from "../engine/careers";
import { useMemo } from "react";
import {
  ChevronRight,
  Disc3,
  UserRound,
  Users,
  LayoutGrid,
  Table2,
} from "lucide-react";
import { compareGradeSteps, type Entry, type View } from "./view";
import { rank } from "../data/content/core";
import { normalize } from "./format";
import { pages, href, upcoming } from "./routes";
import { type Prefs, type Change } from "./preferences";
import { Empty, SearchBar } from "./Common";
const portraits: Record<string, string> = {};
export function Portrait({
  id,
  size = "card",
}: {
  id?: string | null;
  size?: "trial" | "screen" | "card" | "small";
}) {
  return (
    <span className={"avatar personPhoto " + size + "Photo"} data-photo={id}>
      {id && portraits[id] ? (
        <img alt="" src={portraits[id]} />
      ) : (
        <UserRound aria-label="人物照片佔位" />
      )}
    </span>
  );
}
export function Avatar({ item }: { item: Entry }) {
  if (item.kind === "公司") return null;
  if (item.kind !== "團體" && item.kind !== "作品")
    return <Portrait id={item.portrait} />;
  const Icon = item.kind === "團體" ? Users : Disc3;
  return (
    <span className="avatar">
      <Icon />
    </span>
  );
}
export function Hit({ year }: { year?: number }) {
  return year ? (
    <span
      className="hitStar"
      title={year + " 年度熱門歌曲"}
      role="img"
      aria-label={year + " 年度熱門歌曲"}
    >
      ★
    </span>
  ) : null;
}
export function Link({ v, id }: { v: View; id: string }) {
  const item = v.byId.get(id);
  return item ? (
    <a href={href(id)}>
      {item.name}
      <Hit year={item.hitYear} />
    </a>
  ) : (
    <>未有資料</>
  );
}
const collator = new Intl.Collator("zh-TW");
const keys = new WeakMap<Entry, string>();
function searchKey(e: Entry) {
  let key = keys.get(e);
  if (key === undefined) {
    key = normalize(e.name + " " + (e.keywords ?? ""));
    keys.set(e, key);
  }
  return key;
}
export function directoryRows(
  items: Entry[],
  query: string,
  filter: string,
  order: string,
) {
  const key = normalize(query);

  return items
    .filter(
      (e) =>
        (!filter || e.tag === filter) && (!key || searchKey(e).includes(key)),
    )
    .sort((a, b) =>
      order === "人氣等級"
        ? (b.grade ? rank(b.grade) : -1) - (a.grade ? rank(a.grade) : -1) ||
          compareGradeSteps(a, b)
        : order === "名稱"
          ? collator.compare(a.name, b.name)
          : order === "年齡"
            ? a.age! - b.age!
            : (order === "日期由新到舊" ? -1 : 1) *
              a.date.localeCompare(b.date),
    );
}
const size = 24;
function Pager({
  total,
  index,
  set,
}: {
  total: number;
  index: number;
  set: (n: number) => void;
}) {
  const count = Math.ceil(total / size);
  return count > 1 ? (
    <div className="pager">
      <button disabled={!index} onClick={() => set(index - 1)}>
        上一頁
      </button>
      {index + 1} / {count}
      <button disabled={index + 1 >= count} onClick={() => set(index + 1)}>
        下一頁
      </button>
    </div>
  ) : null;
}
export function Directory({
  v,
  page,
  prefs,
  change,
}: {
  v: View;
  page: string;
  prefs: Prefs;
  change: Change;
}) {
  const items = v.lists[page],
    history = page === "產業歷史";
  const key =
    page === "練習生"
      ? "trainees"
      : page === "個人藝人" || page === "藝人資料庫"
        ? "artists"
        : null;
  const disclosure = useDisclosure("filters");
  const [expanded, expand] = useVisitState("expandedTrainee", "");
  function skillsToggle(id: string) {
    return {
      open: expanded === id,
      toggle: (button: HTMLButtonElement) => {
        if (expanded && expanded !== id) keepVisible(button);
        expand(expanded === id ? "" : id);
      },
    };
  }
  const [table, mode] = useVisitState("table", history || page === "音樂作品"),
    [query, search] = useVisitState("query", ""),
    [tag, filter] = useVisitState("tag", ""),
    [order, sort] = useVisitState("order", history ? "日期由新到舊" : "名稱"),
    [index, set] = useVisitState("index", 0);
  const companies = page === "公司資料庫" || page === "競爭公司",
    groups = page === "團體資料庫";
  const groupList = groups || page === "旗下團體";
  const tabular = companies || (key ? prefs[key] : table);
  const [criteria, setCriteria] = useVisitState<Record<string, string>>(
    "criteria",
    {},
  );
  const retired =
    page === "藝人資料庫"
      ? v.lists.歷史陣容.filter((e) => e.tag === "已退役 Solo")
      : [];
  const selectable = groups
    ? [...items, ...v.lists.歷史陣容.filter((e) => e.kind === "團體")]
    : items;
  const fields: Record<string, (e: Entry) => string> = {
    團體性別: (e) => String(e.facts?.類型 ?? ""),
    公司: (e) => v.byId.get(e.company!)?.name ?? "",
    人氣等級: (e) => e.grade ?? "",
    活動狀態: (e) => String(e.facts?.活動狀態 ?? ""),
  };
  const [f, update] = useVisitState("f", defaults),
    [desc, reverse] = useVisitState("desc", true);
  const training = page === "練習生";
  const filtered = useMemo(
    () =>
      directoryRows(
        groups
          ? (criteria.活動狀態 === "已解散" ? selectable : items).filter((e) =>
              Object.entries(criteria).every(
                ([k, x]) => !x || fields[k](e) === x,
              ),
            )
          : tag === "已退役 Solo"
            ? retired
            : items,
        query,
        tag,
        training && numeric.includes(order) ? "名稱" : order,
      ),
    [criteria, groups, items, v, query, tag, order, training],
  );
  const result = training ? traineeRows(filtered, f, order, desc) : filtered,
    batch = result.slice(index * size, (index + 1) * size);
  const tags = companies
    ? companySizes
    : [...new Set([...selectable, ...retired].map((e) => e.tag))].sort();
  function row(e: Entry) {
    const role = tabular ? "cell" : undefined;
    if (training && !tabular)
      return (
        <>
          <span className="cardPortrait">
            <Avatar item={e} />
          </span>
          <Summary
            {...skillsToggle(e.id)}
            e={e}
            title={
              <span className="identity">
                <Link v={v} id={e.id} />
              </span>
            }
          />
        </>
      );
    const id = e.performer ?? e.group ?? e.company;
    return (
      <>
        <span role={role} className="identity">
          <Avatar item={e} />
          <Link v={v} id={e.id} />
          <GradeBadge item={e} />
        </span>
        {training ? (
          <Summary {...skillsToggle(e.id)} e={e} role={role} />
        ) : (
          <>
            <span role={role}>
              {history ? e.kind + " · " : ""}
              {e.tag}
              {e.age != null ? " · " + e.age + " 歲" : ""}
            </span>
            {!companies && (
              <span role={role}>{id && <Link v={v} id={id} />}</span>
            )}
            <span role={role}>{gameDateText(e.date)}</span>
          </>
        )}
      </>
    );
  }
  const category = (
    <select
      aria-label="篩選"
      value={tag}
      onChange={(e) => {
        filter(e.target.value);
        set(0);
      }}
    >
      <option value="">全部分類</option>
      {tags.map((t) => (
        <option key={t}>{t}</option>
      ))}
    </select>
  );
  if (!items.length)
    if (page === "歷史陣容" || page === "專輯與單曲")
      return <Empty>此存檔沒有這類歷史資料。</Empty>;
    else
      return (
        <Empty>
          目前沒有
          {page === "個人藝人"
            ? "已出道藝人"
            : page === "員工管理"
              ? "核心員工"
              : page}
          。
        </Empty>
      );
  return (
    <>
      <div className="filters">
        <SearchBar
          value={query}
          set={(s) => {
            search(s);
            set(0);
          }}
        />
        {training ? (
          <TraineeFilters
            items={items}
            f={f}
            set={(next) => {
              update(next);
              set(0);
            }}
          />
        ) : groups ? (
          <Disclosure {...disclosure} className="groupFilters">
            <summary>
              篩選條件（
              {Object.values(criteria).filter(Boolean).length + Number(!!tag)}）
            </summary>
            <div>
              {category}{" "}
              {Object.entries(fields).map(([k, get]) => (
                <select
                  key={k}
                  aria-label={k}
                  value={criteria[k] ?? ""}
                  onChange={(e) => {
                    setCriteria({ ...criteria, [k]: e.target.value });
                    set(0);
                  }}
                >
                  <option value="">全部{k}</option>
                  {(k === "團體性別"
                    ? ["男團", "女團", "混聲企劃"]
                    : k === "活動狀態"
                      ? activities
                      : [...new Set(selectable.map(get))].filter(Boolean)
                  ).map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              ))}
              <button
                onClick={() => {
                  filter("");
                  setCriteria({});
                  set(0);
                }}
              >
                清除篩選
              </button>
            </div>
          </Disclosure>
        ) : (
          category
        )}
        <select
          aria-label="排序"
          value={order}
          onChange={(e) => {
            sort(e.target.value);
            set(0);
          }}
        >
          {[
            "名稱",
            ...(items.some((e) => e.grade) ? ["人氣等級"] : []),
            "日期由新到舊",
            "日期由舊到新",
            ...(training ? numeric : items[0].age != null ? ["年齡"] : []),
          ].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        {training && numeric.includes(order) && (
          <SortDirection
            asc={!desc}
            label={desc ? "由高至低" : "由低至高"}
            onClick={() => {
              reverse(!desc);
              set(0);
            }}
          />
        )}
        {!companies && !groupList && (
          <div className="pair">
            {[LayoutGrid, Table2].map((Icon, i) => (
              <button
                key={i}
                aria-label={i ? "表格模式" : "卡片模式"}
                aria-pressed={tabular === !!i}
                onClick={() => (key ? change({ [key]: !!i }) : mode(!!i))}
              >
                <Icon />
              </button>
            ))}
          </div>
        )}
      </div>
      <p role="status">
        共 {result.length.toLocaleString("zh-TW")} 筆
        {history ? " · 依成立、出道及作品發行日期整理" : ""}
      </p>
      {!batch.length ? (
        <Empty>沒有符合條件的資料。</Empty>
      ) : groupList ? (
        <div className="panel groupList">
          {batch.map((e) => (
            <article className="entity groupItem" key={e.id}>
              <span className="identity">
                <Link id={e.id} v={v} />
                <GradeBadge item={e} />
                <ChevronRight size={17} aria-hidden />
              </span>
              {e.company && (
                <span className="groupCompany">
                  <Link id={e.company} v={v} />
                </span>
              )}
              <span className="groupMeta">
                {e.tag}
                <time>{gameDateText(e.date)}</time>
              </span>
            </article>
          ))}
        </div>
      ) : tabular ? (
        <div
          className={
            training ? "rows trainees" : companies ? "rows companies" : "rows"
          }
          role="table"
          aria-label={page}
        >
          <div className="line headings" role="row">
            {(training
              ? ["本名", "基本資料", "能力值"]
              : companies
                ? ["公司名稱", "分類", "成立日期"]
                : ["名稱", "分類", "關聯", "日期"]
            ).map((k) => (
              <span key={k} role="columnheader">
                {k}
              </span>
            ))}
          </div>
          {batch.map((e) => (
            <div role="row" key={e.id + e.date + e.tag} className="line">
              {row(e)}
            </div>
          ))}
        </div>
      ) : (
        <div className="tiles">
          {batch.map((e) => (
            <article
              key={e.id + e.date + e.tag}
              className={training ? "panel entity trainee" : "panel entity"}
            >
              {row(e)}
            </article>
          ))}
        </div>
      )}
      <Pager
        index={index}
        total={result.length}
        set={(n) => {
          set(n);
          window.scrollTo(0, 0);
        }}
      />
    </>
  );
}
export function GlobalSearch({ v }: { v: View }) {
  const [q, input] = useVisitState("q", ""),
    [index, set] = useVisitState("index", 0);
  const links = pages
    .filter((p) => !upcoming[p] && p !== "返回主選單")
    .map((name) => ({
      name: name === "人才招募" ? "招募中心" : name,
      id: name,
      kind: "功能",
    }));
  const key = normalize(q);
  const result = key
    ? [...links, ...v.search].filter((e) =>
        normalize(
          e.name + " " + ("keywords" in e ? (e.keywords ?? "") : ""),
        ).includes(key),
      )
    : links;
  return (
    <>
      <SearchBar
        value={q}
        set={(s) => {
          input(s);
          set(0);
        }}
        label="搜尋公司、藝人、團體、作品或功能"
      />
      <p>{key ? "找到 " + result.length + " 筆" : "已開放功能"}</p>
      <div className="panel results">
        {result.slice(index * size, (index + 1) * size).map((e) => (
          <a key={e.id} href={href(e.id)}>
            <span>
              {e.name}
              <GradeBadge item={v.byId.get(e.id)} />
            </span>
            <Hit year={v.byId.get(e.id)?.hitYear} />
            <small>{e.kind}</small>
          </a>
        ))}
      </div>
      <Pager
        index={index}
        set={(n) => {
          set(n);
          window.scrollTo(0, 0);
        }}
        total={result.length}
      />
    </>
  );
}

export function GradeBadge({ item }: { item?: Entry }) {
  if (!item?.grade) return null;
  const label =
    (item.kind === "團體" ? "團體" : "Solo") + "人氣等級 " + item.grade;
  return (
    <b
      className="grade"
      data-star={item.grade.startsWith("S")}
      aria-label={label}
      title={label}
    >
      {item.grade}
    </b>
  );
}
