import { createContext, useContext, useLayoutEffect, useState } from "react";

// One snapshot per browser history entry, never per route or save slot.
export type Visit = { y: number; fields: Map<string, unknown> };
export const VisitContext = createContext<Visit | null>(null);
export function useVisitState<T>(key: string, initial: T) {
  const visit = useContext(VisitContext);
  const [value, set] = useState<T>(() =>
    visit?.fields.has(key) ? (visit.fields.get(key) as T) : initial,
  );
  useLayoutEffect(() => {
    visit?.fields.set(key, value);
  }, [visit, key, value]);
  return [value, set] as const;
}
export function useDisclosure(key: string) {
  const [open, set] = useVisitState(key, false);
  return {
    open,
    onToggle: (event: React.SyntheticEvent<HTMLDetailsElement>) =>
      set(event.currentTarget.open),
  };
}
