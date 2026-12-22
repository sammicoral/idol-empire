import { useState } from "react";
import { Check, Users } from "lucide-react";
import { levels, scenarios, rules, unit } from "../data/balance";
import { generate } from "../engine/world";
import type { Setup, World } from "../engine/model";
import { summary } from "../engine/summary";
import { slot } from "../save";
import { colors } from "./colors";
const titles = [
  "選擇開局模式",
  "選擇遊戲難度",
  "打造公司品牌",
  "確認公司資訊",
  "生成初始世界",
];
const money = (n: number) => n.toLocaleString("zh-TW") + " 億韓元";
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
function Details({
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
        {scenarios[mode].name}　／　{levels[difficulty].name}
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
  saved,
}: {
  color: string;
  preview: (s: string) => void;
  cancel: () => void;
  done: (w: World) => void;
  saved?: World;
}) {
  const [step, go] = useState(0),
    [mode, select] = useState(0),
    [difficulty, level] = useState<Setup["difficulty"]>("normal"),
    [name, rename] = useState(""),
    [error, fail] = useState(""),
    [confirmed, confirm] = useState(false);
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
    if (step < 3) return move(step + 1);
    if (saved && !confirmed) return fail("請先確認是否覆蓋原存檔。");
    move(4);
    await new Promise((resolve) => setTimeout(resolve, 100));
    try {
      const w = generate(
        { name: name.trim(), difficulty, mode, color },
        crypto.getRandomValues(new Uint32Array(1))[0],
      );
      await slot(w, saved?.worldSeed);
      done(w);
    } catch {
      move(3);
      confirm(false);
      fail(
        "無法建立世界。請檢查儲存空間，若其他分頁已更新存檔，請重新整理後再試。",
      );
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
          <p>公司代表色</p>
          <div className="swatches">
            {colors.map((c, i) => (
              <button
                key={c}
                aria-label={
                  ["玫瑰粉", "鳶尾紫", "海洋藍", "松石綠", "琥珀橘", "石墨灰"][
                    i
                  ]
                }
                aria-pressed={color === c}
                style={{ background: c }}
                onClick={() => preview(c)}
              >
                {color === c && <Check />}
              </button>
            ))}
          </div>
          <label className="custom">
            自訂色彩{" "}
            <input
              type="color"
              value={color}
              onChange={(e) => preview(e.target.value.toUpperCase())}
            />
            {color}
          </label>
        </>
      )}
      {step === 3 && (
        <>
          <Details
            {...s}
            name={name.trim()}
            mode={mode}
            difficulty={difficulty}
          />
          {saved && (
            <label className="warning">
              <input
                type="checkbox"
                checked={confirmed}
                onChange={(e) => {
                  confirm(e.target.checked);
                  fail("");
                }}
              />
              我同意覆蓋「{saved.companies[saved.playerCompanyId].name}
              」的唯一存檔，原進度將無法復原。
            </label>
          )}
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
                confirm(false);
                move(step - 1);
              }}
            >
              上一步
            </button>
          )}
          <button className="primary" onClick={next}>
            {step === 3 ? (saved ? "覆蓋並建立世界" : "建立世界") : "下一步"}
          </button>
        </div>
      )}
    </section>
  );
}
export function Overview({
  world: w,
  home,
}: {
  world: World;
  home: () => void;
}) {
  const { company, stats, ...counts } = summary(w);
  return (
    <section className="game">
      <div className="heading">
        <strong>公司總覽</strong>
        <button onClick={home}>返回首頁</button>
      </div>
      <p>{w.gameDate.replaceAll("-", ".")}　已儲存於此瀏覽器</p>
      <Details
        {...counts}
        {...w.settings}
        name={company.name}
        cash={company.cashKRW! / unit}
        debt={company.debtKRW! / unit}
      />
      <h3>
        <Users /> 世界統計
      </h3>
      <dl>
        {Object.entries(stats).map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v.toLocaleString("zh-TW")}</dd>
          </div>
        ))}
      </dl>
      <p>經營模擬、時間推進與多存檔管理尚未開放。清除網站資料會移除存檔。</p>
    </section>
  );
}
