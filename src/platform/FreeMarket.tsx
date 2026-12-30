import { useState } from "react";
import { skills } from "../engine/audition";
import { midpoint, type Market } from "../engine/market";
import type { Input } from "../engine/intake";
import type { View } from "./view";
import { gameDateText as date } from "./format";
import { Portrait } from "./Directory";
import { Disclosure } from "./Disclosure";
import { SortDirection } from "./SortDirection";
import { useVisitState } from "./visit";
import "./freeMarket.css";

type Row = View["intake"]["market"][number];
const numeric: Record<string, (x: Row) => number> = {
  年齡: (x) => x.age,
  外貌: (x) => x.appearance,
  綜合實力: (x) => x.overall,
  練習月數: (x) => x.months,
  身高: (x) => x.height ?? Number.NaN,
};
skills
  .slice(0, 5)
  .forEach((k, i) => (numeric[k] = (x) => midpoint(x.estimates[i])));
const labels: Record<string, (x: Row) => string[]> = {
  性別: (x) => [x.gender],
  國籍: (x) => [x.nationality],
  現居地: (x) => [x.residence],
  曾受訓公司: (x) => x.history.map((p) => p.name),
  離開原因: (x) => x.history.map((p) => p.reason),
};
export function FreeMarket({
  v,
  busy,
  act,
}: {
  v: View;
  busy: boolean;
  act: (a: Input) => Promise<void>;
}) {
  const { market, marketAuto: auto, manager } = v.intake;
  const [filters, set] = useVisitState<Record<string, string>>(
    "marketFilters",
    {},
  );
  const [sort, order] = useVisitState("marketSort", "最近離社日期"),
    [asc, toggle] = useVisitState("marketAsc", false);
  const [batch, select] = useState<string[]>([]);
  const value = (key: string) => filters[key] ?? "";
  const field = (k: string) => ({
    value: value(k),
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      set({ ...filters, [k]: e.target.value }),
  });
  const list = market
    .filter(
      (x) =>
        x.name.includes(value("姓名").trim()) &&
        Object.entries(labels).every(
          ([k, f]) => !value(k) || f(x).includes(value(k)),
        ) &&
        Object.entries(numeric).every(
          ([k, f]) =>
            (!value(k) || f(x) >= +value(k)) &&
            (!value(k + "上限") || f(x) <= +value(k + "上限")),
        ),
    )
    .sort((a, b) => {
      if (sort === "身高" && (a.height == null || b.height == null))
        return Number(a.height == null) - Number(b.height == null);
      return (
        (asc ? 1 : -1) *
        (sort === "姓名"
          ? a.name.localeCompare(b.name, "zh-TW")
          : sort === "最近離社日期"
            ? a.last.end.localeCompare(b.last.end)
            : numeric[sort](a) - numeric[sort](b))
      );
    });
  const available = list.filter((x) => x.eligible).map((x) => x.id),
    ids = available.filter((x) => batch.includes(x));
  const invite = async (ids: string[]) => {
    await act({ op: "market", ids });
    select([]);
  };
  const configure = (value: Market["auto"]) => act({ op: "marketAuto", value });
  return (
    <section className="freeMarket">
      <Disclosure className="autoInvite">
        <summary>
          部門自動邀請 <b>{auto && manager ? "開啟" : "關閉"}</b>
        </summary>
        {!manager && <p>需新人培育部門主管</p>}
        <label>
          <input
            type="checkbox"
            checked={!!auto}
            disabled={busy || (!manager && !auto)}
            onChange={(e) =>
              configure(
                e.target.checked ? { gender: "不限", minimum: 65 } : undefined,
              )
            }
          />
          每週日依預估綜合實力邀請並安排部門試鏡
        </label>
        {auto && manager && (
          <div className="channels">
            <select
              aria-label="自動邀約性別"
              disabled={busy}
              value={auto.gender}
              onChange={(e) =>
                configure({
                  ...auto,
                  gender: e.target.value as typeof auto.gender,
                })
              }
            >
              {["不限", "男", "女"].map((g) => (
                <option key={g}>{g}</option>
              ))}
            </select>
            <select
              aria-label="自動邀約最低綜合實力"
              disabled={busy}
              value={auto.minimum}
              onChange={(e) => configure({ ...auto, minimum: +e.target.value })}
            >
              {Array.from({ length: 101 }, (_, n) => (
                <option key={n} value={n}>
                  {n} 分以上
                </option>
              ))}
            </select>
          </div>
        )}
      </Disclosure>
      <input
        type="search"
        placeholder="搜尋姓名"
        aria-label="搜尋姓名"
        {...field("姓名")}
      />
      <Disclosure>
        <summary>
          篩選 · {list.length} / {market.length} 位
        </summary>
        {Object.entries(labels).map(([k, f]) => (
          <label key={k}>
            {k}
            <select {...field(k)}>
              <option value="">不限</option>
              {[...new Set(market.flatMap(f))].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
        ))}
        {Object.keys(numeric).map((k) => (
          <div className="bounds" key={k}>
            {k}
            <input
              type="number"
              aria-label={k + "下限"}
              placeholder="最低"
              {...field(k)}
            />
            <input
              type="number"
              aria-label={k + "上限"}
              placeholder="最高"
              {...field(k + "上限")}
            />
          </div>
        ))}
        <button onClick={() => set({})}>清除篩選</button>
      </Disclosure>
      <div className="leadSort">
        <select
          aria-label="市場排序"
          value={sort}
          onChange={(e) => order(e.target.value)}
        >
          {["最近離社日期", "姓名", ...Object.keys(numeric)].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <SortDirection asc={asc} onClick={() => toggle(!asc)} />
      </div>
      <div className="channels">
        <label className="leadCheck">
          <input
            type="checkbox"
            disabled={!available.length || busy}
            checked={!!ids.length && ids.length === available.length}
            ref={(el) => {
              if (el)
                el.indeterminate =
                  !!ids.length && ids.length < available.length;
            }}
            onChange={(e) => select(e.target.checked ? available : [])}
          />
          全選
        </label>
        <button
          className="auditionCTA"
          disabled={busy || !ids.length}
          onClick={() => invite(ids)}
        >
          邀請試鏡（{ids.length}）
        </button>
      </div>
      {!list.length && <p>目前沒有符合條件的人才</p>}
      <div>
        {list.map((x) => (
          <article className="panel" key={x.id} data-disclosure-row="">
            <Disclosure>
              <summary>
                <span className="candidateBio">
                  <Portrait id={"portrait:" + x.id} size="screen" />
                  <span>
                    <b>{x.name}</b>
                    {x.gender} · {x.age} 歲 · {x.nationality}
                    <br />
                    外貌 {x.appearance}
                  </span>
                </span>
                <span className="leadData">
                  <span>累計練習</span>
                  <b>{x.months} 個月</b>
                  <span>綜合實力預估</span>
                  <b>{x.overall.toFixed(1)}</b>
                  <span>前公司</span>
                  <b>{x.last.name}</b>
                  <span>最近離社</span>
                  <b>{date(x.last.end)}</b>
                  <span>離開原因</span>
                  <b>{x.last.reason}</b>
                </span>
              </summary>
              <p>
                現居地 {x.residence}
                {x.body &&
                  ` · ${x.gender === "男" ? "身高" : "身材"} ${x.body}`}
              </p>
              <div className="leadData">
                {Object.entries(x.estimates).map(([i, r]) => (
                  <span className="leadDatum" key={i}>
                    <span>{skills[+i]}預估</span>
                    <b>{r.join("–")}</b>
                  </span>
                ))}
              </div>
              <h4>正式培訓履歷</h4>
              {x.history.map((p) => (
                <p key={p.start}>
                  <b>{p.name}</b> · {p.months} 個月
                  <br />
                  {date(p.start)} 至 {date(p.end)}
                  <br />
                  {p.reason}
                </p>
              ))}
            </Disclosure>
            {x.eligible ? (
              <div className="channels">
                <label className="leadCheck">
                  <input
                    type="checkbox"
                    aria-label={"選取 " + x.name}
                    checked={ids.includes(x.id)}
                    onChange={(e) =>
                      select(
                        e.target.checked
                          ? [...ids, x.id]
                          : ids.filter((i) => i !== x.id),
                      )
                    }
                  />
                  選取
                </label>
                <button disabled={busy} onClick={() => invite([x.id])}>
                  邀請試鏡
                </button>
              </div>
            ) : (
              <small>
                {x.cool && x.cool > v.date
                  ? date(x.cool) + " 起可再邀請"
                  : "招募進行中"}
              </small>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}
