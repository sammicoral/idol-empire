import { intakeCommand, notify, lockLead } from "./intake";
import { talentLooks } from "./physique";
import { interview, performance } from "./interview";
import { age, plusDays, plusMonths } from "./calendar";
import type { World } from "./model";
import { random } from "./random";
import type { Talent, Audition, Recruitment } from "./recruitment";

export const trialDays = { 小型: 3, 中型: 5, 大型: 7 };
export const skills = ["歌唱", "舞蹈", "Rap", "表現力", "魅力", "創作"];
const grades = ["極低", "低", "普通", "良好", "高", "極高"];
const nerves = ["放鬆", "稍微緊張", "緊張", "非常緊張"];
export const actions = {
  提問: [
    "成為偶像的動機",
    "選擇公司的原因",
    "自身優勢",

    "面對挫折與失敗",
    "團隊合作觀念",
    "未來職涯目標",
  ],
  表演: ["歌唱表演", "舞蹈表演", "Rap表演", "自由表演", "展示創作作品"],
  觀察: ["肢體語言", "緊張程度", "個性與態度", "個人魅力", "面對失誤的反應"],
  徵詢意見: ["實力評估", "潛力評估", "個性評估"],
};
type Range = [number, number];
type Entry = {
  portrait: string;
  prepared?: number;
  lowest?: Record<number, number>;
  publicCurve?: true;
  interest?: number[];
  overall: Range;
  focus?: Range;
  estimates: Record<number, Range>;
  reviewBounds?: Record<number, Range>;
  evaluator?: { id: keyof World["people"]; name: string };
  grades: string[];
  log: Record<string, string>;
  retry?: string;
  mistake?: boolean;
  slip?: number;
  personal?: boolean;
  pass?: boolean;
  decided?: string;
  waived?: string;
  lost?: string;
  offer?: {
    id: string;
    sent: string;
    due: string;
    reply?: "接受" | "拒絕";
    message?: string;
    reason?: string;
    guardian?: boolean;
    deferred?: boolean;
    decisionOn?: string;
  };
};
export type Process = {
  entries: Record<string, Entry>;
  days?: { date: string; ids: string[]; personal: string[] }[];
  repliesOn?: string;
  reviewDue?: boolean;
  popup?: "初步篩選報告" | "試鏡結果";
  active?: string;
  end?: string;
  manager?: number;
  managerId?: Recruitment["supervisorId"];
  accompany?: boolean;
  result?: string;
  deadline?: string;
  remindedOn?: string;
  allowance?: number;
  closed?: string;
};
export type Command =
  | { type: "intake"; input: import("./intake").Input }
  | { type: "take"; ids: string[] }
  | { type: "closeReplies" }
  | { type: "dismiss" | "delegate" | "later" }
  | { type: "plan"; personal: string[]; accompany: boolean }
  | { type: "start"; id: string }
  | { type: "waive"; id: string }
  | { type: "act"; action: string }
  | { type: "decide"; id?: string; pass: boolean }
  | { type: "invite"; ids: string[]; allowance: number };

// Isolate each operation from browsing, other actions and the pool stream.
export function draw(w: World, key: string) {
  let seed = w.worldSeed;
  for (const char of key) seed = Math.imul(seed ^ char.charCodeAt(0), 16777619);
  const rng = random(seed);
  rng.int(0, 100);
  return rng.int;
}
function interpolate(x: number, values: number[]) {
  const nodes = [0, 40, 60, 80, 90, 100];
  const i = nodes.findIndex((n) => n >= x);
  return i <= 0
    ? values[0]
    : values[i - 1] +
        ((values[i] - values[i - 1]) * (x - nodes[i - 1])) /
          (nodes[i] - nodes[i - 1]);
}
export function probabilities(x: number) {
  const exact = interpolate(x, [40, 55, 70, 85, 95, 100]);
  const near = interpolate(x, [50, 40, 28, 15, 5, 0]);
  return [exact, near, 100 - exact - near];
}
export function grade(value: number, x: number, roll: number, up: boolean) {
  const i = [40, 60, 70, 80, 90, 101].findIndex((n) => value < n);
  const [exact, near] = probabilities(x);
  const d = roll < exact ? 0 : roll < exact + near ? 1 : 2;
  const sign = i < d ? 1 : i + d >= grades.length ? -1 : up ? 1 : -1;
  return grades[i + sign * d];
}
function managerWidth(x?: number) {
  return Math.round(
    x === undefined ? 35 : interpolate(x, [30, 25, 20, 15, 10, 10]),
  );
}
export function estimate(
  value: number,
  x: number | undefined,
  u: number,
): Range {
  const width = managerWidth(x);
  const low = Math.max(
    0,
    Math.min(100 - width, Math.round(value - width * (0.15 + 0.7 * u))),
  );
  return [low, low + width];
}
function values(t: Talent) {
  const [v, d, r, s, , c] = t.skills;
  return [v, d, r, s, c, ...(t.creation === null ? [] : [t.creation])];
}
function potentials(t: Pick<Talent, "potentials" | "creationPotential">) {
  return [
    ...t.potentials,
    ...(t.creationPotential === null ? [] : [t.creationPotential]),
  ];
}
const focusIndex = (e: Audition) =>
  ["Vocal", "Dance", "Rap", "", "", "創作"].indexOf(e.focus);
