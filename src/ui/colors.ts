import type { CSSProperties } from "react";
export const rose = "#C15C8C";
export const colors = [
  rose,
  "#7858C6",
  "#3268BE",
  "#128578",
  "#CE712F",
  "#435066",
  "#CC3344",
  "#F5C518",
];
export function palette(color: string, dark: boolean) {
  const channels = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
  function mix(target: number, t: number) {
    return channels.map((v) => Math.round(v + (target - v) * t));
  }
  const rgb = (values: number[]) => "rgb(" + values.join(",") + ")";
  let accent = channels;
  for (let i = 1; i <= 20; i++) {
    const [r, g, b] = accent.map((v) =>
      v / 255 <= 0.04045 ? v / 3294.6 : ((v / 255 + 0.055) / 1.055) ** 2.4,
    );
    const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    if (dark ? l >= 0.43 : l <= 0.135) break;
    accent = mix(dark ? 255 : 0, i / 20);
  }
  return {
    "--brand": color,
    "--accent": rgb(accent),
    "--bg": dark
      ? rgb(mix(21, 0.955))
      : color === rose
        ? "#F9F3F6"
        : rgb(mix(255, 0.965)),
    "--soft": color === rose ? "#EED0DF" : rgb(mix(255, 0.74)),
    "--label": rgb(mix(255, 0.48)),
    "--line": rgb(mix(dark ? 65 : 220, 0.84)),
  } as CSSProperties;
}
