import { useState } from "react";
import { Check } from "lucide-react";
import { levels, scenarios, rules } from "../data/balance";
import { amount } from "../platform/format";
import { unit } from "../data/balance";
import { generate } from "../engine/world";
import type { Setup, World } from "../engine/model";

import { create, message } from "../save";
import { Swatches } from "./Swatches";
const titles = [
  "選擇開局模式",
  "選擇遊戲難度",
  "打造公司品牌",
  "確認公司資訊",
  "生成初始世界",
];
const money = (n: number) => amount(n * unit);
type Resources = Record<"cash" | "artists" | "trainees" | "debt", number>;
function resources({ cash, artists, trainees, debt }: Resources) {
  return [
    { label: "初始資金", value: money(cash) },
    { label: "已出道藝人", value: artists + " 人" },
    { label: "練習生", value: trainees + " 人" },
    {
      label: "初始債務",
      value: debt ? money(debt) : "無債務",
      className: debt ? "debt" : undefined,
    },
  ];
}
import { validCEO } from "../engine/ceo";
function Details({
  ceo,
  name,
  mode,
  difficulty,
  cash,
  debt,
  artists,
  trainees,
  staff,
}: Omit<Setup, "color"> & {
  cash: number;
  debt: number;
  artists: number;
  trainees: number;
  staff: number;
}) {
  return (
    <>
      <h3>
        <i className="dot" />
        {name}
      </h3>
      <p>
        CEO　{ceo} · {scenarios[mode].name}　／　{levels[difficulty].name}
      </p>
      <dl>
        {resources({ cash, artists, trainees, debt }).map(
          ({ label, value, className }) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd className={className}>{value}</dd>
            </div>
          ),
        )}
        <div>
          <dt>核心員工</dt>
          <dd>{staff} 人</dd>
        </div>
      </dl>
    </>
  );
}
export function Wizard({
  color,
  preview,
  cancel,
  done,
}: {
  color: string;
  preview: (s: string) => void;
  cancel: () => void;
  done: (w: World, id: string) => void;
}) {
  const [step, go] = useState(0),
    [mode, select] = useState(0),
    [difficulty, level] = useState<Setup["difficulty"]>("normal"),
    [ceo, setCEO] = useState(""),
    [name, rename] = useState(""),
    [error, fail] = useState("");
  const s = scenarios[mode];
  function move(next: number) {
    go(next);
    fail("");
    window.scrollTo(0, 0);
  }
  async function next() {
    if (
      step === 2 &&
      (!name.trim() ||
        Array.from(name.trim()).length > rules.nameLimit ||
        /[\u0000-\u001f\u200b-\u200f]/.test(name))
    )
      return fail("請輸入 1 至 " + rules.nameLimit + " 個可見字元的公司名稱。");
    if (step === 2 && !validCEO(ceo))
      return fail("請輸入 1 至 80 個字元的 CEO 姓名。");
    if (step < 3) return move(step + 1);
    move(4);
    await new Promise((resolve) => setTimeout(resolve, 100));
    try {
      const w = generate(
        { ceo, name: name.trim(), difficulty, mode, color },
        crypto.getRandomValues(new Uint32Array(1))[0],
      );
      const { world, entry } = await create(w);
      done(world, entry.id);
    } catch (e) {
      move(3);
      fail(message(e));
    }
  }
  return (
    <section className="game">
      <div className="heading">
        <strong>新遊戲　{step + 1} / 5</strong>
        {step < 4 && <button onClick={cancel}>取消</button>}
      </div>
      <progress max={5} value={step + 1} />
      <h2 aria-live="polite">{titles[step]}</h2>
      {step === 0 && (
        <p>
          本作為架空歷史。部分團名與粉絲名稱取自現實，所有角色、作品與事件均為虛構。
        </p>
      )}
      {step === 0 &&
        scenarios.map((v, i) => (
          <button
            className="choice scenario"
            key={v.name}
            aria-pressed={mode === i}
            onClick={() => select(i)}
          >
            <span className="heading">
              {v.name}
              {mode === i && <Check size={20} aria-hidden="true" />}
            </span>
            <span className="resource-grid">
              {resources(v).map(({ label, value, className }) => (
                <span key={label}>
                  <small>{label}</small>
                  <strong className={className}>{value}</strong>
                </span>
              ))}
            </span>
          </button>
        ))}
      {step === 1 &&
        (Object.keys(levels) as Setup["difficulty"][]).map((k) => (
          <button
            key={k}
            className="choice"
            aria-pressed={difficulty === k}
            onClick={() => level(k)}
          >
            {levels[k].name}
            {difficulty === k && <Check />}
          </button>
        ))}
      {step === 2 && (
        <>
          <label>
            公司名稱
            <input
              type="text"
              autoComplete="off"
              value={name}
              onChange={(e) => {
                rename(e.target.value);
                fail("");
              }}
              placeholder="請輸入公司名稱"
            />
          </label>
          <label>
            CEO 姓名
            <input
              type="text"
              required
              autoComplete="off"
              value={ceo}
              onChange={(e) => {
                setCEO(e.target.value);
                fail("");
              }}
              placeholder="請輸入執行長姓名"
            />
          </label>
          <p>公司代表色</p>
          <Swatches color={color} preview={preview} />
        </>
      )}
      {step === 3 && (
        <>
          <Details
            {...s}
            name={name.trim()}
            ceo={ceo.trim()}
            mode={mode}
            difficulty={difficulty}
          />
        </>
      )}
      {step === 4 && (
        <p role="status">正在建立公司、藝人與歷史作品，並儲存至此瀏覽器…</p>
      )}
      {error && <p role="alert">{error}</p>}
      {step < 4 && (
        <div className="actions">
          {step > 0 && (
            <button
              onClick={() => {
                move(step - 1);
              }}
            >
              上一步
            </button>
          )}
          <button className="primary" onClick={next}>
            {step === 3 ? "建立世界" : "下一步"}
          </button>
        </div>
      )}
    </section>
  );
}
