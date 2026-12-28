import { ChevronDown } from "lucide-react";
import { Disclosure } from "./Disclosure";
import { useDisclosure } from "./visit";

import { skillLabels } from "../data/content/core";
import type { Entry } from "./view";
export const defaults = {
  性別: "",
  國籍: "",
  最低年齡: "",
  最高年齡: "",
  最短月數: "",
  最長月數: "",
};
type Filters = typeof defaults;
export const numeric = ["年齡", "練習年資", ...skillLabels, "綜合實力"];
export function traineeRows(
  items: Entry[],
  f: Filters,
  order: string,
  desc: boolean,
) {
  function between(n: number | undefined, min: string, max: string) {
    return (
      (!min && !max) ||
      (n != null && (!min || n >= +min) && (!max || n <= +max))
    );
  }
  const rows = items.filter(
    (e) =>
      (!f.性別 || e.facts?.性別 === f.性別) &&
      (!f.國籍 || e.nationality === f.國籍) &&
      between(e.age, f.最低年齡, f.最高年齡) &&
      between(e.trainingMonths, f.最短月數, f.最長月數),
  );
  function value(e: Entry) {
    return order === "年齡"
      ? e.age
      : order === "練習年資"
        ? e.trainingMonths
        : order === "綜合實力"
          ? e.average
          : order === "外貌"
            ? e.actualLooks
            : e.skills?.[order];
  }
  if (numeric.includes(order))
    rows.sort((a, b) => {
      const x = value(a),
        y = value(b);
      return x == null || y == null
        ? Number(x == null) - Number(y == null)
        : (+x - +y) * (desc ? -1 : 1);
    });
  else if (order === "人氣等級" ? !desc : desc) rows.reverse();
  return rows;
}
export function TraineeFilters({
  items,
  f,
  set,
}: {
  items: Entry[];
  f: Filters;
  set: (f: Filters) => void;
}) {
  const disclosure = useDisclosure("filters");
  return (
    <Disclosure {...disclosure} className="traineeFilters">
      <summary>篩選 · 性別、國籍、年齡及年資</summary>
      <div>
        {(["性別", "國籍"] as const).map((k) => (
          <label key={k}>
            {k}
            <select
              value={f[k]}
              onChange={(e) => set({ ...f, [k]: e.target.value })}
            >
              <option value="">全部</option>
              {[
                ...new Set(
                  items
                    .map((i) => (k === "性別" ? i.facts?.性別 : i.nationality))
                    .filter(Boolean),
                ),
              ].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
        ))}
        {(["最低年齡", "最高年齡", "最短月數", "最長月數"] as const).map(
          (k) => (
            <label key={k}>
              {k}
              <input
                type="number"
                inputMode="numeric"
                min="0"
                value={f[k]}
                onChange={(e) => set({ ...f, [k]: e.target.value })}
              />
            </label>
          ),
        )}
        <button onClick={() => set(defaults)}>清除條件</button>
      </div>
    </Disclosure>
  );
}

export function Summary({
  open,
  toggle,
  e,
  title,
}: {
  open: boolean;
  toggle: (button: HTMLButtonElement) => void;
  title?: React.ReactNode;
  e: Entry;
}) {
  return (
    <>
      <span>
        {title}
        {[e.facts?.性別, e.age + " 歲", e.facts?.背景]
          .filter(Boolean)
          .join(" · ")}
        <br />
        練習{" "}
        {e.trainingMonths == null ? "未有資料" : e.trainingMonths + " 個月"}
      </span>
      <div className="skillToggle">
        <button
          aria-expanded={open}
          onClick={(event) => toggle(event.currentTarget)}
        >
          能力值 <ChevronDown size={18} aria-hidden />
        </button>
        {open && (
          <>
            <span className="skillGrid">
              {e.skills
                ? Object.keys(e.skills).map((k) => (
                    <span key={k}>
                      {k}{" "}
                      <b>
                        {k === "外貌"
                          ? (e.appearanceText ?? e.skills![k])
                          : e.skills![k]}
                      </b>
                    </span>
                  ))
                : "此存檔沒有能力資料"}
            </span>
            <span className="total">
              綜合實力 <b>{e.average?.toFixed(1) ?? "—"}</b>
            </span>
          </>
        )}
      </div>
    </>
  );
}
