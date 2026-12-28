import { lockLead } from "../engine/intake";
import { signingDeadline, resolveSigning } from "../engine/signingDeadline";
import { gameDateText } from "./format";
import { href, goTo } from "./routes";
import { blockingAudition, daily } from "../engine/audition";
import { useEffect, useRef, useState } from "react";
import { Lock, ChevronsRight } from "lucide-react";
import { type Advance, begin, resolveDecision, runner } from "../engine/time";
import { weekday, daysBetween } from "../engine/calendar";
import type { World } from "../engine/model";
import { commit as persist, message } from "../save";
import { Modal, StopDates } from "./Common";
type Progress = { date: string; target: string; stage: string };
export function TimeBar({
  world,
  send,
  saveId,
  busy,
  lock,
  update,
}: {
  world: World;
  send: import("./Audition").Control["send"];
  saveId: string;
  busy: boolean;
  lock: (value: boolean) => boolean;
  update: (w: World) => void;
}) {
  const [error, fail] = useState("");
  const [progress, show] = useState<Progress>();
  const active = useRef(false),
    mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const [notice, explain] = useState<{ target?: string }>();
  const block = blockingAudition(world);
  const day = daily(block?.process, world.gameDate);
  const lead = lockLead(world);
  const waiting = !!lead || !!block || !!world.clock?.pending;
  const reason = world.clock?.pending
    ? "緊急決策待處理"
    : lead && !block
      ? "請先安排今日接受邀請的試鏡"
      : !block?.process?.end
        ? "初選報告尚未處理"
        : block.process.result
          ? "試鏡結果待確認"
          : "今日試鏡尚未完成";
  const destination = block && href("人才招募/" + block.id);
  const go = day?.next ? "前往試鏡" : "前往選秀報告";
  const c = world.clock,
    pending = c?.agenda.find((a) => a.id === c.pending);
  const [hidden, hide] = useState<string>();
  async function handleBlock() {
    if (!block && lead) {
      goTo(href("人才招募/" + lead.source + "/試鏡與簽約/" + lead.id));
      return;
    }
    if (!block || busy || pending) return;
    if (block.source && block.source !== "星探發掘") goTo(destination!);
    else if (day?.next && !block.process?.active)
      await send(block.id, { type: "start", id: day.next });
    else {
      if (block.process?.reviewDue) await send(block.id, { type: "dismiss" });
      location.hash = destination!;
    }
    explain(undefined);
  }
  const due =
    c?.signingTarget &&
    !world.recruitment?.events.some(
      (e) => e.process?.repliesOn === world.gameDate,
    )
      ? signingDeadline(world)
      : undefined;
  async function run(mode?: Advance, choice?: "skip" | "handle") {
    if (active.current) return;
    let draft: World;
    try {
      draft =
        choice && due
          ? resolveSigning(world, due.id, choice === "skip")
          : pending
            ? resolveDecision(world, pending.id)
            : begin(world, mode);
    } catch {
      fail("無法開始推進，請確認目前的存檔進度。");
      return;
    }
    if (!lock(true)) return;
    active.current = true;

    fail("");
    const target = draft.clock!.target ?? world.gameDate;
    // Only the live simulation draft owns a destination, never the preflight save.
    if (!choice) delete draft.clock!.target;
    const status = (stage: string) =>
      show({ date: draft.gameDate, target, stage });
    let checkpoint = world;
    const boundaries: Partial<Record<"week" | "month", World>> = {};
    async function commit() {
      checkpoint = await persist(saveId, checkpoint, draft, boundaries);
    }
    try {
      if (choice && !draft.clock!.target) {
        status("儲存簽約安排");
        await commit();
        if (choice === "handle" && due && mounted.current)
          goTo(href("人才招募/" + due.id));
        return;
      }
      // The paused date is already durable. Commit the waiver and remaining days together.
      if (!choice) {
        status(pending ? "儲存決策中" : "儲存推進前進度");
        await commit();
        // Never let a failed final write mutate the last successful checkpoint.
        if (pending) return;
      }
      const working = choice ? begin(draft) : begin(checkpoint, mode);
      draft = working;
      const step = runner(working);
      for (;;) {
        const before = draft.gameDate;
        const result = step(1);
        if (before !== draft.gameDate) {
          const week = weekday(draft.gameDate) === 0,
            month = draft.gameDate.endsWith("-01");
          if (week || month) {
            const boundary = working.clock.target ? begin(working) : working;
            delete boundary.clock.target;
            if (week) boundaries.week = boundary;
            if (month) boundaries.month = boundary;
          }
        }
        if (result !== "running") break;
        status("逐日結算中");
        await new Promise<void>((ok) => requestAnimationFrame(() => ok()));
      }
      status("儲存進度中");
      await commit();
      // Only announce a committed arrival. Reports and emergencies own their dialogs.
      const event = blockingAudition(checkpoint);
      if (
        mounted.current &&
        event &&
        !event.process?.popup &&
        !checkpoint.clock?.pending &&
        checkpoint.gameDate !== world.gameDate
      )
        explain({ target });
    } catch (e) {
      fail(
        message(e) +
          (checkpoint === world
            ? "存檔失敗，未開始推進。請重新載入並確認儲存空間。"
            : "推進未能完成，已保留最近一次成功存檔。請重新載入。"),
      );
    } finally {
      if (mounted.current) {
        update(checkpoint);
        show(undefined);
      }
      active.current = false;
      lock(false);
    }
  }
  const total = progress ? daysBetween(world.gameDate, progress.target) : 0;
  return (
    <div className="datebar">
      <time dateTime={world.gameDate}>
        {gameDateText(world.gameDate)} 星期
        {"日一二三四五六"[weekday(world.gameDate)]}
        <small>第 {world.weekIndex + 1} 週</small>
      </time>
      <div className="timeActions">
        {waiting ? (
          ["推進一日", "推進至下週日"].map((label) => (
            <button key={label} className="lockedTime" disabled>
              <Lock size={14} />
              {label}
            </button>
          ))
        ) : (
          <>
            <button disabled={busy || !!progress} onClick={() => run("day")}>
              推進一日
            </button>
            <button
              className="advancePrimary"
              disabled={busy || !!progress}
              onClick={() => run("week")}
            >
              <ChevronsRight size={16} />
              推進至下週日
            </button>
          </>
        )}
      </div>
      {waiting && (
        <div className="lockReason">
          {reason}{" "}
          {pending ? (
            <button disabled={busy} onClick={() => hide(undefined)}>
              前往處理
            </button>
          ) : (
            <button disabled={busy} onClick={handleBlock}>
              {lead && !block ? "安排試鏡" : go}
            </button>
          )}
        </div>
      )}
      {!world.intake?.alerts.length &&
        !world.recruitment?.events.some(
          (e) => e.process?.repliesOn === world.gameDate,
        ) &&
        notice &&
        block &&
        !pending &&
        !block.process?.popup &&
        !progress && (
          <Modal
            title={
              notice.target && notice.target > world.gameDate
                ? "時間推進已中斷"
                : "今日試鏡"
            }
            close={() => explain(undefined)}
          >
            <strong>{reason}</strong>
            <p>{block.name}</p>
            {day && (
              <p>
                試鏡第 {day.index} / {day.count} 日 · 今日共 {day.total}{" "}
                位候選人
              </p>
            )}
            <StopDates
              date={world.gameDate}
              target={notice.target ?? world.gameDate}
            />
            <div className="stopActions">
              <button onClick={() => explain(undefined)}>稍後處理</button>
              <button disabled={busy} onClick={handleBlock}>
                {lead && !block ? "安排試鏡" : go}
              </button>
            </div>
          </Modal>
        )}
      {!world.intake?.alerts.length &&
        due &&
        !progress &&
        !error &&
        !waiting && (
          <Modal locked focusTitle title="簽約期限提醒" close={() => {}}>
            <strong>{due.name}</strong>
            <p>今天是本次選秀的簽約邀約截止日，仍有候選人尚未處理。</p>
            <p>
              簽約邀約期限：{gameDateText(due.deadline)}
              <br />
              尚未處理：{due.ids.length} 位
            </p>
            <div className="stopActions deadlineActions">
              <button disabled={busy} onClick={() => run(undefined, "skip")}>
                略過並繼續推進
              </button>
              <button disabled={busy} onClick={() => run(undefined, "handle")}>
                處理簽約邀約
              </button>
            </div>
          </Modal>
        )}
      {progress && (
        <Modal title={progress.stage} locked close={() => {}}>
          <p aria-live="polite">
            {gameDateText(progress.date)} → {gameDateText(progress.target)}
          </p>
          <progress
            max={Math.max(1, total)}
            value={daysBetween(world.gameDate, progress.date)}
          />
        </Modal>
      )}
      {!progress && error && (
        <Modal title="時間推進失敗" close={() => fail("")}>
          <p role="alert">{error}</p>
        </Modal>
      )}
      {!progress && !error && pending && hidden !== pending.id && (
        <Modal
          title={c?.interruptedTo ? "時間推進已中斷" : "緊急決策"}
          close={() => hide(pending.id)}
        >
          <strong>緊急決策待處理</strong>
          <p>{gameDateText(pending.title)}</p>
          <StopDates
            date={world.gameDate}
            target={c?.interruptedTo ?? world.gameDate}
          />
          <div className="stopActions">
            <button onClick={() => hide(pending.id)}>稍後處理</button>
            <button disabled={busy} onClick={() => run()}>
              確認處理
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
