import { useState } from "react";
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
import { link, type Control } from "./Audition";

type Row = View["intake"]["reports"][number];
export function Channels({
  v,
  source,
  send,
  busy,
}: Control & { v: View; source: Channel }) {
  const { staff, offers, manager, auto } = v.intake;
  const scout = source === "星探發掘";
  const reports = v.intake.reports.filter((l) => l.source === source);
  const tabs = scout
    ? ["星探管理", "星探報告", "試鏡與簽約", "歷史紀錄"]
    : ["報名資料", "試鏡與簽約"];
  const [tab, setTab] = useVisitState(
    "intakeTab",
    reports.some((l) => l.status === "待安排")
      ? "試鏡與簽約"
      : scout && reports.some((l) => l.status === "待處理")
        ? "星探報告"
        : tabs[0],
  );
  const [sort, order] = useVisitState("sortLead", "日期"),
    [asc, flip] = useVisitState("leadAsc", false);
  const [gender, filter] = useVisitState("leadGender", "不限");
  const [selected, choose] = useVisitState<string[]>("batch", []);
  const [error, fail] = useState("");
  const [confirm, ask] = useState<Input>();
  const [escort, setEscort] = useState<Record<string, boolean>>({});
  const [days, setDays] = useState<Record<string, number>>({});
  const history = tab === "歷史紀錄",
    trials = tab === "試鏡與簽約";
  const value = (l: Row) =>
    sort === "年齡"
      ? l.age
      : sort === "外貌"
        ? l.looks.actual
        : Date.parse(l.date);
  const rows = reports
    .filter((l) =>
      history
        ? l.closed ||
          ["已到期", "已放棄", "拒絕試鏡", "另簽他社", "已失效"].includes(
            l.status,
          )
        : trials
          ? !l.closed && (!!l.event || ["待安排", "待回覆"].includes(l.status))
          : l.status === "待處理" &&
            (scout || gender === "不限" || gender === l.gender),
    )
    .sort((a, b) => (value(a) - value(b)) * (asc ? 1 : -1));
  const ids = rows.filter((l) => selected.includes(l.id)).map((l) => l.id);
  async function act(input: Input) {
    if (busy) return;
    fail("");
    try {
      await send("", { type: "intake", input });
      ask(undefined);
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
      {tab === "星探管理" ? (
        <>
          {staff.length === 0 && <p>尚未聘用星探</p>}
          {staff.map((s) => (
            <article className="panel" key={s.person}>
              <strong>
                {s.name} · {s.paused ? "暫停中" : "發掘中"}
              </strong>
              <p>
                {s.age} 歲 · {s.nationality} · 星探能力 {s.ability}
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
                    {o.years} 歲 · {o.identity.nationality} · 月薪{" "}
                    {amount(o.salary)}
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
              <Disclosure>
                <summary>
                  部門自動邀請 · {auto && manager ? "已啟用" : "關閉"}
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
                  aria-label="報名排序"
                  value={sort}
                  onChange={(e) => order(e.target.value)}
                >
                  {["日期", "年齡", "外貌"].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
                <button onClick={() => flip(!asc)}>
                  {asc ? "升冪" : "降冪"}
                </button>
                <select
                  aria-label="性別篩選"
                  value={gender}
                  onChange={(e) => filter(e.target.value)}
                >
                  {genders.map((g) => (
                    <option key={g} value={g}>
                      {g === "不限" ? "不限性別" : g + "性"}
                    </option>
                  ))}
                </select>
              </div>
              {rows.length > 0 && (
                <>
                  <small>已選 {ids.length} 位</small>
                  {actions(ids)}
                </>
              )}
            </>
          )}
          {!rows.length && <p>目前沒有資料</p>}
          <div>
            {rows.map((l) => (
              <article key={l.id} className="panel" data-disclosure-row="">
                <Disclosure>
                  <summary>
                    <span className="candidateBio">
                      <Portrait id={l.portrait} size="screen" />
                      <span>
                        <b>{l.name}</b>
                        {l.gender} · {l.age} 歲 · {l.nationality}
                        <br />
                        {l.looks.detail} · 外貌 {l.looks.text}
                      </span>
                    </span>
                    <small>
                      {l.method} · {l.status}
                    </small>
                    {(!scout || trials) &&
                      Object.entries(l.estimates).map(([i, r]) => (
                        <small key={i}>
                          {skills[+i]}預估 {r.join("–")}
                        </small>
                      ))}
                    <small>
                      {date(l.date)} 至 {date(l.until)}
                    </small>
                  </summary>
                  <p>
                    {[l.local, l.roman]
                      .filter((x) => x && x !== l.name)
                      .join(" · ")}
                    <br />
                    生日 {date(l.birth)}
                    <br />
                    國籍 {l.nationality}
                    <br />
                    出生地／成長地 {l.born}／{l.raised}
                    <br />
                    母語 {l.native}
                  </p>
                  {scout &&
                    !trials &&
                    Object.entries(l.estimates).map(([i, r]) => (
                      <small key={i}>
                        {skills[+i]}預估 {r.join("–")}
                      </small>
                    ))}
                  {!scout && <p>報名動機 · {l.motives.join("、")}</p>}
                  <p>{l.description}</p>
                </Disclosure>
                {l.status === "待處理" && (
                  <>
                    {!scout && (
                      <label>
                        <input
                          type="checkbox"
                          checked={selected.includes(l.id)}
                          onChange={(e) =>
                            choose(
                              e.target.checked
                                ? [...selected, l.id]
                                : selected.filter((x) => x !== l.id),
                            )
                          }
                        />{" "}
                        選取 {l.name}
                      </label>
                    )}
                    {actions([l.id])}
                  </>
                )}
                {l.status === "待安排" && (
                  <>
                    <select
                      aria-label="試鏡日期"
                      value={days[l.id] ?? 1}
                      onChange={(e) =>
                        setDays({ ...days, [l.id]: +e.target.value })
                      }
                    >
                      {Array.from({ length: 7 }, (_, i) => (
                        <option value={i + 1} key={i}>
                          {date(plusDays(v.date, i + 1))}
                        </option>
                      ))}
                    </select>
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
                          onClick={() =>
                            act({
                              op: "schedule",
                              id: l.id,
                              personal,
                              accompany: escort[l.id],
                              days: days[l.id] ?? 1,
                            })
                          }
                        >
                          {personal ? "親自試鏡" : "交由部門"}
                        </button>
                      ))}
                    </div>
                  </>
                )}
                {l.event && (
                  <a href={link(l.event)}>
                    {l.closed
                      ? "查看結果"
                      : l.status === "已安排"
                        ? date(l.trial) +
                          (l.personal ? " 親自試鏡" : " 部門試鏡")
                        : "查看試鏡及簽約"}{" "}
                    ›
                  </a>
                )}
              </article>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
