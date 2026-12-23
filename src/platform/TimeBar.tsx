import { useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronsRight } from "lucide-react";
import {
  type Advance,
  begin,
  dateRange,
  nextDate,
  resolveDecision,
  runner,
} from "../engine/time";
import { weekday, daysBetween } from "../engine/calendar";
import type { World } from "../engine/model";
import { slot } from "../save";
import { Modal } from "./Common";
type Progress = { date: string; target: string; stage: string };
export function TimeBar({
  world,
  update,
}: {
  world: World;
  update: (w: World) => void;
}) {
  const [options, open] = useState(false),
    [date, select] = useState(""),
    [error, fail] = useState("");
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
  const { min, max } = dateRange(world.gameDate);
  const outOfRange = date < min || date > max;
  const c = world.clock,
    pending = c?.agenda.find((a) => a.id === c.pending),
    next = nextDate(world);
  async function run(mode?: Advance, cancel = false) {
    if (active.current) return;
    let draft: ReturnType<typeof begin>;
    try {
      draft = pending ? resolveDecision(world, pending.id) : begin(world, mode);
    } catch {
      fail("請選擇有效且晚於目前的日期。");
      return;
    }
    active.current = true;
    stop.current = cancel;
    open(false);
    fail("");
    const target = draft.clock.target!;
    const status = (stage: string) =>
      show({ date: draft.gameDate, target, stage });
    let checkpoint = world;
    async function commit() {
      const stored = await slot(
        draft,
        world.worldSeed,
        undefined,
        checkpoint.saveRevision ?? 0,
      );
      if (!stored) throw Error();
      checkpoint = stored;
    }
    try {
      status(pending ? "儲存決策中" : "儲存推進前進度");
      await commit();
      // Never let a failed final write mutate the last successful checkpoint.
      draft = begin(checkpoint);
      const step = runner(draft);
      for (;;) {
        const result = step(28, stop.current);
        if (result !== "running") break;
        status("逐日結算中");
        await new Promise<void>((ok) => requestAnimationFrame(() => ok()));
      }
      status("儲存進度中");
      await commit();
    } catch {
      fail(
        checkpoint === world
          ? "存檔失敗，未開始推進。請重新載入並確認儲存空間。"
          : "推進未能完成，已保留最近一次成功存檔。請重新載入。",
      );
    } finally {
      if (mounted.current) {
        update(checkpoint);
        show(undefined);
      }
      active.current = false;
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
        <button
          disabled={!!progress || !!pending}
          onClick={() => run(c?.target ? undefined : "week")}
        >
          <ChevronsRight size={16} />
          {c?.target ? "繼續推進" : "推進至下週"}
        </button>
        {c?.target && !pending && (
          <button
            disabled={!!progress}
            onClick={() => {
              void run(undefined, true);
            }}
          >
            停止
          </button>
        )}
        {!c?.target && (
          <button
            aria-label="其他推進方式"
            disabled={!!progress}
            onClick={() => {
              select("");
              open(true);
            }}
          >
            <ChevronDown size={18} />
          </button>
        )}
      </div>
      {options && (
        <Modal title="時間推進" close={() => open(false)}>
          <div className="timeChoices">
            <button onClick={() => run("day")}>推進一天</button>
            <button onClick={() => run("month")}>推進一個月</button>
            <button disabled={!next} onClick={() => run("next")}>
              下一個重要行程 · {next ?? "尚無行程"}
            </button>
            <label>
              指定日期
              <input
                type="date"
                value={date}
                min={min}
                max={max}
                aria-describedby="time-range"
                aria-invalid={!!date && outOfRange}
                onChange={(e) => select(e.target.value)}
              />
            </label>
            <small id="time-range">
              可選範圍：{min} 至 {max}
            </small>
            {date && outOfRange && (
              <span role="alert">
                請選擇上述範圍內的日期，最遠可推進一個曆月。
              </span>
            )}
            <button
              disabled={!date || outOfRange}
              onClick={() => run({ date })}
            >
              推進至指定日期
            </button>
          </div>
        </Modal>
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
          <p>原定推進至 {c?.target}</p>
          <button onClick={() => run()}>確認處理並繼續</button>
        </Modal>
      )}
    </div>
  );
}