export function nervesFactor(months: number) {
  return months < 6
    ? 0.85
    : months < 12
      ? 0.7
      : months < 24
        ? 0.55
        : months < 36
          ? 0.4
          : 0.3;
}
// Keep the original severity when the candidate still feels nervous.
function auditionTraits(w: World, t: Talent, e: Audition) {
  const original = traits(w, t);
  const listing = w.recruitment?.market?.entries[t.id];
  if (
    e.source === marketChannel &&
    listing &&
    draw(w, t.id + "/受訓經驗")(1, 100) >
      100 * nervesFactor(experience(listing))
  )
    return { ...original, n: 0 };
  return original;
}
export function guardianRefusal(support: number) {
  return support < 3 ? 0.5 : 0;
}
function departureAnswer(w: World, id: string) {
  const last = w.recruitment!.market!.entries[id].history.at(-1)!;
  const lines = {
    "公司解約／淘汰": [
      "上次公司沒讓我繼續留下來。我想先把自己還不穩的地方練好。",
      "那次不是我自己想走的。聽到不能再留下來的時候，真的有點難受。",
      "公司決定結束培訓了。細節我想先留在那裡。",
    ],
    出道企劃取消: [
      "原本在準備的企劃停了。我還想站上舞台，所以才來試鏡。",
      "那個企劃後來沒有繼續。說不失望是假的，不過練過的東西還在。",
      "當時的出道計畫取消了，其他細節我不太方便說。",
    ],
    自願離開: [
      "是我自己提出來的。我想換個環境，再看看自己能走多遠。",
      "考慮了一段時間，最後還是我自己決定離開的。",
      "我想試試不同的練習方式，所以主動離開了。",
    ],
    合約到期未續約: [
      "三年的合約走完了，後來沒續。我還是想再試一次。",
      "上一份合約到期後就沒再簽了。我想把那三年學的東西用在下一個舞台。",
      "我們沒有續約。那三年對我很重要，至於其他的，我想先不多談。",
    ],
    公司停業: [
      "之前的公司停業了，我只好重新找地方練習。",
      "公司沒再營運了。雖然得離開，我還是想繼續練下去。",
      "公司停業後，原本的練習就停了。我想找個地方重新開始。",
    ],
  };
  return lines[last.reason][draw(w, id + last.end + "/離社")(0, 2)];
}
export function traits(w: World, t: Talent) {
  const int = draw(w, t.id + "/個性");
  const list = values(t);
  return {
    style: ["沉穩", "外向", "謹慎", "好奇"][int(0, 3)],
    n: int(0, 3),
    best: list.indexOf(Math.max(...list)),
    team: int(0, 1) === 1,
  };
}
export function screen(w: World, r: Recruitment, e: Audition): Process {
  const manager = r.supervisor;
  const entries: Process["entries"] = {};
  for (const id of e.candidateIds!) {
    const list = values(r.candidates[id]),
      int = draw(w, e.id + id + "/初篩"),
      i = focusIndex(e);
    const overall = estimate(
      list.slice(0, 5).reduce((a, b) => a + b) / 5,
      manager,
      int(0, 10000) / 10000,
    );
    const focus =
      list[i] === undefined
        ? undefined
        : estimate(list[i], manager, int(0, 10000) / 10000);
    entries[id] = {
      portrait: "portrait:" + id,
      prepared: prepare(w, e, r.candidates[id]),
      overall,
      focus,
      estimates: focus ? { [i]: focus } : {},
      grades: [],
      log: {},
    };
  }
  return {
    entries,
    manager,
    managerId: manager === undefined ? undefined : r.supervisorId,
    popup: "初步篩選報告",
  };
}
function options(a: Entry, p: Process, t: Talent) {
  const performed = actions.表演.some((k) => a.log[k]);
  const asked = actions.提問.some((k) => a.log[k]);
  return Object.values(actions)
    .flat()
    .filter((k) => {
      if (a.log[k]) return a.retry === k;
      if (k === "展示創作作品" && t.creation === null) return false;
      if (actions.徵詢意見.includes(k)) return p.accompany;
      if (k === "面對失誤的反應") return a.mistake;
      if (k === "個人魅力" || k === "肢體語言") return true;
      if (k === "個性與態度") return asked;
      return !actions.觀察.includes(k) || asked || performed;
    });
}
// Separate seed so neither the audition order nor replay affects the choice.
function prepare(w: World, e: Audition, t: Talent) {
  const weights = t.skills.slice(0, 3).map((v) => (v + 5) ** 2);
  let roll = draw(w, e.id + t.id + "/自選")(
    1,
    weights.reduce((a, b) => a + b),
  );
  return weights.findIndex((weight) => (roll -= weight) <= 0);
}

// The true value is the upper anchor: performances can only lose points.
export function observed(
  value: number,
  score: number,
  width: number,
  u: number,
): Range {
  const span = Math.max(width, value - score);
  const lo = Math.max(0, value - span),
    hi = Math.min(score, 100 - span);
  const start = lo + Math.round((hi - lo) * u);
  return [start, start + span];
}
export function combine(
  previous: Range | undefined,
  next: Range,
  minimum = 100,
  actual = 0,
): Range {
  const low = Math.min(minimum, Math.max(previous?.[0] ?? 0, next[0]));
  const high = Math.max(actual, Math.min(previous?.[1] ?? 100, next[1]));
  if (high - low >= 6) return [low, high];
  const start = Math.max(0, Math.min(94, Math.floor((low + high) / 2) - 3));
  return [start, start + 6];
}
function playerWidth(w: World) {
  return insight(w) ? 10 : 15;
}
function priorScores(a: Entry) {
  if (a.lowest) return a.lowest;
  const scores: Record<number, number> = {};
  // Only unfinished legacy interviews lack structured performance scores.
  for (const k of actions.表演) {
    const match = a.log[k]?.match(
      /(歌唱|舞蹈|Rap|表現力|創作) (\d+) 分 · 預估/,
    );
    if (match) {
      const i = skills.indexOf(match[1]);
      scores[i] = Math.min(scores[i] ?? 100, Number(match[2]));
    }
  }
  return (a.lowest = scores);
}
function evidence(w: World, e: Audition, id: string, action: string) {
  const a = e.process!.entries[id],
    list = values(w.recruitment!.candidates[id]);
  const stage = actions.表演.slice(0, 4);
  const valid = stage.includes(action) && action !== a.retry;
  if (!valid && action !== "肢體語言" && action !== "個人魅力") return;
  const performed = stage.filter((k) => a.log[k] && k !== a.retry).length;
  function refine(i: number, count: number) {
    const width = Math.max(6, playerWidth(w) - 2 * (count - 1));
    const offset = draw(w, e.id + id + "/觀察" + i)(25, 75) / 100;
    const low = Math.max(
      0,
      Math.min(100 - width, Math.round(list[i] - width * offset)),
    );
    a.estimates[i] = combine(
      a.reviewBounds?.[i] ?? a.estimates[i],
      [low, low + width],
      a.lowest?.[i],
      list[i],
    );
  }
  if (valid) refine(3, performed);
  refine(4, performed + Number(!!a.log.個人魅力) + Number(!!a.log.肢體語言));
}

