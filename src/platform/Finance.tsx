import { Disclosure } from "./Disclosure";
import { gameDateText } from "./format";
import { useDisclosure, useVisitState } from "./visit";
import type { ReactNode } from "react";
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
            <BookDetails key={category} id={category}>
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
            </BookDetails>
          );
        })}
      </section>
      <section className="panel">
        <h3>近期預計支出</h3>
        {f.upcoming.length ? (
          f.upcoming.map((x) => (
            <div className="bookLine" key={x.name}>
              <span>
                {gameDateText(x.date)}　{x.name}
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
        <History entries={Object.values(f.history).slice(0, -1)} />
      </section>
      <section className="panel">
        <h3>年度財務歷史（本年至今）</h3>
        <History entries={Object.values(f.years)} />
      </section>
    </div>
  );
}
function BookDetails({ id, children }: { id: string; children: ReactNode }) {
  const disclosure = useDisclosure("finance:" + id);
  return <Disclosure {...disclosure}>{children}</Disclosure>;
}
function History({ entries }: { entries: View["finance"]["current"][] }) {
  return entries.reverse().map((x) => (
    <BookDetails id={x.month} key={x.month}>
      <summary>
        {x.month} · 淨流量 <Money value={x.net} />
      </summary>
      <Fields
        values={{
          期初現金: <Money value={x.opening} />,
          期末現金: <Money value={x.closing} />,
          收入: <Money value={x.income} />,
          支出: <Money value={x.expense} />,
          ...Object.fromEntries(
            Object.entries(x.byCategory).map(([name, n]) => [
              name,
              <Money value={n} />,
            ]),
          ),
          新增未付款: <Money value={x.unpaid} debt />,
          新增待核資: <Money value={x.pending} debt />,
        }}
      />
    </BookDetails>
  ));
}
export function Transactions({ v }: Props) {
  const [selected, setMonth] = useVisitState("month", ""),
    [direction, setDirection] = useVisitState("direction", ""),
    [category, setCategory] = useVisitState("category", ""),
    [limit, setLimit] = useVisitState("limit", 24);
  const [olderLimit, setOlderLimit] = useVisitState("olderLimit", 24);
  const months = [...new Set(v.finance.rows.map((x) => x.date.slice(0, 7)))];
  const month = months.includes(selected) ? selected : "";
  const rows = v.finance.rows.filter(
    (x) =>
      x.date.startsWith(month) &&
      (!direction || direction === x.direction) &&
      (!category || category === x.category),
  );
  function filter(
    label: string,
    value: string,
    values: string[],
    set: (s: string) => void,
  ) {
    return (
      <select
        aria-label={label}
        value={value}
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
        <p>交易明細保留最近12個月，含起始月及當月，最多顯示 13 個月份。</p>
        <div className="bookFilters">
          {filter("月份", month, months, setMonth)}
          {filter("方向", direction, ["收入", "支出"], setDirection)}
          {filter("分類", category, [...categories, "營業收入"], setCategory)}
        </div>
        {!rows.length && <Empty>目前沒有符合條件的紀錄</Empty>}
        <Lines
          rows={rows}
          v={v}
          limit={limit}
          more={() => setLimit(limit + 24)}
        />
      </section>
      {v.finance.olderDue.length > 0 && (
        <section className="panel">
          <h3>早期未清償款項</h3>
          <Lines
            rows={v.finance.olderDue}
            v={v}
            limit={olderLimit}
            more={() => setOlderLimit(olderLimit + 24)}
          />
        </section>
      )}
    </div>
  );
}
function Lines({
  rows,
  v,
  limit,
  more,
}: Props & { rows: View["finance"]["rows"]; limit: number; more: () => void }) {
  return (
    <>
      {" "}
      {rows.slice(0, limit).map((x) => (
        <div className="bookLine" key={x.id}>
          <span>
            {gameDateText(x.memo)}
            {x.item === "核心員工薪資" && v.byId.has(x.refs[0])
              ? " · " + v.byId.get(x.refs[0])!.name
              : ""}
            <br />
            <small>
              {gameDateText(x.date)} · {x.category} · {x.direction} · {x.status}
              {x.due && "（當日到期，未扣款）"}
            </small>
          </span>
          <Money value={x.amount} debt={!!x.due} />
        </div>
      ))}
      {rows.length > limit && <button onClick={more}>顯示更多</button>}
    </>
  );
}
