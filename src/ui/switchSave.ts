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
