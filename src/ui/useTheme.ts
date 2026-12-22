import { useState } from "react";
type Theme = "light" | "dark";
const key = "idol-empire.theme";
export function useTheme() {
  const [theme, setTheme] = useState<Theme>(() => {
    try {
      return localStorage.getItem(key) === "dark" ? "dark" : "light";
    } catch {
      return "light";
    }
  });
  const [temporary, setTemporary] = useState(false);
  function choose(value: Theme) {
    setTheme(value);
    try {
      localStorage.setItem(key, value);
      setTemporary(false);
    } catch {
      setTemporary(true);
    }
  }
  return { theme, choose, temporary };
}
