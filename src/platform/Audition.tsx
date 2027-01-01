import { SigningReply } from "./SigningReply";
import { SortDirection } from "./SortDirection";
import { Disclosure } from "./Disclosure";
import { age } from "../engine/calendar";
import { focusName, gameDateText } from "./format";
import { questions } from "../engine/interview";
import { useVisitState } from "./visit";
import { useEffect, useRef, useState } from "react";
import { Portrait } from "./Directory";
import { actions, skills, type Command } from "../engine/audition";
import type { View } from "./view";
import { Modal, StopDates } from "./Common";
import { href, goTo } from "./routes";
import { amount } from "./format";
type Event = View["recruitment"]["events"][number];
type Applicant = NonNullable<Event["candidates"]>[number];
export type Control = {
  busy: boolean;
  send: (key: string, c: Command) => Promise<void>;
};
type Props = Control & { e: Event };
export const link = (id: string) => href("人才招募/" + id);
function Bio({ t, trial = false }: { t: Applicant; trial?: boolean }) {
  return (
    <span className="candidateBio">
      <Portrait
        id={t.portrait}
        size={
          trial ? "trial" : t.record?.pass === undefined ? "screen" : "card"
        }
      />
      <span>
        <b>{t.name}</b>
        {t.gender} · {t.age} 歲 · {t.nationality}
        <br />
        外貌 {t.appearanceText}
        {trial && " · " + t.physique}
      </span>
    </span>
  );
}
// Saved prose also encodes the score for later observations. Format a copy only.
export function interactionLines(text: string) {
  const narrowed = new Map<string, string>();
  const lines = text
    .replace(
      / · (歌唱|舞蹈|Rap|表現力|魅力|創作)預估範圍已縮[窄小]：\d+–\d+ → (\d+–\d+)/g,
      (_, skill, range) => {
        narrowed.set(skill, range);
        return "";
      },
    )
    .replace(/預估(?:範圍)?縮[窄小]至\s*/g, "預估範圍縮小至")
    .replace(/^（?「([^」]+)」 /, "「$1」\n")
    .split(/ · (?!預估 )|\n/);
  return lines.flatMap((line) => {
    for (const [skill, range] of narrowed) {
      const score = skill + " ";
      const suffix = " · 預估 " + range;
      const message = skill + "預估範圍縮小至" + range;
      if (line.endsWith(skill + "預估 " + range)) return [message];
      if (line.includes(score) && line.endsWith(suffix))
        return [line.slice(0, -suffix.length), message];
    }
    return [line];
  });
}
// Read only saved lines so later estimates never replace this performance.
function ResultLines({
  lines,
  performance,
}: {
  lines: string[];
  performance: boolean;
}) {
  return (
    <div className="performanceLines">
      {lines.map((line, i) => {
        const score = line.match(
          /^(.*?)(歌唱|舞蹈|Rap|創作) (\d+ 分)(?: · 預估 (\d+–\d+))?$/,
        );
        if (score) {
          const [, prefix, skill, points, range] = score;
          return (
            <div key={i}>
              {prefix && <div>{prefix}</div>}
              <div className="perfRow">
                <strong>{skill}</strong>
                <strong>{points}</strong>
              </div>
              {range && (
                <div className="perfRow">
                  <span>預估範圍</span>
                  <strong>{range}</strong>
                </div>
              )}
            </div>
          );
        }
        const estimate = line.match(
          /^(歌唱|舞蹈|Rap|創作|表現力|魅力)預估(範圍縮小至|範圍 ?| )(\d+–\d+)$/,
        );
        if (!estimate) return <div key={i}>{line}</div>;
        const [, skill, change, range] = estimate;
        const extra = !performance || skill === "表現力" || skill === "魅力";
        return (
          <div key={i} className={"perfRow" + (extra ? " perfExtra" : "")}>
            {extra && <strong>{skill}</strong>}
            <span>預估範圍{change.includes("縮小") && "縮小至"}</span>
            <strong>{range}</strong>
          </div>
        );
      })}
    </div>
  );
}
function Interaction({
  t,
  k,
  source,
}: {
  t: Applicant;
  k: string;
  source?: string;
}) {
  const question =
    source === "自由練習生市場" && k === "選擇公司的原因"
      ? "為什麼離開上一間公司？"
      : source === "星探發掘" && k === "選擇公司的原因"
        ? "為什麼願意接受這次試鏡邀約？"
        : questions[actions.提問.indexOf(k)];
  return (
    <div className="exchange">
      <b>{question ?? k}</b>
      <div>
        {question && (
          <strong className="speaker">
            <Portrait id={t.portrait} size="small" />
            {t.name}
          </strong>
        )}
        {actions.表演.includes(k) ||
        actions.觀察.includes(k) ||
        k === "實力評估" ? (
          <ResultLines
            performance={actions.表演.includes(k)}
            lines={interactionLines(t.record!.log[k])}
          />
        ) : (
          interactionLines(t.record!.log[k]).map((line, i) => (
            <div className="interactionLine" key={i}>
              {line}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
export function Details({ t, e }: { t: Applicant; e: Event }) {
  const a = t.record;
  const active = e.active === t.id;
  const Profile = active ? Disclosure : "div";
  return (
    <>
      {a?.overall && active && (
        <div>
          預估綜合實力 {a.overall.join("–")}
          {a.focus && " · 預估" + focusName(e.focus) + " " + a.focus.join("–")}
        </div>
      )}
      <Profile>
        {active && <summary>個人資料</summary>}
        <dl className="applicantFacts">
          <dt>出生日期</dt>
          <dd>{gameDateText(t.birth)}</dd>
          <dt>出生地／成長地</dt>
          <dd>
            {t.born}／{t.raised}
          </dd>
          <dt>母語</dt>
          <dd>{t.native}</dd>
          {!active && (
            <>
              <dt>{t.gender === "男" ? "身高" : "身材"}</dt>
              <dd>{t.physique}</dd>
            </>
          )}
          <dt>現居地</dt>
          <dd>{t.residence}</dd>
        </dl>
      </Profile>
      {a && (active || a.awaitingResult || a.pass !== undefined || a.focus) && (
        <>
          <div className="assessment">
            {skills.map((s, i) => (
              <div key={s}>
                <div className="skillLine">
                  <b>{s}</b>
                  {i === 5 && a.hasCreation === false ? (
                    <span>無</span>
                  ) : (
                    (a.estimates[i]?.join("–") ?? <span>未知</span>)
                  )}
                </div>
                {a.grades[i] && <small>潛力預估 · {a.grades[i]}</small>}
              </div>
            ))}
          </div>
          {a.comment && (
            <p>
              {a.evaluator?.name || "部門"}評語：{a.comment}
            </p>
          )}
          {a.insight && <p>人才洞察 · {a.insight}</p>}
          {a.offer && (
            <small>
              {gameDateText(a.offer.sent)} 邀約 · {gameDateText(a.offer.due)}{" "}
              {a.offer.reply ?? "預定回覆"}
            </small>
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
  const [tab, set] = useState<keyof typeof actions>();
  const run = (c: Command) => send(e.id, c);
  const [decision, confirmDecision] = useState<boolean>();
  const submitting = useRef(false);
  async function submit(pass: boolean) {
    if (busy || submitting.current) return;
    submitting.current = true;
    try {
      await run({ type: "decide", id: t.id, pass });
    } finally {
      submitting.current = false;
    }
  }
  function decide(pass: boolean) {
    const unfinished = a.available.some(
      (k) =>
        !a.log[k] && (actions.表演.includes(k) || actions.觀察.includes(k)),
    );
    if (unfinished) confirmDecision(pass);
    else void submit(pass);
  }
  const keys = Object.keys(a.log).reverse();
  const current = keys[0];
  return (
    <>
      <Modal focusTitle locked close={() => {}} title="正式試鏡">
        <section className="recruit trial">
          <div className="trialBody">
            {e.daily && (
              <b className="trialProgress">
                試鏡第 {e.daily.index} / {e.daily.count} 日 · 今日第{" "}
                {e.daily.position} / {e.daily.total} 位
              </b>
            )}
            <Bio t={t} trial />
            <Details t={t} e={e} />
            <div className="latest" aria-live="polite">
              {current ? (
                <Interaction source={e.source} t={t} k={current} />
              ) : (
                <small>選擇下方操作開始互動</small>
              )}
            </div>
            {keys.length > 0 && (
              <Disclosure>
                <summary>查看完整紀錄（{keys.length}）</summary>
                {keys.map((k) => (
                  <Interaction source={e.source} key={k} t={t} k={k} />
                ))}
              </Disclosure>
            )}
          </div>
          <div className="decision">
            <div className="channels trialTabs">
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
                    disabled={busy}
                    aria-haspopup="dialog"
                    onClick={() => set(k)}
                  >
                    {k === "表演" ? "要求表演" : k}
                  </button>
                ))}
            </div>

            <small>決定後不可重新試鏡</small>
            <div className="channels">
              {[false, true].map((pass) => (
                <button
                  className={pass ? "auditionCTA" : ""}
                  key={String(pass)}
                  disabled={busy}
                  onClick={() => decide(pass)}
                >
                  {pass ? "通過試鏡" : "未通過試鏡"}
                </button>
              ))}
            </div>
          </div>
        </section>
      </Modal>
      {decision !== undefined && (
        <Modal
          focusTitle
          title={decision ? "確定通過試鏡？" : "確定未通過試鏡？"}
          close={() => confirmDecision(undefined)}
        >
          <section className="recruit trialOptions">
            <p>
              你尚未完成所有試鏡互動，確定要讓{t.name}
              {decision ? "通過" : "不通過"}試鏡嗎？
            </p>
            <small>決定後無法重新試鏡或更改結果。</small>
            <div className="channels">
              <button
                disabled={busy}
                onClick={() => confirmDecision(undefined)}
              >
                繼續試鏡
              </button>
              <button
                className="auditionCTA"
                disabled={busy}
                onClick={() => submit(decision)}
              >
                {decision ? "確定通過" : "確定不通過"}
              </button>
            </div>
          </section>
        </Modal>
      )}
      {tab && (
        <Modal
          focusTitle
          title={tab === "表演" ? "要求表演" : tab}
          close={() => set(undefined)}
        >
          <section className="recruit trialOptions">
            {tab === "觀察" && (
              <small>
                個人魅力與肢體語言可直接觀察。
                {!a.mistake && "尚無失誤可供觀察。"}
              </small>
            )}
            <div className="channels">
              {actions[tab]
                .filter((k) => k !== "展示創作作品" || a.hasCreation)
                .map((k) => (
                  <button
                    key={k}
                    disabled={busy || !a.available.includes(k)}
                    onClick={() => {
                      set(undefined);
                      void run({ type: "act", action: k });
                    }}
                  >
                    {k === "選擇公司的原因"
                      ? e.source === "星探發掘"
                        ? "接受試鏡邀約的原因"
                        : e.source === "自由練習生市場"
                          ? "離開上一間公司的原因"
                          : "選擇本公司的原因"
                      : k}
                    {a.retry === k ? " · 重新表演" : a.log[k] ? " ✓" : ""}
                  </button>
                ))}
            </div>
            <button onClick={() => set(undefined)}>取消</button>
          </section>
        </Modal>
      )}
    </>
  );
}
export function Prompt({ v, ...control }: Control & { v: View }) {
  const e = v.recruitment.events.find((x) => x.popup || x.active);
  if (!e) {
    const batch = v.recruitment.events.find((x) => x.repliesOn);
    if (!batch) {
      const alert = v.intake.alert;
      if (!alert) return null;
      const batchReports = v.intake.reports.filter(
        (l) => l.source === "星探發掘" && l.date === v.date,
      );
      const personalSource =
        alert.title === "星探試鏡結果公布"
          ? "星探發掘"
          : alert.title === "自由市場試鏡結果公布"
            ? "自由練習生市場"
            : alert.title === "自主報名試鏡結果公布"
              ? "自主報名"
              : undefined;
      const isResult = !!personalSource || alert.title === "試鏡結果公布";
      const resultDate =
        v.recruitment.events.find((r) => r.id === alert.page)?.result ?? v.date;
      const results = v.recruitment.events.filter(
        (x) =>
          x.source &&
          x.result === resultDate &&
          (personalSource
            ? x.source === personalSource && x.candidates?.[0].record?.personal
            : !x.candidates?.[0].record?.personal),
      );
      const passed = results.filter(
        (x) => x.candidates?.[0].record?.pass,
      ).length;
      async function dismiss(open: boolean) {
        if (control.busy || !alert) return;
        await control.send("", { type: "intake", input: { op: "seen" } });
        if (open)
          goTo(
            link(
              alert.title === "新星探報告"
                ? "星探發掘/星探報告/" + v.date
                : alert.title === "試鏡邀請已接受"
                  ? alert.page + "/試鏡與簽約/" + v.date
                  : isResult
                    ? (results.find((x) => x.candidates?.[0].record?.pass)
                        ?.id ?? alert.page)
                    : alert.page,
            ),
          );
      }
      return (
        <Modal focusTitle title={alert.title} close={() => dismiss(false)}>
          {alert.title === "新星探報告" ? (
            <>
              <p>
                本週星探共發掘到 {alert.count}{" "}
                位候選人，詳細資料已提交至新人培育部門。
              </p>
              {batchReports.every((l) => l.discovery) &&
                batchReports.length > 0 && (
                  <p>
                    國內{" "}
                    {
                      batchReports.filter((l) => l.discovery?.region === "國內")
                        .length
                    }{" "}
                    位 · 海外{" "}
                    {
                      batchReports.filter((l) => l.discovery?.region === "海外")
                        .length
                    }{" "}
                    位
                  </p>
                )}
              <p>處理期限 {gameDateText(batchReports[0]?.until)}</p>
            </>
          ) : isResult && results.length ? (
            <>
              <p>
                共 {results.length} 位 · 通過 {passed} 位 · 未通過{" "}
                {results.length - passed} 位
              </p>
              {results.map((x) => (
                <p key={x.id}>
                  {x.name} ·{" "}
                  {x.candidates?.[0].record?.pass ? "通過試鏡" : "未通過試鏡"}
                </p>
              ))}
            </>
          ) : (
            <p>
              {alert.count} 位候選人
              {alert.title === "試鏡邀請已接受"
                ? "已接受邀請，請於今日安排試鏡。"
                : ""}
            </p>
          )}
          {(!isResult || passed > 0) && (
            <div className="stopActions">
              <button disabled={control.busy} onClick={() => dismiss(false)}>
                稍後處理
              </button>
              <button disabled={control.busy} onClick={() => dismiss(true)}>
                {isResult
                  ? "邀請簽約"
                  : alert.title === "新星探報告"
                    ? "查看星探報告"
                    : "安排試鏡"}
              </button>
            </div>
          )}
        </Modal>
      );
    }
    const batches = v.recruitment.events.filter((x) => x.repliesOn);
    const replies = batches
      .flatMap((x) => x.candidates!)
      .filter(
        (t) =>
          t.record?.offer?.due === batch.repliesOn && t.record?.offer?.reply,
      );
    const accepted = replies.filter(
      (t) => t.record!.offer!.reply === "接受",
    ).length;
    const close = async (open: boolean) => {
      if (control.busy) return;
      await control.send(batch.id, { type: "closeReplies" });
      if (open) goTo(link(batch.id));
    };
    return (
      <Modal focusTitle title="練習生簽約結果" close={() => close(false)}>
        <section className="recruit rosterDialog">
          <h3>{batches.map((x) => x.name).join("、")}</h3>
          <div className="replyTotals">
            <b className="accepted">{accepted} 人接受</b>
            <b className="declined">{replies.length - accepted} 人拒絕</b>
          </div>
          <div className="rosterScroll">
            {replies.map((t) => {
              const o = t.record!.offer!,
                yes = o.reply === "接受";
              return (
                <div className="replyRow" key={t.id}>
                  <Portrait id={t.portrait} />
                  <div className="replyInfo">
                    <div>
                      <b>{t.name}</b>
                      <br />
                      {t.gender} · {age(t.birth, v.date)} 歲 · {t.nationality}
                      {t.background &&
                        t.background !== t.nationality &&
                        " · " + t.background}
                      <br />
                      外貌 {t.appearanceText}
                      {o.reason && <small>{o.reason}</small>}
                    </div>
                    <b className={yes ? "accepted" : "declined"}>
                      {yes ? "已正式簽約" : "已拒絕邀約"}
                    </b>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="stopActions">
            <button disabled={control.busy} onClick={() => close(false)}>
              關閉
            </button>
            <button
              disabled={control.busy}
              className="auditionCTA"
              onClick={() => close(true)}
            >
              查看詳細結果
            </button>
          </div>
        </section>
      </Modal>
    );
  }
  if (e.active) return <Trial key={e.active} e={e} {...control} />;
  const noPass = !!e.result && !e.candidates?.some((t) => t.record?.pass);
  async function dismiss(open: boolean) {
    if (control.busy) return;
    await control.send(e!.id, { type: open || noPass ? "dismiss" : "later" });
    if (open) location.hash = link(e!.id);
  }
  return (
    <Modal
      focusTitle
      close={() => dismiss(false)}
      title={v.advanceTarget ? "時間推進已中斷" : e.popup!}
    >
      {v.advanceTarget && <strong>{e.popup}</strong>}
      <section className="recruit">
        <StopDates date={v.date} target={v.advanceTarget ?? v.date} />
        <h3>{e.name}</h3>
        <p>正式候選人 {e.candidates!.length} 位</p>
        {e.result && <Report e={e} {...control} preview />}
        {!noPass && (
          <div className="stopActions">
            <button disabled={control.busy} onClick={() => dismiss(false)}>
              稍後處理
            </button>
            <button
              className="auditionCTA"
              disabled={control.busy}
              onClick={() => dismiss(true)}
            >
              {e.result ? "邀請簽約" : "查看候選人報告"}
            </button>
          </div>
        )}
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
  today,
  target,
}: Props & { target?: string; preview?: boolean; today?: string }) {
  const [sort, order] = useVisitState("reportSort", "預估綜合實力"),
    [asc, flip] = useVisitState("reportAsc", false);
  const [chosen, select] = useState<string[]>([]),
    [accompany, set] = useState(false);
  const [limit, more] = useVisitState("reportLimit", 12);
  useEffect(() => {
    if (!target?.startsWith("lost-")) return;
    const el = document.getElementById(target);
    const d = el?.querySelector("details");
    if (d) {
      d.open = true;
      el?.scrollIntoView({ block: "center" });
    }
  }, [target]);
  const [editing, edit] = useState(false);
  const [waiver, waive] = useState<Applicant>();
  const submitting = useRef(false);
  function closeEdit() {
    edit(false);
    pick([]);
  }
  async function confirmChange(c: Command) {
    if (busy || submitting.current) return;
    submitting.current = true;
    try {
      await run(c);
      closeEdit();
      waive(undefined);
    } finally {
      submitting.current = false;
    }
  }
  const [take, pick] = useState<string[]>([]);
  const [pay, change] = useState(500000);
  const allowance = e.allowance ?? pay;
  const adjusting = e.assignable.filter((x) => take.includes(x.id));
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
  const eligible = (t: Applicant) =>
    !!(
      invite &&
      !t.record?.lost &&
      t.record?.pass &&
      !t.record.offer &&
      !t.record.waived
    );
  const ids = list.filter(eligible).map((t) => t.id);
  const selected = ids.filter((id) => chosen.includes(id));
  function row(t: Applicant) {
    const a = t.record,
      waiting = eligible(t);
    if (a?.lost)
      return (
        <div
          id={"lost-" + t.id}
          className="applicant"
          data-disclosure-row=""
          key={t.id}
        >
          <Disclosure>
            <summary>
              <Bio t={t} />
              <small>已與其他公司簽約</small>
            </summary>
            <Details e={e} t={t} />
          </Disclosure>
        </div>
      );
    if (!e.result && (a?.pass !== undefined || a?.awaitingResult))
      return (
        <div data-disclosure-row="" className="applicant decided" key={t.id}>
          <Disclosure>
            <summary>
              <Bio t={t} />
              <small
                className={
                  a.awaitingResult ? "" : a.pass ? "accepted" : "rejected"
                }
              >
                {a.awaitingResult
                  ? "等待統一公布"
                  : a.pass
                    ? "通過試鏡"
                    : "未通過試鏡"}
              </small>
            </summary>
            <Details e={e} t={t} />
          </Disclosure>
        </div>
      );
    return (
      <div data-disclosure-row="" className="applicant" key={t.id}>
        <Disclosure>
          <summary>
            <Bio t={t} />
            <small>
              {a
                ? a.pass === undefined
                  ? e.active === t.id
                    ? "試鏡中"
                    : a.awaitingResult
                      ? "等待統一公布"
                      : "尚未試鏡"
                  : a.pass
                    ? "通過試鏡"
                    : "未通過試鏡"
                : "舊版報告"}
              {a?.overall && " · 預估綜合實力 " + a.overall.join("–")}
              {a?.willingness &&
                " · 簽約意願 " + a.willingness[allowance / 500000]}
              {a?.waived
                ? e.deadline && a.waived > e.deadline
                  ? " · 邀約期限屆滿"
                  : " · 已放棄錄取"
                : a?.offer
                  ? a.offer.reply === "接受"
                    ? " · 已正式簽約"
                    : a.offer.reply === "拒絕"
                      ? " · 已拒絕邀約"
                      : " · 等待回覆"
                  : e.result && a?.pass
                    ? " · 尚未邀約"
                    : ""}
            </small>
          </summary>
          <Details t={t} e={e} />
        </Disclosure>
        {a?.offer && <SigningReply {...a.offer} />}
        <div className="candidateActions">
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
              {plan ? "親自試鏡" : "簽約"} {t.name}
            </label>
          )}
          {waiting && (
            <button disabled={busy} onClick={() => waive(t)}>
              放棄錄取
            </button>
          )}
        </div>
        {!e.scheduled && e.end && a?.pass === undefined && !e.closed && (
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
        {items.slice(0, target ? items.length : limit).map(row)}
        {!target && items.length > limit && (
          <button className="moreApplicants" onClick={() => more(limit + 12)}>
            顯示更多（剩餘 {items.length - limit} 位）
          </button>
        )}
      </>
    );
  }
  const passed = list.filter((t) => t.record?.pass),
    withdrawn = list.filter(
      (t) => t.record?.lost && t.record.pass === undefined,
    ),
    failed = list.filter((t) => t.record?.pass === false);
  return (
    <section className="recruit eventReport">
      {waiver && (
        <Modal focusTitle title="確認放棄錄取" close={() => waive(undefined)}>
          <p>確定要放棄錄取{waiver.name}嗎？</p>
          <p>確認後，將無法再向此候選人發送本次選秀的簽約邀請。</p>
          <div className="stopActions">
            <button disabled={busy} onClick={() => waive(undefined)}>
              取消
            </button>
            <button
              disabled={busy}
              onClick={() => confirmChange({ type: "waive", id: waiver.id })}
            >
              確認放棄
            </button>
          </div>
        </Modal>
      )}
      {!preview && (
        <>
          <h3>{e.name}</h3>
          {e.source ? (
            <p>
              {gameDateText(e.daysDate)} 試鏡 · {gameDateText(e.end)} 公布結果
            </p>
          ) : (
            <p>
              {gameDateText(e.start)} 開始 · {amount(e.fee)} ·{" "}
              {focusName(e.focus)} · {list.length} 人
              <br />
              {gameDateText(e.due)} 初篩報告{" "}
              {e.result && " · " + gameDateText(e.result) + " 試鏡結果"}
              {e.closedOn && " · " + gameDateText(e.closedOn) + " 結案"}
            </p>
          )}
        </>
      )}
      {!e.candidates ? (
        <p>初步篩選中 · {gameDateText(e.due)} 交付報告</p>
      ) : e.result ? (
        <>
          <div className="totals">
            {[
              ["候選人", list.length],
              ["通過", passed.length],
              ["未通過", failed.length],
            ].map(([k, n]) => (
              <div key={k}>
                <small>{k}</small>
                <b>{n}</b>
              </div>
            ))}
          </div>
          {withdrawn.length > 0 && rows(withdrawn)}
          {passed.length > 0 && (
            <>
              <Disclosure>
                <summary>合約條件 · 三年</summary>公司宿舍 · 禁止戀愛 ·
                不保證出道 · 未成年需監護人同意
              </Disclosure>
              <small>
                邀約截至 {gameDateText(e.deadline)} · 翌日回覆
                {invite && " · 首次邀約後鎖定津貼"}
              </small>
              {invite && e.allowance === undefined ? (
                <fieldset className="stipend" disabled={busy}>
                  <legend>每月津貼（韓元）</legend>
                  {[0, 50, 100].map((n) => (
                    <button
                      key={n}
                      aria-pressed={allowance === n * 10000}
                      onClick={() => change(n * 10000)}
                    >
                      {n}萬
                    </button>
                  ))}
                </fieldset>
              ) : (
                e.allowance !== undefined && (
                  <p>每月津貼 · {allowance / 10000} 萬韓元（已鎖定）</p>
                )
              )}
              <h4>通過試鏡</h4>
              {ids.length > 0 && (
                <div className="inviteAll">
                  <label>
                    <input
                      type="checkbox"
                      disabled={busy}
                      checked={selected.length === ids.length}
                      ref={(node) => {
                        if (node)
                          node.indeterminate =
                            selected.length > 0 && selected.length < ids.length;
                      }}
                      onChange={(ev) => select(ev.target.checked ? ids : [])}
                    />
                    全選
                  </label>
                  <small>已選擇 {selected.length} 人</small>
                </div>
              )}
              {rows(passed)}
              {invite && (
                <button
                  className="auditionCTA"
                  disabled={busy || !selected.length}
                  onClick={() =>
                    run({ type: "invite", ids: selected, allowance })
                  }
                >
                  發出簽約邀約（{selected.length} 人）
                </button>
              )}
            </>
          )}
          <Disclosure>
            <summary>未通過試鏡（{failed.length}）</summary>
            {rows(failed)}
          </Disclosure>
        </>
      ) : (
        <>
          {e.legacy ? (
            <p>舊版選秀 · 未記錄試鏡結果</p>
          ) : (
            <>
              <p className="trialProgress">
                {e.scheduled ? "試鏡進行中" : "試鏡完成"} {e.completed} /{" "}
                {list.length}{" "}
                {e.end && " · " + gameDateText(e.end) + " 公布結果"}
              </p>
              {e.daily?.next && (
                <button
                  className="auditionCTA"
                  disabled={busy}
                  onClick={() => run({ type: "start", id: e.daily!.next })}
                >
                  開始試鏡
                </button>
              )}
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
                  <p className="planHelp">
                    勾選親自試鏡的人選，其餘交由部門。親自試鏡期間暫停時間。
                  </p>
                  <div className="planActions">
                    <button
                      disabled={busy}
                      onClick={() => start(list.map((t) => t.id))}
                    >
                      全部親自試鏡
                    </button>
                    <button
                      disabled={busy || !chosen.length}
                      onClick={() => start(chosen)}
                    >
                      部分親自試鏡（{chosen.length}）
                    </button>
                    <button disabled={busy} onClick={() => start([])}>
                      全權委派
                    </button>
                  </div>
                </>
              ) : null}
            </>
          )}
          <div className="scheduleControls">
            {!e.legacy &&
              !plan &&
              (e.scheduled ? e.remainingPersonal : left.length > 0) && (
                <button
                  disabled={busy}
                  onClick={() => run({ type: "delegate" })}
                >
                  剩餘試鏡轉交部門
                </button>
              )}
            {!preview && !!e.assignable.length && (
              <button onClick={() => edit(true)}>調整試鏡安排</button>
            )}
          </div>
          {!e.legacy && (
            <div className="channels auditionSort">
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
                    ? ["預估" + focusName(e.focus)]
                    : []),
                ].map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
              <SortDirection asc={asc} onClick={() => flip(!asc)} />
            </div>
          )}
          {editing && (
            <Modal title="調整試鏡安排" focusTitle close={closeEdit}>
              <section className="rosterDialog">
                <p>選擇欲改為親自試鏡的候選人。</p>
                <div className="rosterScroll adjustTrial">
                  {Array.from(new Set(e.assignable.map((x) => x.date))).map(
                    (date) => (
                      <section key={date}>
                        <h4>
                          {gameDateText(date)}
                          {today === date && " · 今日"}
                        </h4>
                        {e.assignable
                          .filter((x) => x.date === date)
                          .map(({ id }) => (
                            <label key={id}>
                              <input
                                type="checkbox"
                                checked={take.includes(id)}
                                onChange={(x) =>
                                  pick(
                                    x.target.checked
                                      ? [...take, id]
                                      : take.filter((i) => i !== id),
                                  )
                                }
                              />
                              {list.find((t) => t.id === id)?.name}
                            </label>
                          ))}
                      </section>
                    ),
                  )}
                </div>
                <small>已選擇 {adjusting.length} 人</small>
                <div className="stopActions">
                  <button disabled={busy} onClick={closeEdit}>
                    取消
                  </button>
                  <button
                    disabled={busy || !adjusting.length}
                    onClick={() =>
                      confirmChange({
                        type: "take",
                        ids: adjusting.map((x) => x.id),
                      })
                    }
                  >
                    改為親自試鏡（{adjusting.length}）
                  </button>
                </div>
              </section>
            </Modal>
          )}
          {rows(sorted)}
        </>
      )}
    </section>
  );
}
