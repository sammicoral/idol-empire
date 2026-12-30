import { FreeMarket } from "./FreeMarket";
import { SigningReply } from "./SigningReply";
import { SortDirection } from "./SortDirection";
import { useEffect, useState } from "react";
import { useVisitState } from "./visit";
import { Disclosure } from "./Disclosure";
import { Modal } from "./Common";
import { amount, gameDateText as date, focusName } from "./format";
import { genders, regions, focuses, type Options } from "../engine/recruitment";
import { plusDays } from "../engine/calendar";
import { skills } from "../engine/audition";
import type { Input, Channel } from "../engine/intake";
import type { View } from "./view";
import { Portrait } from "./Directory";
import { Details, type Control } from "./Audition";

type Row = View["intake"]["reports"][number];
export function Channels({
  v,
  source,
  initial,
  target,
  send,
  busy,
}: Control & { v: View; source: Channel; initial?: string; target?: string }) {
  const { staff, offers, manager, auto } = v.intake;
  const scout = source === "星探發掘";
  const reports = v.intake.reports.filter((l) => l.source === source);
  const market = source === "自由練習生市場";
  const tabs = market
    ? ["自由市場", "試鏡與簽約", "歷史紀錄"]
    : scout
      ? ["星探管理", "星探報告", "試鏡與簽約", "歷史紀錄"]
      : ["報名資料", "試鏡與簽約"];
  const [tab, setTab] = useVisitState(
    "intakeTab",
    initial && tabs.includes(initial)
      ? initial
      : reports.some((l) => l.status === "待安排")
        ? "試鏡與簽約"
        : scout && reports.some((l) => l.status === "待處理")
          ? "星探報告"
          : tabs[0],
  );
  const [sort, order] = useVisitState("applicationOrder", "年齡"),
    [asc, flip] = useVisitState("leadAsc", false);
  const [gender, filter] = useVisitState("leadGender", "不限");
  const [selected, choose] = useVisitState<string[]>("batch", []);
  const [error, fail] = useState("");
  const [confirm, ask] = useState<Input>();
  const [escort, setEscort] = useState<Record<string, boolean>>({});
  const [department, delegate] = useState<Row>();
  const [calendar, show] = useState<Row>();
  const [waiver, waive] = useState<Row>();
  const focus = target
    ? reports.find(
        (l) =>
          l.id === target ||
          l.event === target ||
          l.talentKey === target ||
          (initial === "試鏡與簽約" ? l.reply : l.date) === target,
      )
    : undefined;
  useEffect(() => {
    function reveal(id?: string) {
      if (!id) return;
      const card = document.getElementById(id);
      const d = card?.querySelector("details");
      if (d && target?.includes("lead-")) d.open = true;
      card?.scrollIntoView({ block: "center" });
    }
    function jump() {
      if (initial && tabs.includes(initial)) setTab(initial);
      filter("不限");
      requestAnimationFrame(() => reveal(focus?.id));
    }
    if (target && !window.history.state?.visit) jump();
    else if (target && focus) requestAnimationFrame(() => reveal(focus.id));
    window.addEventListener("intake-target", jump);
    return () => window.removeEventListener("intake-target", jump);
  }, [target]);
  const historyTab = tab === "歷史紀錄",
    trials = tab === "試鏡與簽約";
  const value = (l: Row) =>
    scout || trials
      ? Date.parse(l.date)
      : sort === "年齡"
        ? l.age
        : sort === "外貌"
          ? l.looks.actual
          : Date.parse(l.date);
  const rows = reports
    .filter((l) =>
      historyTab
        ? l.closed ||
          ["已到期", "已放棄", "拒絕試鏡", "另簽他社", "已失效"].includes(
            l.status,
          )
        : trials
          ? (!!l.event ||
              ["待安排", "待回覆", "拒絕試鏡", "另簽他社"].includes(
                l.status,
              )) &&
            (!l.closed ||
              l.id === focus?.id ||
              (!!target && l.reply === target) ||
              v.recruitment.events.find((e) => e.id === l.event)?.closedOn ===
                v.date)
          : (l.status === "待處理" || l.date === target) &&
            (scout || gender === "不限" || gender === l.gender),
    )
    .sort((a, b) => (value(a) - value(b)) * (asc ? 1 : -1));
  const available = rows
    .filter((l) => l.eligible && l.until >= v.date)
    .map((l) => l.id);
  const ids = available.filter((id) => selected.includes(id));
  async function act(input: Input) {
    if (busy) return;
    fail("");
    try {
      await send("", { type: "intake", input });
      ask(undefined);
      delegate(undefined);
      if ("ids" in input)
        choose(selected.filter((id) => !input.ids.includes(id)));
    } catch {
      fail("未能完成，請檢查資金、地區及候選資格。");
    }
  }
  function actions(list: string[]) {
    return (
      <div className="channels">
        <button
          disabled={busy || !list.length}
          onClick={() => ask({ op: "drop", ids: list })}
        >
          放棄
        </button>
        <button
          className="auditionCTA"
          disabled={
            busy ||
            !list.length ||
            rows.some((l) => list.includes(l.id) && !l.eligible)
          }
          onClick={() => act({ op: "invite", ids: list })}
        >
          邀請試鏡
        </button>
      </div>
    );
  }
  return (
    <section className="recruit intake">
      <div className="chips">
        {tabs.map((t) => (
          <button key={t} aria-pressed={tab === t} onClick={() => setTab(t)}>
            {t}
          </button>
        ))}
      </div>
      {calendar && (
        <TrialCalendar
          v={v}
          row={calendar}
          close={() => show(undefined)}
          select={(n) =>
            act({
              op: "schedule",
              id: calendar.id,
              days: n,
              personal: true,
              accompany: escort[calendar.id],
            })
          }
        />
      )}
      {department && (
        <Modal title="確認委派試鏡" close={() => delegate(undefined)}>
          <p>
            由部門在明日起七天內安排 {department.name} 的試鏡，翌日公布結果。
          </p>
          <div className="stopActions">
            <button onClick={() => delegate(undefined)}>取消</button>
            <button
              disabled={busy}
              onClick={() =>
                act({ op: "schedule", id: department.id, personal: false })
              }
            >
              確認委派
            </button>
          </div>
        </Modal>
      )}
      {waiver && (
        <Modal title="確認放棄錄取" close={() => waive(undefined)}>
          <p>確定要放棄錄取{waiver.name}嗎？確認後無法再發出本次簽約邀約。</p>
          <div className="stopActions">
            <button onClick={() => waive(undefined)}>取消</button>
            <button
              disabled={busy}
              onClick={async () => {
                await send(waiver.event!, {
                  type: "waive",
                  id: v.recruitment.events.find((e) => e.id === waiver.event)!
                    .candidates![0].id,
                });
                waive(undefined);
              }}
            >
              確認放棄
            </button>
          </div>
        </Modal>
      )}
      {error && <p role="alert">{error}</p>}
      {confirm && (
        <Modal
          title={confirm.op === "fire" ? "解僱星探" : "放棄招募"}
          close={() => ask(undefined)}
        >
          <p>
            {confirm.op === "fire"
              ? "確認解僱？既有報告將保留。"
              : "確定放棄這 " +
                ("ids" in confirm ? confirm.ids.length : 0) +
                " 位候選人？"}
          </p>
          <div className="stopActions">
            <button onClick={() => ask(undefined)}>取消</button>
            <button disabled={busy} onClick={() => act(confirm)}>
              確認
            </button>
          </div>
        </Modal>
      )}
      {tab === "自由市場" ? (
        <FreeMarket v={v} busy={busy} act={act} />
      ) : tab === "星探管理" ? (
        <>
          {staff.length === 0 && <p>尚未聘用星探</p>}
          {staff.map((s) => (
            <article className="panel" key={s.person}>
              <strong>
                {s.name} · {s.paused ? "暫停中" : "發掘中"}
              </strong>
              <p>
                {s.age} 歲 · 星探能力 {s.ability}
                <br />
                月薪 {amount(s.salary)}
              </p>
              <div className="channels">
                <select
                  aria-label="負責地區"
                  disabled={busy}
                  value={s.region}
                  onChange={(e) =>
                    act({
                      op: "assign",
                      id: s.person,
                      region: e.target.value as Options["region"],
                    })
                  }
                >
                  {regions.map((r) => (
                    <option
                      key={r}
                      disabled={staff.some(
                        (x) => x.person !== s.person && x.region === r,
                      )}
                    >
                      {r}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="招募性別"
                  disabled={busy}
                  value={s.gender}
                  onChange={(e) =>
                    act({
                      op: "assign",
                      id: s.person,
                      gender: e.target.value as Options["gender"],
                    })
                  }
                >
                  {genders.map((g) => (
                    <option key={g} value={g}>
                      {g === "不限" ? "不限性別" : g + "性"}
                    </option>
                  ))}
                </select>
                <button
                  className={s.paused ? "resumeScout" : "pauseScout"}
                  disabled={busy}
                  onClick={() =>
                    act({ op: "assign", id: s.person, paused: !s.paused })
                  }
                >
                  {s.paused ? "恢復" : "暫停"}
                </button>
                <button onClick={() => ask({ op: "fire", id: s.person })}>
                  解僱
                </button>
              </div>
            </article>
          ))}
          {staff.length < 2 && (
            <>
              <h3>聘用星探 · {staff.length}/2</h3>
              {offers.map((o) => (
                <article key={o.id} className="panel">
                  <strong>
                    {o.legal} · 星探能力 {o.ability}
                  </strong>
                  <p>
                    {o.years} 歲 · 月薪 {amount(o.salary)}
                  </p>
                  <button
                    className="auditionCTA"
                    disabled={busy || (v.cash ?? 0) < o.salary}
                    onClick={() => act({ op: "hire", id: o.id })}
                  >
                    聘用
                  </button>
                </article>
              ))}
            </>
          )}
        </>
      ) : (
        <>
          {tab === "報名資料" && (
            <>
              <Disclosure className="autoInvite">
                <summary>
                  部門自動邀請 <b>{auto && manager ? "開啟" : "關閉"}</b>
                </summary>
                {!manager ? (
                  <p>需聘有新人培育部門主管</p>
                ) : (
                  <>
                    <label>
                      <input
                        type="checkbox"
                        checked={!!auto}
                        disabled={busy}
                        onChange={(e) =>
                          act({
                            op: "auto",
                            value: e.target.checked
                              ? { gender: "不限", focus: "不限" }
                              : undefined,
                          })
                        }
                      />
                      只篩選新收到的報名
                    </label>
                    {auto && (
                      <div className="channels">
                        <select
                          aria-label="自動招募性別"
                          value={auto.gender}
                          disabled={busy}
                          onChange={(e) =>
                            act({
                              op: "auto",
                              value: {
                                ...auto,
                                gender: e.target.value as Options["gender"],
                              },
                            })
                          }
                        >
                          {genders.map((g) => (
                            <option key={g}>{g}</option>
                          ))}
                        </select>
                        <select
                          aria-label="人才需求"
                          value={auto.focus}
                          disabled={busy}
                          onChange={(e) =>
                            act({
                              op: "auto",
                              value: {
                                ...auto,
                                focus: e.target.value as Options["focus"],
                              },
                            })
                          }
                        >
                          {focuses.map((f) => (
                            <option key={f} value={f}>
                              {focusName(f)}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </>
                )}
              </Disclosure>
              <div className="leadSort">
                <select
                  aria-label="性別篩選"
                  value={gender}
                  onChange={(e) => {
                    filter(e.target.value);
                    choose([]);
                  }}
                >
                  {genders.map((g) => (
                    <option key={g} value={g}>
                      {g === "不限" ? "不限性別" : g + "性"}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="報名排序"
                  value={sort}
                  onChange={(e) => order(e.target.value)}
                >
                  {["年齡", "外貌"].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
                <SortDirection asc={asc} onClick={() => flip(!asc)} />
              </div>
              {rows.length > 0 && (
                <>
                  <label className="leadCheck">
                    <input
                      type="checkbox"
                      disabled={busy || !available.length}
                      checked={!!ids.length && ids.length === available.length}
                      ref={(n) => {
                        if (n)
                          n.indeterminate =
                            !!ids.length && ids.length < available.length;
                      }}
                      onChange={(e) =>
                        choose(e.target.checked ? available : [])
                      }
                    />
                    全選 · 已選 {ids.length} 位
                  </label>
                </>
              )}
            </>
          )}
          {!market && !scout && !trials && !!rows.length && actions(ids)}
          {!rows.length && <p>目前沒有資料</p>}
          <div>
            {rows.map((l) => {
              const event = v.recruitment.events.find((e) => e.id === l.event);
              const t = event?.candidates?.[0];
              const latest = !!(
                (trials || historyTab) &&
                event &&
                t &&
                (event.result || t.record?.personal)
              );
              return (
                <article
                  key={l.id}
                  id={l.id}
                  className="panel"
                  data-disclosure-row=""
                >
                  {!scout && !trials && l.status === "待處理" && (
                    <label className="leadCheck">
                      <input
                        type="checkbox"
                        disabled={busy || !available.includes(l.id)}
                        checked={ids.includes(l.id)}
                        onChange={(e) =>
                          choose(
                            e.target.checked
                              ? [...ids, l.id]
                              : ids.filter((id) => id !== l.id),
                          )
                        }
                      />
                      選取 {l.name}
                    </label>
                  )}
                  <Disclosure>
                    <summary>
                      <span className="candidateBio">
                        <Portrait id={l.portrait} size="screen" />
                        <span>
                          <b>{l.name}</b>
                          {l.gender} · {l.age} 歲 · {l.nationality}
                          <br />
                          外貌 {l.looks.text}
                        </span>
                      </span>
                      <span className="leadData">
                        <span>狀態</span>
                        <b>{l.stage}</b>
                        {!market && !scout && !trials && (
                          <>
                            <span>提交作品</span>
                            <b>{l.method}</b>
                          </>
                        )}
                        {!trials &&
                          !historyTab &&
                          Object.entries(l.estimates).map(([i, r]) => (
                            <span className="leadDatum" key={i}>
                              <span>{skills[+i]}預估</span>
                              <b>{r.join("–")}</b>
                            </span>
                          ))}
                        {l.trial && event ? (
                          <>
                            <span>試鏡日期</span>
                            <b>{date(l.trial)}</b>
                            <span>執行方式</span>
                            <b>{l.personal ? "親自試鏡" : "部門試鏡"}</b>
                            {!t?.record?.lost && (
                              <>
                                <span>結果公布</span>
                                <b>
                                  {date(
                                    event.result ||
                                      (l.personal ? l.trial : event.end),
                                  )}
                                </b>
                              </>
                            )}
                          </>
                        ) : (
                          <>
                            <span>
                              {market ? "邀請" : scout ? "報告" : "報名"}日期
                            </span>
                            <b>{date(l.date)}</b>
                            {l.status === "待處理" && (
                              <>
                                <span>處理期限</span>
                                <b>{date(l.until)}</b>
                              </>
                            )}
                          </>
                        )}
                      </span>
                    </summary>
                    {latest ? (
                      <Details t={t!} e={event!} />
                    ) : (
                      <>
                        <dl className="applicantFacts">
                          <dt>出生日期</dt>
                          <dd>{date(l.birth)}</dd>
                          <dt>出生地／成長地</dt>
                          <dd>
                            {l.born}／{l.raised}
                          </dd>
                          <dt>母語</dt>
                          <dd>{l.native}</dd>
                          <dt>現居地</dt>
                          <dd>{l.residence}</dd>
                          <dt>{l.looks.label}</dt>
                          <dd>{l.looks.detail}</dd>
                        </dl>
                        {market ? null : scout ? (
                          <>
                            <h4>發掘資訊</h4>
                            {l.discovery ? (
                              <div className="leadData">
                                <span>發掘星探</span>
                                <b>{l.discovery.name}</b>
                                <span>發掘地點</span>
                                <b>{l.discovery.place}</b>
                              </div>
                            ) : (
                              <p>{l.method} · 星探及地點未記錄</p>
                            )}
                          </>
                        ) : (
                          <>
                            <h4>自我介紹</h4>
                            <p>{l.description}</p>
                            <h4>報名動機</h4>
                            {l.motives.map((m) => (
                              <p key={m}>{m}</p>
                            ))}
                          </>
                        )}
                        <h4>{scout || market ? "能力預估" : "提交作品"}</h4>
                        {Object.entries(l.estimates).map(([i, r]) => (
                          <div className="leadWork" key={i}>
                            <strong>
                              {skills[+i]}
                              {scout || market
                                ? ""
                                : i === "5"
                                  ? "作品"
                                  : "影片"}
                            </strong>
                            {l.works?.[+i] && <p>{l.works[+i]}</p>}
                            <small>預估範圍 {r.join("–")}</small>
                          </div>
                        ))}
                        {scout && (
                          <>
                            <h4>星探觀察紀錄</h4>
                            <p>{l.description}</p>
                            {l.reaction && (
                              <>
                                <h4>候選人反應</h4>
                                <p>{l.reaction}</p>
                              </>
                            )}
                          </>
                        )}
                      </>
                    )}
                    {l.refusal && (
                      <>
                        <h4>試鏡邀約回覆</h4>
                        <p>{l.refusal}</p>
                      </>
                    )}
                    {scout && l.event && !latest && (
                      <>
                        <h4>試鏡邀約回覆</h4>
                        <p>已接受試鏡邀約</p>
                      </>
                    )}
                  </Disclosure>
                  {l.status === "待處理" && actions([l.id])}
                  {trials && l.status === "待安排" && (
                    <>
                      {manager && (
                        <label>
                          <input
                            type="checkbox"
                            checked={!!escort[l.id]}
                            onChange={(e) =>
                              setEscort({ ...escort, [l.id]: e.target.checked })
                            }
                          />
                          親自試鏡時由主管陪同
                        </label>
                      )}
                      <div className="channels">
                        {[true, false].map((personal) => (
                          <button
                            key={String(personal)}
                            disabled={busy}
                            onClick={() => (personal ? show(l) : delegate(l))}
                          >
                            {personal ? "親自試鏡" : "交由部門"}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                  {trials && event && t && !t.record?.lost && (
                    <TrialActions
                      e={event}
                      busy={busy}
                      send={send}
                      waive={() => waive(l)}
                    />
                  )}
                </article>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}

function TrialActions({
  e,
  busy,
  send,
  waive,
}: Control & { e: View["recruitment"]["events"][number]; waive: () => void }) {
  const [pay, set] = useState(500000);
  const { id, record: a } = e.candidates![0];
  const offer = a?.offer;
  if (e.closed || offer) return offer ? <SigningReply {...offer} /> : null;
  if (e.result && a?.pass && !a.waived && !a.lost)
    return (
      <>
        <div className="leadData">
          <span>簽約意願</span>
          <b>{a.willingness?.[(e.allowance ?? pay) / 500000]}</b>
          <span>邀約期限</span>
          <b>{date(e.deadline)}</b>
        </div>
        <small>
          三年合約，提供宿舍、禁止戀愛、不保證出道，未成年需監護人同意。
        </small>
        <label className="leadPay">
          每月津貼
          <select
            disabled={busy || e.allowance !== undefined}
            value={e.allowance ?? pay}
            onChange={(x) => set(+x.target.value)}
          >
            {[0, 500000, 1000000].map((n) => (
              <option value={n} key={n}>
                {n / 10000} 萬韓元
              </option>
            ))}
          </select>
        </label>

        <div className="channels">
          <button disabled={busy} onClick={waive}>
            放棄錄取
          </button>
          <button
            disabled={busy}
            className="auditionCTA"
            onClick={() =>
              send(e.id, {
                type: "invite",
                ids: [id],
                allowance: e.allowance ?? pay,
              })
            }
          >
            發出簽約邀約
          </button>
        </div>
      </>
    );
  return (
    <div className="channels">
      {e.daily?.next && (
        <button
          disabled={busy}
          className="auditionCTA"
          onClick={() => send(e.id, { type: "start", id })}
        >
          開始試鏡
        </button>
      )}
      {e.remainingPersonal && (
        <button
          disabled={busy}
          onClick={() => send(e.id, { type: "delegate" })}
        >
          交由部門
        </button>
      )}
      {!!e.assignable.length && (
        <button
          disabled={busy}
          onClick={() => send(e.id, { type: "take", ids: [id] })}
        >
          改為親自試鏡
        </button>
      )}
    </div>
  );
}
function TrialCalendar({
  v,
  row,
  close,
  select,
}: {
  v: View;
  row: Row;
  close: () => void;
  select: (n: number) => void;
}) {
  const [n, pick] = useState(0);
  const days = Array.from({ length: 7 }, (_, i) => plusDays(v.date, i + 1));
  const events = v
    .calendar(days[0], days[6])
    .filter(
      (x) => !["生日", "一般資訊"].includes(x.category) && x.status !== "取消",
    );
  const list = events.filter((x) => x.date === days[n - 1]);
  return (
    <Modal title="選擇試鏡日期" close={close}>
      <p>{row.name} · 明日起七日內可選，● 表示已有行程。</p>
      <div className="leadWeek">
        {days.map((d, i) => (
          <button
            key={d}
            aria-pressed={i + 1 === n}
            onClick={() => pick(i + 1)}
          >
            週{"日一二三四五六"[new Date(d).getUTCDay()]}
            <br />
            {d.slice(5).replace("-", ".")}
            {events.some((x) => x.date === d) && " ●"}
          </button>
        ))}
      </div>
      {n > 0 && (
        <>
          <h4>{date(days[n - 1])}</h4>
          {list.length ? (
            list.map((x, i) => <p key={i}>{date(x.title)}</p>)
          ) : (
            <p>當日暫無重要行程</p>
          )}
        </>
      )}
      <div className="stopActions">
        <button onClick={close}>取消</button>
        <button
          disabled={!n}
          onClick={() => {
            select(n);
            close();
          }}
        >
          確認日期
        </button>
      </div>
    </Modal>
  );
}
