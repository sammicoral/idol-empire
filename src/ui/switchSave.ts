export type LoadChoice = "save" | "discard" | "cancel";

export async function switchSave(
  choice: LoadChoice,
  persist: () => Promise<void>,
  open: () => Promise<void>,
) {
  if (choice === "cancel") return;
  if (choice === "save") await persist();
  await open();
}
export const saveCash = (n: number) =>
  "約₩" +
  (n / 1e8).toLocaleString("zh-TW", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }) +
  "億";
