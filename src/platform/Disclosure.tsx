import type { ComponentProps } from "react";

// Native summaries keep their keyboard behaviour. Only direct peers participate.
// A wrapper may opt in as a row when controls live outside its details element.
export function Disclosure({ onToggle, ...props }: ComponentProps<"details">) {
  return (
    <details
      {...props}
      data-disclosure=""
      onToggle={(event) => {
        const current = event.currentTarget;
        if (current.open) {
          const row = current.parentElement?.hasAttribute("data-disclosure-row")
            ? current.parentElement
            : current;
          const parent = row.parentElement;
          if (parent) {
            let closed = false;
            for (const child of parent.children) {
              const peer = child.hasAttribute("data-disclosure-row")
                ? child.querySelector(":scope > details[data-disclosure]")
                : child;
              if (
                peer instanceof HTMLDetailsElement &&
                peer !== current &&
                peer.hasAttribute("data-disclosure") &&
                peer.open
              ) {
                peer.open = false;
                closed = true;
              }
            }
            if (closed) keepVisible(current.querySelector("summary"));
          }
        }
        onToggle?.(event);
      }}
    />
  );
}
export function keepVisible(trigger: HTMLElement | null) {
  requestAnimationFrame(() => {
    if (trigger?.isConnected)
      trigger.scrollIntoView({ block: "nearest", inline: "nearest" });
  });
}
