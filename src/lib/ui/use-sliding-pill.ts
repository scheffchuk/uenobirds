"use client";

import { useLayoutEffect, useRef, type RefObject } from "react";

/**
 * Syncs a sliding pill indicator's width and X translation to the currently
 * active item inside a segmented control, updating on resize.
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

    const sync = (instant = false) => {
      const current = track.querySelector<HTMLElement>(activeSelector);
      if (!current) return;
      if (instant) {
        pill.style.transition = "none";
      }
      pill.style.width = `${current.offsetWidth}px`;
      pill.style.transform = `translateX(${current.offsetLeft}px)`;
      if (instant) {
        void pill.offsetWidth;
        pill.style.transition = "";
      }
    };

    const isFirst = !initializedRef.current;
    initializedRef.current = true;
    sync(isFirst);

    const onResize = () => sync(true);
    const ro = new ResizeObserver(onResize);
    ro.observe(track);
    if (childSelector) {
      for (const el of track.querySelectorAll(childSelector)) {
        ro.observe(el);
      }
    }
    return () => ro.disconnect();
  }, [trackRef, pillRef, activeSelector, watchKey, childSelector]);
}
