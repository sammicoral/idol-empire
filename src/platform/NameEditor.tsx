import { createContext, useContext, useRef, useState } from "react";
import { Pencil } from "lucide-react";
import { checkName, suggestion, type BirthName } from "../engine/birthName";
import type { Person } from "../engine/model";
export const NameWriter = createContext<
  (id: Person["id"], name: BirthName) => Promise<void>
>(async () => {
  throw Error();
});
export function NameEditor({ id, before }: { id: string; before: BirthName }) {
  const write = useContext(NameWriter),
    dialog = useRef<HTMLDialogElement>(null);
  const [draft, set] = useState(before),
    [confirmed, review] = useState<BirthName>(),
    [error, fail] = useState(""),
    [busy, lock] = useState(false);
  const hint = suggestion(draft.local.trim());
  function cancel() {
    if (!busy) dialog.current?.close();
  }
  async function submit() {
    if (busy) return;
    fail("");
    if (!confirmed) {
      try {
        review(checkName(before, draft));
      } catch (e) {
        fail((e as Error).message);
      }
      return;
    }
    lock(true);
    try {
      await write(id as Person["id"], confirmed);
    } catch {
      fail("無法儲存，請重新載入確認修改資格與存檔。");
      lock(false);
    }
  }
  return (
    <>
      <button
        type="button"
        className="birthEdit"
        aria-label="編輯本名"
        onClick={() => {
          set(before);
          review(undefined);
          fail("");
          dialog.current?.showModal();
        }}
      >
        <Pencil size={16} />
      </button>
      <dialog
        className="birthDialog"
        aria-label="練習生本名"
        ref={dialog}
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <h3>{confirmed ? "確認永久修改" : "編輯練習生本名"}</h3>
          <div>目前姓名　{before.legal}</div>
          <p>
            每名練習生僅可修改一次本名。修改後將永久覆蓋原始姓名，不保留改名紀錄。正式出道後不可修改。
          </p>
          {confirmed ? (
            <strong>
              新姓名　
              {[...new Set(Object.values(confirmed).filter(Boolean))].join(
                " ／ ",
              )}
            </strong>
          ) : (
            <>
              <label>
                中文顯示姓名
                <input
                  autoComplete="off"
                  value={draft.legal}
                  onChange={(e) =>
                    set({
                      ...draft,
                      legal: e.target.value,
                      local: draft.local === before.local ? "" : draft.local,
                      roman: draft.roman === before.roman ? "" : draft.roman,
                    })
                  }
                />
              </label>
              <label>
                原文姓名
                <input
                  autoComplete="off"
                  placeholder="留空沿用顯示姓名"
                  value={draft.local}
                  onChange={(e) => set({ ...draft, local: e.target.value })}
                />
              </label>
              <label>
                羅馬拼音或英文姓名
                <input
                  autoComplete="off"
                  placeholder="選填"
                  value={draft.roman}
                  onChange={(e) => set({ ...draft, roman: e.target.value })}
                />
              </label>
              {hint && (
                <button
                  type="button"
                  onClick={() => set({ ...draft, ...hint })}
                >
                  套用建議　{hint.legal} ／ {hint.roman}
                </button>
              )}
              <small>
                請確認各語言的姓名一致。變更顯示姓名會清除未更新的原文和拼音。
              </small>
            </>
          )}
          {error && <div role="alert">{error}</div>}
          <footer>
            <button type="button" disabled={busy} onClick={cancel}>
              取消
            </button>
            {confirmed && (
              <button
                type="button"
                disabled={busy}
                onClick={() => review(undefined)}
              >
                上一步
              </button>
            )}
            <button type="submit" disabled={busy}>
              {confirmed ? "確認修改" : "儲存"}
            </button>
          </footer>
        </form>
      </dialog>
    </>
  );
}