function act(w: World, e: Audition, id: string, k: string) {
  const p = e.process!,
    a = p.entries[id],
    t = w.recruitment!.candidates[id];
  if (!options(a, p, t).includes(k)) throw Error("尚未符合試鏡條件");
  const { style, n, best, team } = auditionTraits(w, t, e),
    list = values(t);
  const retry = a.retry === k,
    int = draw(w, e.id + id + k + retry);
  const attitude = team ? "重視團隊默契" : "偏好獨立練習";
  const recovery =
    t.support >= 3
      ? "會和家人討論，再拆成小目標練習"
      : "會先自己整理問題，再找老師討論";
  // A retry replaces the score and moves this record to the latest position.
  if (retry) delete a.log[k];
  const q = actions.提問.indexOf(k);
  if (q >= 0) {
    const artists = Object.values(w.contracts).filter(
      (c) =>
        c.companyId === e.companyId &&
        c.status === "active" &&
        (c.kind === "artist" || c.kind === "solo"),
    ).length;
    if (q === 1 && e.source === marketChannel) {
      a.log[k] = departureAnswer(w, id);
      return;
    }
    if (q === 1 && e.source === "星探發掘") {
      const idol = draw(w, t.id + "/idol")(0, 100);
      a.log[k] =
        (idol < 35
          ? "我原本沒打算走這條路，"
          : t.support >= 3
            ? "跟家人聊過，大家都鼓勵我來試試。"
            : "收到邀請後我想了好一陣子。") +
        (artists
          ? "看過公司藝人的舞台後，我也想知道自己能不能做到。"
          : "星探介紹了公司，我想親自了解這裡的培訓方式。");
      return;
    }
    a.log[k] = interview(
      {
        ...t,
        skills: t.skills.map((v, i) =>
          i === 4 ? talentLooks(w, t).actual : v,
        ),
      },
      { style, n, best, team },
      age(t.birth, e.due),
      w.companies[e.companyId].name,
      artists,
      draw(w, id + "/談吐")(0, 5),
    )[q];
    return;
  }
  const j = actions.表演.indexOf(k);
  if (j >= 0) {
    const i = j === 4 ? 5 : j === 3 ? (a.prepared ?? prepare(w, e, t)) : j;
    const free = j === 3;
    const variant = draw(w, e.id + id + "/舞台")(0, 999) + (free ? 1 : 0);
    const opening = free
      ? "「" +
        [
          [
            "我準備了一首歌，想從主歌開始唱。",
            "我想清唱一段自己很喜歡的副歌。",
          ],
          [
            "我準備了一段舞，請幫我放音樂。",
            "我選了這支舞，想讓大家看看我的腳步。",
          ],
          [
            "我想用一段 Rap 介紹自己。",
            "我準備了一段 Rap，裡面有我很喜歡的快拍。",
          ],
        ][i][variant % 2] +
        "」 "
      : "";
    if (
      !retry &&
      n === 3 &&
      !actions.表演.some((x) => a.log[x]) &&
      int(1, 100) <= (free ? 1 : 2)
    ) {
      a.retry = k;
      a.mistake = true;
      a.slip = i;
      a.log[k] =
        opening + skills[i] + " · 重大失誤，0 分，無法推估。可重新表演一次";
      return;
    }
    let loss = retry ? int(0, 20) : int([0, 0, 3, 5][n], [0, 2, 5, 10][n]);
    if (free && loss > 0 && int(1, 100) <= 20) loss--;
    if (loss > 0) {
      a.mistake = true;
      a.slip = i;
    }
    const score = Math.max(0, list[i] - loss);
    const range = observed(
      list[i],
      score,
      playerWidth(w),
      int(0, 10000) / 10000,
    );
    const scores = priorScores(a);
    const first = scores[i] === undefined && !a.log.實力評估;
    scores[i] = Math.min(scores[i] ?? 100, score);
    a.estimates[i] = combine(
      first ? undefined : a.estimates[i],
      range,
      scores[i],
      list[i],
    );
    a.log[k] =
      opening +
      (retry ? "首次重大失誤 0 分，重新表演 " : "") +
      skills[i] +
      " " +
      score +
      " 分 · 預估 " +
      a.estimates[i].join("–") +
      " · " +
      performance(i, score, loss, n, variant) +
      (j === 4 || actions.表演.some((x) => a.log[x] && x !== a.retry)
        ? ""
        : " " + performance(3, list[3], loss, n, variant + j));
    if (retry) delete a.retry;
    return;
  }
  const o = actions.觀察.indexOf(k);
  if (o >= 0) {
    a.log[k] = [
      n >= 2
        ? "手指反覆捏著衣角，肩膀有些僵硬。"
        : "站姿放鬆，說話時會自然地比手勢。",
      nerves[n],
      style + "，" + attitude,
      performance(4, list[4], 0, n, int(0, 999)),
      a.retry
        ? "停下來後主動詢問，能不能從頭再試一次。"
        : n === 3
          ? "出錯後望向評審席，接下來幾秒明顯沒了把握。"
          : style === "外向"
            ? "結束時主動提到剛才的失誤，笑著說下次會注意。"
            : style === "謹慎" && n >= 2
              ? "結束後還在小聲確認剛才出錯的地方。"
              : ([
                  "換了個地方吸氣，下一句就接回原來的拍子。",
                  "縮小步幅重新站穩，下一個重拍就跟上了。",
                  "把下一句的重音挪了一下，順勢找回原本的 Flow。",
                  null,
                  null,
                  "示範卡住後，從上一個樂句重新接了下去。",
                ][a.slip ?? -1] ?? "短暫遲疑了一下，隨即繼續表演。"),
    ][o];
    return;
  }
  const x = p.manager!;
  if (k === "潛力評估") {
    a.grades = potentials(t).map((v) =>
      grade(v, x, int(0, 999999) / 10000, !!int(0, 1)),
    );
    a.log[k] = "已逐項記錄潛力等級";
  } else if (k === "實力評估") {
    list.forEach((v, i) => {
      const low = priorScores(a)[i] ?? v;
      const width = managerWidth(x);
      const review = observed(v, low, width, int(0, 10000) / 10000);
      // Keep the original opinion separate from the six-point display floor.
      if (i === 3 || i === 4) (a.reviewBounds ??= {})[i] = review;
      a.estimates[i] = combine(a.estimates[i], review, low, v);
    });
    a.log[k] = "已補充個別能力區間";
  } else a.log[k] = style + "，" + attitude + "。" + recovery;
}
export function distribute(
  ids: string[],
  count: number,
  date: string,
  personal: string[],
) {
  let offset = 0;
  return Array.from({ length: count }, (_, i) => {
    const size =
      Math.floor(ids.length / count) + Number(i < ids.length % count);
    const group = ids.slice(offset, (offset += size));
    return {
      date: plusDays(date, i),
      ids: group,
      personal: group.filter((id) => personal.includes(id)),
    };
  });
}
export function daily(p: Process | undefined, date: string) {
  const day = p?.days?.find((d) => d.date === date);
  if (!p || !day) return;
  const remaining = day.personal.filter(
    (id) => !p.entries[id].lost && p.entries[id].pass === undefined,
  );
  return {
    index: p.days!.indexOf(day) + 1,
    count: p.days!.length,
    total: day.personal.length,
    position: day.personal.length - remaining.length + 1,
    next: remaining[0],
  };
}
export function assignable(p: Process, date: string) {
  return p.result
    ? []
    : (p.days
        ?.filter((d) => d.date >= date)
        .flatMap((d) =>
          d.ids
            .filter(
              (id) =>
                !d.personal.includes(id) &&
                !p.entries[id].lost &&
                p.entries[id].pass === undefined,
            )
            .map((id) => ({ id, date: d.date })),
        ) ?? []);
}
export function updateDays(w: World, e: Audition) {
  const p = e.process!;
  for (const [i, d] of p.days!.entries()) {
    if (d.date < w.gameDate) continue;
    const suffix = "trial:" + i;
    const label =
      "試鏡第" +
      (i + 1) +
      "日 · " +
      d.ids.length +
      " 位" +
      (d.personal.length
        ? "（親自 " + d.personal.length + " 位）"
        : "（部門）");
    const item = w.clock!.agenda.find((a) => a.id === e.id + ":" + suffix);
    if (!item) schedule(w, e, suffix, d.date, label, d.personal.length ? 2 : 4);
    else if (!item.outcome) {
      item.level = d.personal.length ? 2 : 4;
      item.title = e.name + " · " + label;
    }
  }
  const task = w.clock!.agenda.find((a) => a.id === e.id + ":report")!;
  task.title = e.source
    ? e.name + " · 已安排試鏡 " + p.days![0].date.replaceAll("-", ".")
    : e.name + " · 試鏡進行中，" + p.end + " 公布結果";
  if (daily(p, w.gameDate)?.next) delete w.clock!.target;
}
export function gradeMidpoint(label: string) {
  return [19.5, 49.5, 64.5, 74.5, 84.5, 95][grades.indexOf(label)];
}
// The decision receives observations only. Neither a Talent nor a World is available here.
export function recommend(
  focus: Audition["focus"],
  estimates: Record<number, Range>,
  labels: string[],
  looks: number,
  attitude: number,
) {
  const mid = Object.values(estimates).map(([l, h]) => (l + h) / 2);
  const core = mid.slice(0, 4);
  const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
  const target = ["Vocal", "Dance", "Rap", "", "", "創作"].indexOf(focus);
  const directed = target >= 0,
    balanced = focus === "均衡";
  const general = balanced ? (mean(core) + Math.min(...core)) / 2 : mean(core);
  const peak = Math.max(...core, mid[5] ?? 0);
  const strongest = Math.max(...core);
  const specialty = directed ? (mid[target] ?? 0) : peak;
  const potential = labels.map(gradeMidpoint);
  const future = directed
    ? 0.6 * mean(potential) + 0.4 * (potential[target] ?? 0)
    : mean(potential);
  const score =
    (directed ? 0.15 : balanced ? 0.4 : 0.3) * general +
    (directed ? 0.3 : balanced ? 0.05 : 0.15) * specialty +
    0.25 * future +
    0.15 * looks +
    0.1 * mid[4] +
    0.05 * attitude;
  const top = labels.filter((g) => g === "極高").length;
  const high = labels.filter((g) => g === "高").length;
  const promise =
    (top >= 2 || (top === 1 && high >= 2)) &&
    (strongest >= 60 || mean(core) >= 50);
  const exceptions = [
    strongest >= 85 && skills[core.indexOf(strongest)] + "的完成度突出",
    mid[5] >= 80 && "創作實力突出",
    looks >= 90 && mid[4] >= 70 && "外貌與魅力兼具",
    promise && "多項潛力出色且具備表演基礎",
    directed && specialty >= 80 && skills[target] + "符合本次專項需求",
  ];
  const exception = exceptions.find(Boolean);
  const borderline =
    score >= 65 &&
    score < 70 &&
    (directed
      ? specialty >= 70
      : balanced
        ? Math.min(...core) >= 55
        : strongest >= 75 || (future >= 80 && strongest >= 60));
  const pass = score >= 70 || borderline || !!exception;
  const best = skills[core.indexOf(strongest)];
  const weak = skills[core.indexOf(Math.min(...core))];
  const growth = skills[potential.indexOf(Math.max(...potential))];
  const focusSkill = directed ? skills[target] : best;
  const concern =
    directed && specialty < 70
      ? focusSkill + "還沒展現出這次招募需要的穩定度"
      : balanced
        ? weak + "的基礎還需要加強，幾項表演尚未兼顧"
        : "目前的表演還不足以支持下一階段的培訓";
  const upside = Math.max(...potential) >= 80 ? growth + "有發展空間" : "";
  if (!pass)
    return {
      pass,
      comment:
        (upside ? upside + "，但" : "") +
        concern +
        "，暫不建議簽約。可以先打好" +
        (directed && specialty < 70 ? focusSkill : weak) +
        "基礎再試。",
    };
  const reason =
    score < 70 && !borderline && exception
      ? exception
      : directed && specialty >= 70
        ? focusSkill + "的表現符合這次招募方向"
        : balanced && Math.min(...core) >= 55
          ? "四項表演都有一定基礎，可以嘗試不同位置"
          : strongest >= 75
            ? best + "是目前最突出的強項"
            : strongest >= 60
              ? best + "已具備一定基礎"
              : looks >= 85 && mid[4] >= 65
                ? "外貌和舞台吸引力值得留意"
                : upside || best + "可以作為培訓的起點";
  const advice =
    Math.min(...core) < 45
      ? "建議安排培訓，先補強" + weak + "。"
      : upside && reason !== upside
        ? upside + "，值得繼續培養。"
        : "建議從" +
          (directed && specialty >= 70 ? focusSkill : best) +
          "開始培養。";
  return { pass, comment: reason + "。" + advice };
}
function reconcile(w: World, id: string, a: Entry) {
  const talent = w.recruitment!.candidates[id];
  const person = w.people[talent.id];
  if (person?.trainingStartOn || person?.debutOn || talent.trainedOn) return;
  a.grades.forEach((label, i) => {
    const floor = a.estimates[i]?.[0] ?? 0;
    const min = [40, 60, 70, 80, 90, 101].findIndex((limit) => floor < limit);
    if (grades.indexOf(label) < min) a.grades[i] = grades[min];
  });
}
function delegate(w: World, e: Audition, keep: string[], date = w.gameDate) {
  const p = e.process!;
  for (const [id, a] of Object.entries(p.entries)) {
    if (a.lost || a.pass !== undefined || keep.includes(id)) continue;
    const list = values(w.recruitment!.candidates[id]),
      int = draw(w, e.id + id + "委派");
    list.forEach(
      (v, i) =>
        (a.estimates[i] = e.source
          ? combine(
              a.estimates[i],
              estimate(v, p.manager, int(0, 10000) / 10000),
              undefined,
              v,
            )
          : estimate(v, p.manager, int(0, 10000) / 10000)),
    );
    const t = w.recruitment!.candidates[id];
    a.grades = potentials(t).map((v) =>
      grade(v, p.manager ?? 0, int(0, 999999) / 10000, !!int(0, 1)),
    );
    reconcile(w, id, a);
    const { style, team, n } = auditionTraits(w, t, e);
    const attitude = 65 + (team ? 5 : 0) + (style === "好奇" ? 5 : 0) - n * 4;
    a.log.個性評估 =
      style +
      "，" +
      nerves[n] +
      "。" +
      (team ? "重視合練默契。" : "偏好先獨立練習。");
    const decision = recommend(
      e.focus,
      a.estimates,
      a.grades,
      talentLooks(w, t).actual,
      attitude,
    );
    const manager = p.managerId && w.people[p.managerId];
    if (
      p.manager !== undefined &&
      manager &&
      Object.values(w.contracts).some(
        (c) =>
          c.personId === manager.id &&
          c.companyId === e.companyId &&
          c.kind === "staff" &&
          c.status === "active",
      )
    )
      a.evaluator = { id: manager.id, name: manager.legalName };
    a.pass = decision.pass;
    a.log[
      p.manager === undefined ? "部門基礎代辦（潛力僅供粗估）" : "主管綜合評語"
    ] = decision.comment;
    a.personal = false;
    a.decided = date;
  }
}
// Public auditions only. Legacy result sheets keep their original percentages.
export function publicAcceptance(x: number) {
  const nodes = [0, 40, 50, 60, 70, 100],
    rates = [5, 20, 45, 75, 90, 99];
  const i = nodes.findIndex((v) => x <= v);
  if (i <= 0) return rates[0];
  return (
    rates[i - 1] +
    ((rates[i] - rates[i - 1]) * (x - nodes[i - 1])) / (nodes[i] - nodes[i - 1])
  );
}

