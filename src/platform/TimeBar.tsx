import { interrupted } from "../engine/audition";
import { useEffect, useRef, useState } from "react";
import { ChevronsRight } from "lucide-react";
import {
  type Advance,
  begin,
  hasLongTarget,
  resolveDecision,
  runner,
} from "../engine/time";
import { weekday, daysBetween } from "../engine/calendar";
import type { World } from "../engine/model";
import { commit as persist, message } from "../save";
import { Modal } from "./Common";
type Progress = { date: string; target: string; stage: string };
export function TimeBar({
  world,
  saveId,
  busy,
  lock,
  update,
}: {
  world: World;
  saveId: string;
  busy: boolean;
  lock: (value: boolean) => boolean;
  update: (w: World) => void;
}) {
  const [error, fail] = useState("");
  const [progress, show] = useState<Progress>();
  const active = useRef(false),
    stop = useRef(false),
    mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      stop.current = true;
    };
  }, []);
  const waiting = !world.clock?.pending && interrupted(world);
  const legacy = hasLongTarget(world);
  const c = world.clock,
    pending = c?.agenda.find((a) => a.id === c.pending),
    resumeLabel = legacy ? "完成當日" : "繼續推進";
  async function run(mode?: Advance, cancel = false) {
    if (active.current) return;
    let draft: ReturnType<typeof begin>;
    try {
      draft = pending ? resolveDecision(world, pending.id) : begin(world, mode);
    } catch {
      fail("無法開始推進，請確認目前的存檔進度。");
      return;
    }
    if (!lock(true)) return;
    active.current = true;
    stop.current = cancel;

    fail("");
    const target = draft.clock.target!;
    const status = (stage: string) =>
      show({ date: draft.gameDate, target, stage });
    let checkpoint = world;
    const boundaries: Partial<Record<"week" | "month", World>> = {};
    async function commit() {
      checkpoint = await persist(saveId, checkpoint, draft, boundaries);
    }
    try {
      status(pending ? "儲存決策中" : "儲存推進前進度");
      await commit();
      // Never let a failed final write mutate the last successful checkpoint.
      draft = begin(checkpoint);
      const step = runner(draft);
      for (;;) {
        const before = draft.gameDate;
        const result = step(1, stop.current);
        if (before !== draft.gameDate) {
          const week = weekday(draft.gameDate) === 0,
            month = draft.gameDate.endsWith("-01");
          if (week || month) {
            const boundary = draft.clock.target ? begin(draft) : draft;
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
        {world.gameDate.replaceAll("-", ".")} 星期
        {"日一二三四五六"[weekday(world.gameDate)]}
        <small>第 {world.weekIndex + 1} 週</small>
      </time>
      <div className="timeActions">
        {c?.target ? (
          !pending && (
            <button
              disabled={waiting || busy || !!progress}
              onClick={() => run(undefined, true)}
            >
              停止
            </button>
          )
        ) : (
          <button
            disabled={waiting || busy || !!progress}
            onClick={() => run("day")}
          >
            推進一日
          </button>
        )}
        <button
          className="advancePrimary"
          disabled={waiting || busy || !!progress || !!pending}
          onClick={() => run(c?.target ? undefined : "week")}
        >
          <ChevronsRight size={16} />
          {c?.target ? resumeLabel : "推進至下週"}
        </button>
      </div>
      {waiting && <small>請先處理選秀報告或完成親自試鏡</small>}
      {legacy && !pending && (
        <small>舊存檔目標超過七天，續行只完成當日結算。</small>
      )}
      {progress && (
        <Modal title={progress.stage} locked close={() => {}}>
          <p aria-live="polite">
            {progress.date} → {progress.target}
          </p>
          <progress
            max={total}
            value={daysBetween(world.gameDate, progress.date)}
          />
          <button
            disabled={progress.stage === "儲存進度中"}
            onClick={() => {
              stop.current = true;
            }}
          >
            停止推進
          </button>
        </Modal>
      )}
      {!progress && error && (
        <Modal title="時間推進失敗" close={() => fail("")}>
          <p role="alert">{error}</p>
        </Modal>
      )}
      {!progress && !error && pending && (
        <Modal title="緊急決策" locked close={() => {}}>
          <p>
            {world.gameDate} · {pending.title}
          </p>
          <p>
            {legacy
              ? "舊存檔目標超過七天，處理後只完成當日結算。"
              : "原定推進至 " + c?.target}
          </p>
          <button onClick={() => run()}>
            {legacy ? "確認處理並完成當日" : "確認處理並繼續"}
          </button>
        </Modal>
      )}
    </div>
  );
}
