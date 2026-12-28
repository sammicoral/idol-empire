import { gameDateText } from "./format";

export function SigningReply({
  message,
  reason,
  due,
}: {
  message?: string;
  reason?: string;
  due: string;
}) {
  if (!message) return null;
  return (
    <div className="exchange signingReply">
      <small>簽約回覆 · {gameDateText(due)}</small>
      {message}
      {reason && <small>主要原因 · {reason}</small>}
    </div>
  );
}
