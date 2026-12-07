"use client";

import { useRef, type ComponentProps } from "react";

type Props = Omit<ComponentProps<"a">, "href"> & {
  href: string;
};

/**
 * Accessible filter link that updates the URL in-place via `history.replaceState`
 * on primary press (zero RSC round-trip / prefetch) while keeping native link
 * behavior for modifier clicks, middle-click, and open-in-new-tab.
 */
export function FilterLink({ href, onClick, onMouseDown, ...props }: Props) {
  const handledOnMouseDown = useRef(false);
  const resetTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );

  const applyFilterUrl = () => {
    const current = `${window.location.pathname}${window.location.search}`;
    if (current !== href) {
      window.history.replaceState(null, "", href);
    }
  };

  return (
    <a
      {...props}
      href={href}
      onMouseDown={(event) => {
        const shouldIntercept =
          !event.metaKey &&
          !event.ctrlKey &&
          !event.shiftKey &&
          !event.altKey &&
          event.button === 0;

        if (!shouldIntercept) {
          onMouseDown?.(event);
          return;
        }

        handledOnMouseDown.current = true;
        clearTimeout(resetTimer.current);
        resetTimer.current = setTimeout(() => {
          handledOnMouseDown.current = false;
        }, 500);
        event.preventDefault();
        applyFilterUrl();
        onMouseDown?.(event);
      }}
      onClick={(event) => {
        if (handledOnMouseDown.current) {
          clearTimeout(resetTimer.current);
          handledOnMouseDown.current = false;
          event.preventDefault();
          return;
        }

        const shouldIntercept =
          !event.metaKey &&
          !event.ctrlKey &&
          !event.shiftKey &&
          !event.altKey &&
          event.button === 0;

        if (shouldIntercept) {
          event.preventDefault();
          applyFilterUrl();
        }

        onClick?.(event);
      }}
    />
  );
}
