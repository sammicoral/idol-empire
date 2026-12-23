import { useState } from "react";
export const cards = [
  "可用資金",
  "公司債務",
  "公司聲望",
  "營運狀態",
  "旗下團體",
  "已出道藝人",
  "練習生",
  "核心員工",
];
const defaults = {
  collapsed: false,
  badge: true,
  artists: false,
  trainees: false,
  order: cards,
  hidden: [] as string[],
};
export type Prefs = typeof defaults;
export type Change = (patch: Partial<Prefs>) => void;
export function useLocal<T>(key: string, initial: T) {
  const [value, set] = useState<T>(() => {
    try {
      return JSON.parse(localStorage.getItem(key) ?? "null") ?? initial;
    } catch {
      return initial;
    }
  });
  const [failed, warn] = useState(false);
  function update(next: T) {
    set(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
      warn(false);
    } catch {
      warn(true);
    }
  }
  return [value, update, failed] as const;
}
export function usePrefs() {
  const [data, save, failed] = useLocal("idol.platform.1", defaults);
  const { compact: _obsolete, ...current } = data as Prefs & {
    compact?: boolean;
  };
  const prefs = {
    ...defaults,
    ...current,
    order: (current.order ?? cards).filter((n) => cards.includes(n)),
  };
  const change: Change = (patch) => save({ ...prefs, ...patch });
  return { prefs, change, failed };
}
