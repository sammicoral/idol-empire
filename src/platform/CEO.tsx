import { createContext, useContext, useState } from "react";
import { validCEO } from "../engine/ceo";
export const CEOContext = createContext<(name: string) => Promise<void>>(
  async () => {
    throw Error();
  },
);
export function CEOForm() {
  const [name, set] = useState(""),
    [error, fail] = useState(""),
    write = useContext(CEOContext);
  return (
    <form
      className="ceoForm"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!validCEO(name)) return fail("請輸入有效的 CEO 姓名。");
        try {
          await write(name);
        } catch {
          fail("儲存失敗，請重新讀取存檔。");
        }
      }}
    >
      <label>
        公司設定 · CEO 姓名
        <input
          aria-label="CEO 姓名"
          value={name}
          onChange={(e) => set(e.target.value)}
        />
      </label>
      <button>儲存姓名</button>
      {error && <span role="alert">{error}</span>}
    </form>
  );
}
