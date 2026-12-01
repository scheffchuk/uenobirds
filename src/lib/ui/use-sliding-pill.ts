"use client";

import { useLayoutEffect, useRef, type RefObject } from "react";

/**
 * Syncs a sliding pill indicator's clip-path inset to the currently active
 * item inside a variable-width segmented control, avoiding layout `width`
 * transitions and suppressing animation on initial mount and resize.
 */
export function useSlidingPill(
  trackRef: RefObject<HTMLElement | null>,
  pillRef: RefObject<HTMLElement | null>,
  activeSelector: string,
  watchKey: string,
  childSelector?: string,
) {
  const initializedRef = useRef(false);

  useLayoutEffect(() => {
    const track = trackRef.current;
    const pill = pillRef.current;
    if (!track || !pill) return;

    const applyClip = (animate: boolean) => {
      const current = track.querySelector<HTMLElement>(activeSelector);
      if (!current) return;
      const trackWidth = track.clientWidth;
      if (trackWidth <= 0) return;

      const left = current.offsetLeft;
      const right = Math.max(0, trackWidth - (left + current.offsetWidth));

      if (!animate) {
        pill.style.transition = "none";
      }
      pill.style.clipPath = `inset(0px ${right}px 0px ${left}px round 999px)`;
      if (!animate) {
        // Force style flush so subsequent state changes transition cleanly.
        void pill.offsetWidth;
        pill.style.transition = "";
      }
    };

    applyClip(initializedRef.current);
    initializedRef.current = true;

    const ro = new ResizeObserver(() => applyClip(false));
    ro.observe(track);
    if (childSelector) {
      for (const el of track.querySelectorAll(childSelector)) {
        ro.observe(el);
      }
    }
    return () => ro.disconnect();
  }, [trackRef, pillRef, activeSelector, watchKey, childSelector]);
}
