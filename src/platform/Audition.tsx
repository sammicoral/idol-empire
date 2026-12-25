import { useVisitState } from "./visit";
import { useState } from "react";
import { UserRound } from "lucide-react";
import { actions, skills, type Command } from "../engine/audition";
import type { View } from "./view";
import { Modal } from "./Common";
import { href } from "./routes";
import { amount } from "./format";
type Event = View["recruitment"]["events"][number];
type Applicant = NonNullable<Event["candidates"]>[number];
export type Control = {
  busy: boolean;
  send: (key: string, c: Command) => Promise<void>;
};
type Props = Control & { e: Event };
export const link = (id: string) => href("人才招募/" + id);
function Bio({ t }: { t: Applicant }) {
  return (
    <>
      <UserRound size={24} aria-label="人物照片佔位" data-photo={t.portrait} />{" "}
      <b>{t.name}</b> · {t.gender} · {t.age} 歲 · {t.nationality} · 外貌{" "}
      {t.appearance}
    </>
  );
}
function Details({ t, e }: { t: Applicant; e: Event }) {
  const a = t.record;
  return (
    <>
      <p>
        出生日期　{t.birth}
        <br />
        出生地／成長地　{t.born}／{t.raised}
        <br />
        原居住地　{t.residence}
      </p>
      {a?.overall && (
        <p>
          預估綜合實力 {a.overall.join("–")}
          {a.focus && " · 預估" + e.focus + " " + a.focus.join("–")}
        </p>
      )}
      {a && (a.pass !== undefined || e.active === t.id) && (
        <>
          <h4>試鏡紀錄 · 外貌 {t.appearance}</h4>
          {skills.map((s, i) => (
            <p key={s}>
              {s}　{a.estimates[i]?.join("–") ?? "未知"} · 潛力{" "}
              {a.grades[i] ?? "未知"}
            </p>
          ))}
          {Object.entries(a.log).map(([key, value]) => (
            <p key={key}>
              <b>{key}</b>　{value}
            </p>
          ))}
          {a.insight && <p>人才洞察 · {a.insight}</p>}
          {a.offer && (
            <p>
              {a.offer.sent} 邀約 · {a.offer.due} {a.offer.reply ?? "預定回覆"}
            </p>
          )}
        </>
      )}
    </>
  );
}
function Trial({ e, busy, send }: Props) {
  const list = e.candidates!,
    t = list.find((t) => t.id === e.active)!,
    a = t.record!;
  const [tab, set] = useState<keyof typeof actions>("提問");
  const run = (c: Command) => send(e.id, c);
  return (
    <Modal locked close={() => {}} title="正式試鏡">
      <section className="recruit">
        <small>
          {e.name} · 第{" "}
          {list.filter((x) => x.record?.pass !== undefined).length + 1} /{" "}
          {list.length} 位
        </small>
        <Bio t={t} />
        <Details t={t} e={e} />
        <div className="channels">
          {(Object.keys(actions) as (keyof typeof actions)[])
            .filter(
              (k) =>
                k !== "徵詢意見" ||
                a.available.some((x) => actions[k].includes(x)) ||
                actions[k].some((x) => a.log[x]),
            )
            .map((k) => (
              <button
                key={k}
                className={tab === k ? "auditionCTA" : ""}
                onClick={() => set(k)}
              >
                {k}
              </button>
            ))}
        </div>
        {tab === "觀察" && (
          <small>請先提問或表演。個人魅力需表演，失誤反應需發生失誤。</small>
        )}
        <div className="channels">
          {actions[tab].map((k) => (
            <button
              key={k}
              disabled={busy || !a.available.includes(k)}
              onClick={() => run({ type: "act", action: k })}
            >
              {k}
              {a.retry === k ? " · 重新表演" : a.log[k] ? " ✓" : ""}
            </button>
          ))}
        </div>
        <small>決定後不可重新試鏡</small>
        <div className="channels">
          {[true, false].map((pass) => (
            <button
              className={pass ? "auditionCTA" : ""}
              key={String(pass)}
              disabled={busy}
              onClick={() => run({ type: "decide", pass })}
            >
              {pass ? "通過試鏡" : "未通過試鏡"}
            </button>
          ))}
        </div>
      </section>
    </Modal>
  );
}
export function Prompt({ v, ...control }: Control & { v: View }) {
  const e = v.recruitment.events.find((x) => x.popup || x.active);
  if (!e) return null;
  if (e.active) return <Trial e={e} {...control} />;
  async function dismiss(open: boolean) {
    await control.send(e!.id, { type: "dismiss" });
    if (open) location.hash = link(e!.id);
  }
  return (
    <Modal locked close={() => {}} title={e.popup!}>
      <section className="recruit">
        <h3>{e.name}</h3>
        <p>正式候選人 {e.candidates!.length} 位</p>
        {e.result && <Report e={e} {...control} preview />}
        <div className="channels">
          <button
            className="auditionCTA"
            disabled={control.busy}
            onClick={() => dismiss(true)}
          >
            {e.result ? "查看試鏡結果" : "查看候選人報告"}
          </button>
          <button disabled={control.busy} onClick={() => dismiss(false)}>
            稍後處理
          </button>
        </div>
      </section>
    </Modal>
  );
}
const midpoint = (r?: number[]) => (r ? (r[0] + r[1]) / 2 : -1);
export function Report({
  e,
  busy,
  send,
  preview,
}: Props & { preview?: boolean }) {
  const [sort, order] = useVisitState("reportSort", "預估綜合實力"),
    [asc, flip] = useVisitState("reportAsc", false);
  const [chosen, select] = useState<string[]>([]),
    [accompany, set] = useState(false);
  const [limit, more] = useVisitState("reportLimit", 12);
  const [pay, change] = useState(500000);
  const allowance = e.allowance ?? pay;
  const list = e.candidates ?? [],
    left = list.filter((t) => t.record?.pass === undefined);
  const plan = !e.end && !e.legacy,
    invite = e.result && !e.closed && !preview;
  const score = (t: Applicant) =>
    sort === "年齡"
      ? t.age
      : sort === "外貌"
        ? t.appearance
        : sort === "預估綜合實力"
          ? (t.record?.sortMid ?? -1)
          : midpoint(t.record?.focus);
  const sorted = [...list].sort(
    (a, b) => (asc ? 1 : -1) * (score(a) - score(b)),
  );
  async function run(c: Command) {
    await send(e.id, c);
    select([]);
  }
  const start = (personal: string[]) =>
    run({ type: "plan", personal, accompany });
  function row(t: Applicant) {
    const a = t.record,
      waiting = invite && a?.pass && !a.offer && !a.waived;
    return (
      <div className="applicant" key={t.id}>
        <details>
          <summary>
            <Bio t={t} />
            <small>
              {a
                ? a.pass === undefined
                  ? e.active === t.id
                    ? "試鏡中"
                    : "尚未試鏡"
                  : a.pass
                    ? "通過試鏡"
                    : "未通過試鏡"
                : "舊版報告"}
              {a?.overall && " · 預估綜合實力 " + a.overall.join("–")}
              {a?.willingness &&
                " · 簽約意願 " + a.willingness[allowance / 500000]}
              {a?.waived
                ? " · 已放棄"
                : a?.offer
                  ? " · " + (a.offer.reply ?? "待回覆")
                  : ""}
            </small>
          </summary>
          <Details t={t} e={e} />
        </details>
        {(plan || waiting) && (
          <label>
            <input
              type="checkbox"
              disabled={busy}
              checked={chosen.includes(t.id)}
              onChange={(x) =>
                select(
                  x.target.checked
                    ? [...chosen, t.id]
                    : chosen.filter((i) => i !== t.id),
                )
              }
            />
            {plan ? "親自試鏡" : "邀約"} {t.name}
          </label>
        )}
        {waiting && (
          <button
            disabled={busy}
            onClick={() => {
              if (confirm("確定放棄 " + t.name + "？"))
                run({ type: "waive", id: t.id });
            }}
          >
            放棄錄取
          </button>
        )}
        {e.end && a?.pass === undefined && !e.closed && (
          <button
            disabled={busy}
            onClick={() => run({ type: "start", id: t.id })}
          >
            開始試鏡
          </button>
        )}
      </div>
    );
  }
  function rows(items: Applicant[]) {
    return (
      <>
        {items.slice(0, limit).map(row)}
        {items.length > limit && (
          <button className="moreApplicants" onClick={() => more(limit + 12)}>
            顯示更多（剩餘 {items.length - limit} 位）
          </button>
        )}
      </>
    );
  }
  const passed = list.filter((t) => t.record?.pass),
    failed = list.filter((t) => t.record?.pass === false);
  return (
    <section className="recruit">
      {!preview && (
        <>
          <a href={href("人才招募")}>← 招募中心</a>
          <h3>{e.name}</h3>
          <p>
            {e.start} 開始 · {amount(e.fee)} · {e.focus} · {list.length} 人
            <br />
            {e.due} 初篩報告 {e.result && " · " + e.result + " 試鏡結果"}
            {e.closedOn && " · " + e.closedOn + " 結案"}
          </p>
        </>
      )}
      {!e.candidates ? (
        <p>初步篩選中 · {e.due} 交付報告</p>
      ) : e.result ? (
        <>
          <h4>
            通過試鏡 {passed.length} 人 · 未通過試鏡 {failed.length} 人
          </h4>
          {passed.length > 0 && (
            <>
              <p>
                固定三年 · 公司宿舍 · 禁止戀愛 · 不保證出道 · 未成年需監護人同意
              </p>
              {invite && (
                <p>邀約截至 {e.deadline}，翌日回覆。首次邀約後鎖定月津貼。</p>
              )}
              {(invite || e.allowance !== undefined) && (
                <label>
                  每月津貼
                  <select
                    disabled={busy || e.allowance !== undefined}
                    value={allowance}
                    onChange={(x) => change(+x.target.value)}
                  >
                    {[0, 50, 100].map((n) => (
                      <option key={n} value={n * 10000}>
                        {n} 萬韓元
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {rows(passed)}
              {invite && (
                <button
                  className="auditionCTA"
                  disabled={busy || !chosen.length}
                  onClick={() =>
                    run({ type: "invite", ids: chosen, allowance })
                  }
                >
                  發出邀約（{chosen.length}）
                </button>
              )}
              {(["接受", "拒絕"] as const).map((reply) => (
                <p key={reply}>
                  {reply}邀約 ·{" "}
                  {passed
                    .filter((t) => t.record?.offer?.reply === reply)
                    .map((t) => t.name)
                    .join("、") || "尚無"}
                </p>
              ))}
            </>
          )}
          <details>
            <summary>未通過試鏡（{failed.length}）</summary>
            {rows(failed)}
          </details>
        </>
      ) : (
        <>
          {e.legacy ? (
            <p>舊版選秀 · 未記錄試鏡結果</p>
          ) : (
            <>
              <p>
                試鏡完成 {list.length - left.length} / {list.length}{" "}
                {e.end && " · " + e.end + " 公布結果"}
              </p>
              <div className="channels">
                <select
                  aria-label="候選人排序"
                  value={sort}
                  onChange={(x) => order(x.target.value)}
                >
                  {[
                    "年齡",
                    "外貌",
                    "預估綜合實力",
                    ...(list.some((t) => t.record?.focus)
                      ? ["預估" + e.focus]
                      : []),
                  ].map((k) => (
                    <option key={k}>{k}</option>
                  ))}
                </select>
                <button onClick={() => flip(!asc)}>
                  {asc ? "升冪" : "降冪"}
                </button>
              </div>
              {plan ? (
                <>
                  {e.manager ? (
                    <label>
                      <input
                        type="checkbox"
                        checked={accompany}
                        onChange={(x) => set(x.target.checked)}
                      />
                      主管全程陪同（免費）
                    </label>
                  ) : (
                    <small>無主管，委派時採基本評估。</small>
                  )}
                  <p>
                    勾選親自試鏡的人選，其餘交由部門。親自試鏡期間暫停時間。
                  </p>
                  <div className="channels">
                    <button
                      disabled={busy}
                      onClick={() => start(list.map((t) => t.id))}
                    >
                      親自試鏡全部候選人
                    </button>
                    <button
                      disabled={busy || !chosen.length}
                      onClick={() => start(chosen)}
                    >
                      親自試鏡部分候選人（{chosen.length}）
                    </button>
                    <button disabled={busy} onClick={() => start([])}>
                      全權委派培育部門
                    </button>
                  </div>
                </>
              ) : (
                left.length > 0 && (
                  <button
                    disabled={busy}
                    onClick={() => run({ type: "delegate" })}
                  >
                    委派剩餘候選人
                  </button>
                )
              )}
            </>
          )}
          {rows(sorted)}
        </>
      )}
    </section>
  );
}