function respond(
  w: World,
  t: Talent,
  o: NonNullable<Entry["offer"]>,
  allowance: number,
) {
  const { style, n, team } = traits(w, t);
  if (o.reply === "接受") {
    o.message =
      n === 3
        ? "我昨天一直不敢看手機，現在總算可以跟家人說我錄取了！"
        : style === "外向"
          ? "太好了！我可以先問一下，第一天要帶什麼嗎？"
          : t.wealth < 2 && allowance > 0
            ? "有這份津貼，我也比較能安心練習了。我願意加入！"
            : team
              ? "我想跟大家一起練習，已經開始期待第一次合練了。"
              : "我想好了，這個機會我想把握。報到前我會先把基本功練熟。";
    return;
  }
  const [reason, message] =
    o.guardian === false
      ? ["監護人尚未同意", "我還沒拿到家人的同意，這次沒辦法簽約。"]
      : age(t.birth, w.gameDate) >= 20
        ? ["年齡資格", "我已經過了這次招募的年齡，很遺憾沒辦法加入。"]
        : t.wealth < 2 && allowance < 1000000
          ? [
              "生活費考量",
              "我算了一下每個月的開銷，照現在的條件，家裡負擔還是太重了。",
            ]
          : t.residence !== "韓國" && style === "謹慎"
            ? ["搬遷與住宿", "我還沒準備好搬去韓國住，想再給自己一點時間。"]
            : n >= 2
              ? [
                  "個人生涯考量",
                  "抱歉，我想再想清楚自己能不能適應每天練習的生活。這次就先不簽了。",
                ]
              : [
                  "個人生涯考量",
                  "謝謝你們願意等我回覆。考慮過自己的安排，我決定先不加入。",
                ];
  Object.assign(o, { reason, message });
}
function interestFor(w: World, e: Audition) {
  const own = Object.values(w.contracts).filter(
    (c) => c.companyId === e.companyId && c.status === "active",
  );
  const count = (kind: string) => own.filter((c) => c.kind === kind).length;
  const chance = 90 - Math.min(70, count("trainee") * 2);
  const reputation = Math.min(95, 35 + count("artist") * 3 + count("solo") * 3);
  const resources = Math.min(95, 35 + count("staff") * 4);
  const group = count("artist") > 0;
  return (t: Talent, allowance: number) => {
    const { team, best, style } = traits(w, t);
    const terms = 35 + (allowance / 1e6) * (t.wealth < 2 ? 65 : 45);
    const fit = focusIndex(e) === best ? 95 : team && group ? 75 : 50;
    // One stable commitment draw shared by all three allowance scenarios.
    const u = draw(w, e.id + t.id + "/主動報名")(0, 10000) / 10000;
    const commitment = 23 - 38 * (1 - u) ** 2.4 + (t.support - 3) * 2;
    return Math.max(
      0,
      Math.min(
        100,
        commitment +
          0.25 * chance +
          0.2 * reputation +
          0.2 * resources +
          0.15 * terms +
          0.15 * fit +
          0.05 * (style === "謹慎" ? 45 : 70),
      ),
    );
  };
}
import {
  experience,
  isTaken,
  marketChannel,
  protectedTrial,
  markSigned,
} from "./market";
function sign(w: World, e: Audition, t: Talent) {
  const id = t.id,
    date = w.gameDate;
  if (isTaken(w, id)) throw Error("已簽約");
  const previous = markSigned(w, e, t);
  const cid = ("contract-" +
    (1 +
      Math.max(
        ...Object.keys(w.contracts).map((k) => Number(k.slice(9))),
        ...Object.values(w.recruitment?.market?.entries ?? {}).flatMap(
          (l) => l.contracts?.map((c) => Number(c.id.slice(9))) ?? [],
        ),
      ))) as `contract-${number}`;
  const { style, team } = traits(w, t);
  w.people = {
    ...w.people,
    [id]: {
      id,
      createdOn: date,
      updatedOn: date,

      legalName: t.legal,
      ...previous,
      trainedBy: e.companyId,
      birthDate: t.birth,
      roles: ["trainee"],
      trainingStartOn: date,
      debutOn: null,
      portraitAssetId:
        e.companyId === w.playerCompanyId
          ? e.process!.entries[id].portrait
          : null,
      identity: { ...t.identity },
      profile: previous?.profile ?? {
        skills: [...t.skills],
        creation: t.creation,
        personality: style,
        goal: team ? "團體出道" : "舞台表演",
        position: "練習生",
        popularity: 0,
        health: "健康",
      },
    },
  };
  w.contracts = {
    ...w.contracts,
    [cid]: {
      id: cid,
      createdOn: date,
      updatedOn: date,
      personId: id,
      companyId: e.companyId,
      groupId: null,
      kind: "trainee",
      status: "active",
      startOn: date,
      endOn: plusMonths(date, 36),
      terms: {
        source: e.id,
        allowance: e.process!.allowance!,
        dorm: true,
        dating: false,
        guaranteed: false,
      },
    },
  };
}
function schedule(
  w: World,
  e: Audition,
  suffix: string,
  date: string,
  label: string,
  level: 2 | 3 | 4,
) {
  w.clock!.agenda.push({
    companyId: e.companyId,
    id: e.id + ":" + suffix,
    date,
    title:
      e.source && ["completed", "result"].includes(suffix)
        ? e.name + "的" + label
        : e.name + " · " + label,
    kind: "招募",
    level,
    source: "系統",
  });
}
function finish(w: World, e: Audition) {
  const p = e.process!;
  if (
    !p.result ||
    Object.values(p.entries).some(
      (a) => !a.lost && a.pass && !a.waived && !a.offer?.reply,
    )
  )
    return;
  p.closed = w.gameDate;
  w.clock!.agenda.find((a) => a.id === e.id + ":report")!.outcome = "已完成";
}
export function progress(w: World, e: Audition) {
  const p = e.process!,
    today = w.gameDate;
  if (!p.end || p.closed) return;
  if (p.days && !p.result) {
    const day = p.days.find((d) => d.date === plusDays(today, -1));
    if (
      day &&
      e.source &&
      e.companyId === w.playerCompanyId &&
      !day.personal.length &&
      !p.entries[day.ids[0]].lost
    ) {
      schedule(w, e, "completed", today, "試鏡已完成", 3);
    }
    if (day)
      delegate(
        w,
        e,
        e.candidateIds!.filter(
          (id) => !day.ids.includes(id) || day.personal.includes(id),
        ),
        day.date,
      );
  }
  if (p.end > today) return;
  if (
    !p.result &&
    today >= p.end &&
    Object.values(p.entries).every((a) => a.lost || a.pass !== undefined)
  ) {
    const interest = interestFor(w, e);
    // Freeze all three terms before any batch can change the roster.
    for (const [id, a] of Object.entries(p.entries))
      if (a.pass) {
        a.publicCurve = true;
        a.interest = [0, 500000, 1000000].map((m) =>
          interest(w.recruitment!.candidates[id], m),
        );
      }
    p.result = today;
    if (!e.source) p.popup = "試鏡結果";
    else if (
      e.companyId === w.playerCompanyId &&
      !p.entries[e.candidateIds![0]].personal
    )
      notify(w, e.source, "試鏡結果公布", e.id);
    p.deadline = plusDays(today, 6);
    const task = w.clock!.agenda.find((a) => a.id === e.id + ":report")!;
    if (e.source && e.companyId === w.playerCompanyId) {
      schedule(w, e, "result", today, "試鏡結果已公布", 3);
    }
    task.title = e.name + " · 查看試鏡結果及邀約";
    if (Object.values(p.entries).some((a) => a.pass))
      task.deadline = p.deadline;
  }
  let accepted = 0,
    rejected = 0;
  for (const [id, a] of Object.entries(p.entries)) {
    const o = a.offer,
      t = w.recruitment!.candidates[id];
    if (a.lost) continue;
    if (o && !o.reply && o.due <= today) {
      if (
        e.source === marketChannel &&
        e.companyId !== w.playerCompanyId &&
        protectedTrial(w, id)
      ) {
        // One week to schedule, next-day department result and seven decision days.
        // Never turn a competing offer into a refusal while it is on hold.
        o.deferred = true;
        continue;
      }
      if (isTaken(w, t.id)) continue;
      if (o.deferred) {
        delete o.deferred;
        o.decisionOn = today;
      }
      const minor = age(t.birth, today) < 19;
      if (minor)
        o.guardian =
          draw(w, e.id + id + "/監護人")(1, 100) >
          100 * guardianRefusal(t.support);
      const interest = a.interest![p.allowance! / 500000];
      const yes =
        age(t.birth, today) < 20 &&
        o.guardian !== false &&
        !isTaken(w, t.id) &&
        draw(w, e.id + id + "回覆")(1, 10000) <=
          100 * (a.publicCurve ? publicAcceptance(interest) : interest);
      o.reply = yes ? "接受" : "拒絕";
      respond(w, t, o, p.allowance!);
      if (yes) sign(w, e, t);
      if (yes) accepted++;
      else rejected++;
    }
    if (a.pass && !o && !a.waived && p.deadline && today > p.deadline)
      a.waived = today;
  }
  if (
    e.source &&
    e.companyId !== w.playerCompanyId &&
    (e.source === marketChannel
      ? p.result &&
        today <= p.deadline! &&
        !protectedTrial(w, e.candidateIds![0])
      : p.result === today) &&
    (w.companies[e.companyId].cashKRW ?? 0) > 1e9
  ) {
    const id = e.candidateIds![0],
      a = p.entries[id];
    if (a.pass && !a.lost && !a.offer && !a.waived && !isTaken(w, id)) {
      const due = plusDays(today, 1);
      p.allowance = 500000;
      a.offer = { id: e.id + ":offer:" + id, sent: today, due };
      schedule(w, e, "answers:" + due, due, "邀約回覆", 3);
    }
  }
  if (accepted + rejected) {
    if (e.companyId === w.playerCompanyId) p.repliesOn = today;
    const agenda = w.clock!.agenda.find(
      (x) =>
        x.id ===
        e.id +
          ":answers:" +
          (e.source ? p.entries[e.candidateIds![0]].offer!.due : today),
    )!;
    agenda.title = e.source
      ? w.recruitment!.candidates[e.candidateIds![0]].legal +
        (accepted ? "接受了簽約邀約" : "婉拒了簽約邀約")
      : `練習生簽約結果 · ${e.name} · ${accepted + rejected} 位候選人已回覆簽約邀請，${accepted} 人接受、${rejected} 人拒絕。查看詳細結果`;
  }
  finish(w, e);
}
export function command(w: World, key: string, c: Command): World {
  if (c.type === "intake") return intakeCommand(w, c.input);
  const r = w.recruitment!,
    old = r.events.find(
      (e) => e.id === key && e.companyId === w.playerCompanyId,
    );
  if (
    !old?.process ||
    w.clock?.pending ||
    (w.clock?.phase === "agenda" &&
      !(w.clock.signingTarget && c.type === "waive") &&
      c.type !== "dismiss" &&
      c.type !== "closeReplies")
  )
    throw Error("無法處理選秀");
  const e = structuredClone(old),
    p = e.process!;
  const next = {
    ...w,
    clock: structuredClone(w.clock!),
    recruitment: { ...r, events: r.events.map((x) => (x === old ? e : x)) },
  };
  if (c.type === "invite" || c.type === "waive") delete p.reviewDue;
  const fail = () => {
    throw Error("試鏡狀態已變更");
  };
  if (p.active && c.type !== "act" && c.type !== "decide") fail();
  if (c.type === "closeReplies") {
    if (p.repliesOn !== w.gameDate) fail();
    for (const x of next.recruitment.events)
      if (
        x.companyId === w.playerCompanyId &&
        x.process?.repliesOn === w.gameDate
      ) {
        if (x === e) delete p.repliesOn;
        else
          next.recruitment.events = next.recruitment.events.map((y) =>
            y === x
              ? { ...y, process: { ...x.process!, repliesOn: undefined } }
              : y,
          );
      }
  } else if (c.type === "dismiss" || c.type === "later") {
    if (!p.popup && !p.reviewDue) fail();
    if (c.type === "later" && p.result) p.reviewDue = true;
    else delete p.reviewDue;
    delete next.clock.interruptedTo;
    delete p.popup;
  } else if (p.closed || p.popup) fail();
  else if (c.type === "plan") {
    if (
      p.end ||
      new Set(c.personal).size !== c.personal.length ||
      c.personal.some((id) => !e.candidateIds!.includes(id)) ||
      (c.accompany && p.manager === undefined)
    )
      fail();
    next.clock.agenda.find((a) => a.id === key + ":report")!.title =
      e.name + " · 處理正式試鏡";
    p.end = plusDays(w.gameDate, trialDays[e.size]);
    p.accompany = c.accompany;
    p.days = distribute(
      e.candidateIds!,
      trialDays[e.size],
      w.gameDate,
      c.personal,
    );
    updateDays(next, e);
    schedule(next, e, "result", p.end, "試鏡結果", 3);
  } else if (!p.end) fail();
  else if (p.active) {
    const a = p.entries[p.active];
    if (c.type === "act") {
      const before = { ...a.estimates };
      act(next, e, p.active, c.action);
      evidence(next, e, p.active, c.action);
      if (
        c.action === "潛力評估" ||
        Object.keys(a.estimates).some((i) => before[+i] !== a.estimates[+i])
      )
        reconcile(next, p.active, a);
      for (const [key, range] of Object.entries(a.estimates)) {
        const i = Number(key),
          old = before[i];
        const requested =
          c.action === "實力評估" || (c.action === "個人魅力" && i === 4);
        if (!requested && old && old[0] === range[0] && old[1] === range[1])
          continue;
        const direct = actions.表演.includes(c.action) && i !== 3 && i !== 4;
        if (!direct)
          a.log[c.action] += " · " + skills[i] + "預估 " + range.join("–");
        if (old && old[1] - old[0] > range[1] - range[0])
          a.log[c.action] +=
            " · " +
            skills[i] +
            "預估範圍已縮窄：" +
            old.join("–") +
            " → " +
            range.join("–");
      }
    } else if (c.type === "decide") {
      if (c.id !== undefined && c.id !== p.active) fail();
      a.pass = c.pass;
      a.personal = true;
      a.decided = w.gameDate;
      delete p.active;
      const day = daily(p, w.gameDate);
      if (day?.next) p.active = day.next;
      else if (day)
        next.clock.agenda.find(
          (a) => a.id === key + ":trial:" + (day.index - 1),
        )!.outcome = "已完成";
      if (e.source) {
        p.end = w.gameDate;
        progress(next, e);
        if (
          !next.recruitment.events.some(
            (x) =>
              x.companyId === w.playerCompanyId &&
              x.source === e.source &&
              daily(x.process, w.gameDate)?.next,
          )
        ) {
          next.intake = structuredClone(w.intake!);
          notify(
            next,
            e.source,
            e.source === "星探發掘"
              ? "星探試鏡結果公布"
              : e.source === marketChannel
                ? "自由市場試鏡結果公布"
                : "自主報名試鏡結果公布",
            e.id,
          );
        }
      }
    } else fail();
  } else if (c.type === "start") {
    if (p.days && daily(p, w.gameDate)?.next !== c.id) fail();
    if (!e.candidateIds!.includes(c.id) || p.entries[c.id].pass !== undefined)
      fail();
    p.active = c.id;
  } else if (c.type === "take") {
    const available = new Set(assignable(p, w.gameDate).map((x) => x.id));
    const selected = new Set(c.ids);
    if (
      !selected.size ||
      selected.size !== c.ids.length ||
      c.ids.some((id) => !available.has(id))
    )
      fail();
    for (const d of p.days!)
      d.personal = d.ids.filter(
        (id) => d.personal.includes(id) || selected.has(id),
      );
    updateDays(next, e);
  } else if (c.type === "delegate" && !p.result) {
    if (!p.days) delegate(next, e, []);
    else {
      for (const day of p.days)
        day.personal = day.personal.filter(
          (id) => p.entries[id].pass !== undefined,
        );
      updateDays(next, e);
    }
  } else if (!p.result) fail();
  else if (c.type === "waive" || c.type === "invite") {
    const ids = c.type === "waive" ? [c.id] : c.ids;
    if (
      !ids.length ||
      new Set(ids).size !== ids.length ||
      w.gameDate > p.deadline!
    )
      fail();
    if (c.type === "invite") {
      // V0.2.2 reserves dormitory places for this batch before committing offers.
      if (
        ![0, 500000, 1000000].includes(c.allowance) ||
        (p.allowance !== undefined && p.allowance !== c.allowance)
      )
        fail();
      p.allowance = c.allowance;
      const due = plusDays(w.gameDate, 1);
      if (!next.clock.agenda.some((x) => x.id === key + ":answers:" + due))
        schedule(next, e, "answers:" + due, due, "邀約回覆", 3);
    }
    for (const id of ids) {
      const a = p.entries[id];
      if (
        a?.lost ||
        !a?.pass ||
        a.waived ||
        a.offer ||
        (c.type === "invite" && Object.hasOwn(w.people, id))
      )
        fail();
      if (c.type === "waive") a.waived = w.gameDate;
      else
        a.offer = {
          id: key + ":offer:" + id,
          sent: w.gameDate,
          due: plusDays(w.gameDate, 1),
        };
    }
    finish(next, e);
  } else fail();
  return next;
}
export function blockingAudition(w: World) {
  return w.recruitment?.events.find(
    (e) =>
      e.companyId === w.playerCompanyId &&
      e.process &&
      (e.process.popup ||
        e.process.reviewDue ||
        (!e.process.end && !e.process.closed) ||
        (!e.process.closed &&
          !e.process.result &&
          e.process.end &&
          (e.process.days
            ? !!daily(e.process, w.gameDate)?.next
            : Object.values(e.process.entries).some(
                (a) => a.pass === undefined,
              )))),
  );
}
export function interrupted(w: World) {
  return !!blockingAudition(w) || !!lockLead(w);
}
export function insight(w: World) {
  return (
    new Set(
      w.recruitment?.events
        .filter((e) => e.companyId === w.playerCompanyId)
        .flatMap((e) =>
          Object.keys(e.process?.entries ?? {}).filter(
            (id) => e.process!.entries[id].personal,
          ),
        ),
    ).size >= 101
  );
}
export function reveal(
  t: Pick<
    Talent,
    "potentials" | "creationPotential" | "coreGift" | "languageGift"
  >,
) {
  return (
    potentials(t)
      .map((v, i) => skills[i] + " " + v)
      .join("、") +
    " · 核心天賦 " +
    (t.coreGift === null ? "無" : skills[t.coreGift]) +
    " · 語言天賦 " +
    (t.languageGift ? "有" : "無")
  );
}
export function reportView(e: Audition, t: Talent, unlocked: boolean) {
  const p = e.process;
  let a = p?.entries[t.id];
  const awaitingResult = !!a && !p?.result && a.personal === false;
  if (a && awaitingResult) {
    // Keep departmental judgements private until the common release date.
    a = {
      portrait: a.portrait,
      overall: a.overall,
      focus: a.focus,
      estimates: e.source ? {} : a.estimates,
      grades: e.source ? [] : a.grades,
      log: {},
    };
  }
  const will = ["非常低", "較低", "猶豫", "較高", "非常高"];
  const bio = {
    portrait: a?.portrait ?? "portrait:" + t.id,
    born: t.identity.born,
    raised: t.identity.raised,
  };
  if (!a) return { ...bio, record: undefined };
  const {
    interest: weights,
    prepared: _prepared,
    lowest: _lowest,
    reviewBounds: _bounds,
    slip: _slip,
    publicCurve: _curve,
    ...safe
  } = a;
  return {
    ...bio,
    record: {
      ...safe,
      log: p?.active === t.id ? a.log : {},
      comment:
        p?.result && a.personal === false
          ? (
              a.log.主管綜合評語 ?? a.log["部門基礎代辦（潛力僅供粗估）"]
            )?.replace(
              /，(?:一般|酌情|特殊|強烈推薦|推薦)錄取。/g,
              "，建議培養。",
            )
          : undefined,
      hasCreation:
        (awaitingResult && !e.source) ||
        p?.active === t.id ||
        a.pass !== undefined
          ? t.creation !== null
          : undefined,
      awaitingResult,
      overall:
        !e.source && !awaitingResult && a.pass === undefined
          ? a.overall
          : undefined,
      sortMid:
        !e.source && !p?.result ? (a.overall[0] + a.overall[1]) / 2 : undefined,
      available: p?.active === t.id ? options(a, p, t) : [],
      insight: unlocked && a.personal ? reveal(t) : undefined,
      willingness:
        p?.result && a.pass
          ? weights?.map(
              (x) =>
                will[[40, 50, 60, 70, 101].findIndex((limit) => x < limit)],
            )
          : undefined,
    },
  };
}
