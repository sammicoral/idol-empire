import { createContext, useContext, useState } from "react";
import { Check } from "lucide-react";
import { colors } from "./colors";
export const ColorContext = createContext<(color: string) => Promise<void>>(
  async () => {
    throw Error();
  },
);
export function Swatches({
  color,
  preview,
}: {
  color: string;
  preview?: (c: string) => void;
}) {
  const save = useContext(ColorContext);
  const [error, set] = useState(false);
  return (
    <>
      <div className="swatches">
        {colors.map((c, i) => (
          <button
            key={c}
            aria-label={
              [
                "玫瑰粉",
                "鳶尾紫",
                "海洋藍",
                "松石綠",
                "琥珀橘",
                "石墨灰",
                "紅色",
                "黃色",
              ][i]
            }
            aria-pressed={color === c}
            style={{
              background: c,
              color: i === 7 || i === 4 ? "#161616" : "white",
            }}
            onClick={() => {
              set(false);
              if (preview) preview(c);
              else save(c).catch(() => set(true));
            }}
          >
            {color === c && <Check />}
          </button>
        ))}
      </div>
      {error && <p role="alert">無法保存代表色，請重新讀取存檔。</p>}
    </>
  );
}
