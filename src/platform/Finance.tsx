import { useState } from "react";
import type { View } from "./view";
import { Fields, Money, Empty } from "./Common";
import { categories } from "../engine/finance";
import { href } from "./routes";
type Props = { v: View };
export function Outlook({ v }: Props) {
  const f = v.finance;
  return (
    <div className="outlook">
      每月基本成本估計 <Money value={f.monthly} /> ·{" "}
      {f.runway === null ? (
        "無固定支出"
      ) : (
        <>
          預估續航 {Math.floor(f.runway * 10) / 10} 個月 ·{" "}
          <strong className={f.runway < 3 ? "loss" : ""}>{f.warning}</strong>
        </>
      )}
      {f.outstanding > 0 && (
        <div className="loss">
          已到期未付款 <Money value={f.outstanding} debt />
        </div>
      )}
    </div>
  );
}
export function Finance({ v }: Props) {
  const f = v.finance,
    { income, expense } = f.current;
  const paid = f.rows.filter(
    (x) => x.date.startsWith(v.date.slice(0, 7)) && x.status === "已支付",
  );
  return (
    <div className="books">
      <section className="panel">
        <h3>{v.date.slice(0, 7)}　現金概況</h3>
        <Fields
          values={{
            初始資金: <Money value={v.initial} />,
            可用資金: <Money value={v.cash} />,
            本月收入: <Money value={income} />,
            本月實際支出: <Money value={expense} />,
            本月淨流量: <Money value={income - expense} />,
            公司債務: <Money value={v.debt} debt />,
            未付款項: <Money value={f.outstanding} debt />,
          }}
        />
        <Outlook v={v} />
        <p>
          續航按目前現金及基本成本估算，未計收入、欠款及專案。點選金額可查看完整韓元。
        </p>
        <a href={href("收入及支出")}>查看交易紀錄 →</a>
      </section>
      <section className="panel">
        <h3>本月已付支出</h3>
        {categories.map((category) => {
          const items = new Map<string, number>();
          let sum = 0;
          for (const x of paid)
            if (x.category === category) {
              sum += x.amount;
              items.set(x.item, (items.get(x.item) ?? 0) + x.amount);
            }
          return (
            <details key={category}>
              <summary>
                {category} · {expense ? ((sum / expense) * 100).toFixed(1) : 0}%
              </summary>
              {items.size ? (
                <Fields
                  values={Object.fromEntries(
                    [...items].map(([name, n]) => [name, <Money value={n} />]),
                  )}
                />
              ) : (
                <Empty>本月無此類支出</Empty>
              )}
            </details>
          );
        })}
      </section>
      <section className="panel">
        <h3>近期預計支出</h3>
        {f.upcoming.length ? (
          f.upcoming.map((x) => (
            <div className="bookLine" key={x.name}>
              <span>
                {x.date}　{x.name}
              </span>
              <Money value={x.amount} />
            </div>
          ))
        ) : (
          <Empty>近期無已知支出</Empty>
        )}
        <p>按現有人員與資源估算，實際費用可能變動。</p>
      </section>
      <section className="panel">
        <h3>月度財務歷史</h3>
        {Object.keys(f.history).length === 1 && <Empty>尚無已結算月份</Empty>}
        {Object.entries(f.history)
          .reverse()
          .slice(1)
          .map(([m, x]) => (
            <details key={m}>
              <summary>
                {m} · 淨流量 <Money value={x.income - x.expense} />
              </summary>
              <Fields
                values={{
                  收入: <Money value={x.income} />,
                  支出: <Money value={x.expense} />,
                }}
              />
            </details>
          ))}
      </section>
    </div>
  );
}
export function Transactions({ v }: Props) {
  const [month, setMonth] = useState(""),
    [direction, setDirection] = useState(""),
    [category, setCategory] = useState(""),
    [limit, setLimit] = useState(24);
  const rows = v.finance.rows.filter(
    (x) =>
      x.date.startsWith(month) &&
      (!direction || direction === x.direction) &&
      (!category || category === x.category),
  );
  function filter(label: string, values: string[], set: (s: string) => void) {
    return (
      <select
        aria-label={label}
        onChange={(e) => {
          set(e.target.value);
          setLimit(24);
        }}
      >
        <option value="">全部{label}</option>
        {values.map((x) => (
          <option key={x}>{x}</option>
        ))}
      </select>
    );
  }
  return (
    <div className="books">
      <section className="panel">
        <h3>財務交易紀錄</h3>
        <div className="bookFilters">
          {filter("月份", Object.keys(v.finance.history).reverse(), setMonth)}
          {filter("方向", ["收入", "支出"], setDirection)}
          {filter("分類", [...categories, "營業收入"], setCategory)}
        </div>
        {!rows.length && <Empty>目前沒有符合條件的紀錄</Empty>}
        {rows.slice(0, limit).map((x) => (
          <div className="bookLine" key={x.id}>
            <span>
              {x.memo}
              {x.item === "核心員工薪資" && v.byId.has(x.refs[0])
                ? " · " + v.byId.get(x.refs[0])!.name
                : ""}
              <br />
              <small>
                {x.date} · {x.category} · {x.direction} · {x.status}
                {x.due && "（當日到期，未扣款）"}
              </small>
            </span>
            <Money value={x.amount} debt={!!x.due} />
          </div>
        ))}
        {rows.length > limit && (
          <button onClick={() => setLimit(limit + 24)}>顯示更多</button>
        )}
      </section>
    </div>
  );
}
