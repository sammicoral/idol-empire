import { useState } from "react";
import {
  sizes,
  genders,
  regions,
  focuses,
  type Options,
} from "../engine/recruitment";
import { Modal } from "./Common";
import { href } from "./routes";
import { amount } from "./format";
import type { View } from "./view";

export function Recruitment({
  v,
  submit,
  busy,
}: {
  v: View;
  submit: (options: Options) => Promise<void>;
  busy: boolean;
}) {
  const [options, set] = useState<Options>({
    size: "小型",
    region: "國內",
    gender: "不限",
    focus: "不限",
  });
  const [planning, plan] = useState(false);
  const [confirm, ask] = useState(false);
  const [notice, say] = useState("");
  const { events, preview } = v.recruitment;
  const active = events.find((e) => !e.candidates);
  const reports = events.filter((e) => e.candidates);
  const pending = v.tasks.filter(
    (t) => t.id.startsWith("audition:") && t.status === "待處理",
  );
  const q = preview(options),
    rule = sizes[options.size];
  function select(
    key: keyof Options,
    label: string,
    choices: readonly string[],
  ) {
    return (
      <label>
        {label}
        <select
          value={options[key]}
          onChange={(e) => set({ ...options, [key]: e.target.value })}
        >
          {choices.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </label>
    );
  }
  async function start() {
    ask(false);
    try {
      await submit(options);
      plan(false);
      say("已扣款，選秀行程已登記。");
    } catch {
      say("未能開始選秀，請確認存檔及資金狀態。");
    }
  }
  return (
    <section className="recruit">
      <h3>招募中心</h3>
      <div className="channels">
        <button
          className="auditionCTA"
          disabled={!!active || busy}
          aria-expanded={planning}
          onClick={() => {
            plan(!planning);
            say("");
          }}
        >
          公開選秀
        </button>
        {["星探發掘", "自主報名", "自由練習生市場"].map((x) => (
          <button disabled key={x}>
            {x}
            <small>尚未開放</small>
          </button>
        ))}
      </div>
      {notice && <p role="status">{notice}</p>}
      {active && (
        <section className="panel">
          <small>
            進行中 · {active.gender === "不限" ? "性別不限" : active.gender} ·
            方向{active.focus}
          </small>
          <h3>{active.name}</h3>
          <p>
            {active.start} 開始 · {active.due} 交付報告
          </p>
          <a href={href("行事曆")}>查看行事曆</a>
        </section>
      )}
      {planning && !active && (
        <section className="panel">
          <h3>規劃公開選秀</h3>
          <div className="channels">
            {select("region", "原居住地區", regions)}
            {select("size", "活動規模", Object.keys(sizes))}
            {select("gender", "招募性別", genders)}
            {select("focus", "招募方向", focuses)}
          </div>
          <h4>{q.name}</h4>
          <p>
            {v.date} 開始 · 7 日後於 {q.due} 交付報告
          </p>
          <p>
            預計 {rule.min}–{rule.max} 位候選人 · 後續評估期 {rule.evaluation}{" "}
            日
          </p>
          <p>
            年度剩餘 {q.remaining} / {rule.annual}
            {options.size !== "大型" &&
              " · 本季剩餘 " + (q.seasonal ? 0 : 1) + " / 1"}
          </p>
          <p>可用資金 {amount(v.cash ?? 0)}</p>
          {q.error && <p role="alert">{q.error}</p>}
          <button
            className="auditionCTA"
            disabled={busy || !!q.error}
            onClick={() => ask(true)}
          >
            舉辦選秀 · {amount(q.fee)}
          </button>
          {confirm && (
            <Modal title="確認舉辦公開選秀" close={() => ask(false)}>
              <p>{q.name}</p>
              <p>
                確認後立即扣除 {amount(q.fee)}，於 {q.due} 提供候選人報告。
              </p>
              <button disabled={busy || !!q.error} onClick={start}>
                確認扣款
              </button>
              <button onClick={() => ask(false)}>取消</button>
            </Modal>
          )}
        </section>
      )}
      {pending.length > 0 && (
        <section className="panel">
          <h3>待辦事項</h3>
          {pending.map((t) => (
            <p key={t.id}>{t.title}</p>
          ))}
          <a href={href("待辦事項")}>管理待辦事項</a>
        </section>
      )}
      <h3>招募歷史</h3>
      {!reports.length && <p>目前尚無選秀報告。</p>}
      {reports.map((e) => (
        <details className="panel" key={e.id}>
          <summary>
            {e.name} · {e.candidates!.length} 人
          </summary>
          <p>
            {e.start} 開始 · {e.due} 報告 · {amount(e.fee)}
          </p>
          <p>
            性別 {e.gender} · 方向 {e.focus} · 待評估
          </p>
          {e.candidates!.map((t) => (
            <details className="applicant" key={t.id}>
              <summary>
                {t.name} · {t.gender} · {t.age} 歲
              </summary>
              <p>出生日期　{t.birth}</p>
              <p>國籍　{t.nationality}</p>
              <p>原居住地　{t.residence}</p>
              <p>外貌　{t.appearance}</p>
            </details>
          ))}
        </details>
      ))}
    </section>
  );
}
