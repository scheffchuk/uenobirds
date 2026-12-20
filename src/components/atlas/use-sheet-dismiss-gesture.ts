"use client";

import {
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
  type PointerEvent,
  type RefObject,
} from "react";

const DISMISS_THRESHOLD_PX = 80;
const DISMISS_MIN_FLICK_PX = 44;
const DISMISS_VELOCITY_PX_PER_MS = 0.11;
const MIN_FLICK_ELAPSED_MS = 16;
const DRAG_MOVE_THRESHOLD_PX = 8;
const BACKDROP_FADE_DISTANCE_PX = 320;
const MOBILE_BREAKPOINT_QUERY = "(min-width: 768px)";

const INTERACTIVE_DRAG_IGNORE_SELECTOR =
  "a, button, input, select, textarea, [role='button'], [role='link']";

function applyBoundaryDamping(rawDelta: number): number {
  if (rawDelta >= 0) return rawDelta;
  // Rising resistance when pulling slightly past the top boundary.
  return -Math.min(20, Math.round(Math.log1p(-rawDelta) * 3.5));
}

function shouldDismissDrag(
  rawDelta: number,
  elapsedMs: number,
  recentVelocityPxPerMs: number,
): boolean {
  if (rawDelta >= DISMISS_THRESHOLD_PX) return true;
  if (rawDelta < DISMISS_MIN_FLICK_PX || elapsedMs < MIN_FLICK_ELAPSED_MS) {
    return false;
  }
  return (
    rawDelta / elapsedMs > DISMISS_VELOCITY_PX_PER_MS ||
    recentVelocityPxPerMs > DISMISS_VELOCITY_PX_PER_MS * 2
  );
}

function findTouch(list: TouchList, id: number): Touch | null {
  for (let i = 0; i < list.length; i++) {
    const touch = list.item(i);
    if (touch && touch.identifier === id) return touch;
  }
  return null;
}

/**
 * Coordinates 1:1 downward pull-to-dismiss for mobile bottom sheets from both
 * the top grab handle (pointer events) and the sheet body at `scrollTop <= 0`
 * (touch events), while fading the backdrop proportionally to drag progress.
 */
export function useSheetDismissGesture({
  enabled,
  frameRef,
  backdropRef,
  scrollRef,
  onDismiss,
}: {
  enabled: boolean;
  frameRef: RefObject<HTMLDivElement | null>;
  backdropRef: RefObject<HTMLButtonElement | null>;
  scrollRef: RefObject<HTMLDivElement | null>;
  onDismiss: () => void;
}) {
  const activePointerIdRef = useRef<number | null>(null);
  const dragStartYRef = useRef<number | null>(null);
  const dragStartTimeRef = useRef<number>(0);
  const lastDragYRef = useRef<number>(0);
  const lastDragTimeRef = useRef<number>(0);
  const recentVelocityRef = useRef<number>(0);
  const draggedRef = useRef(false);

  const dismissLatest = useEffectEvent(onDismiss);

  const beginDragVisuals = useCallback(() => {
    if (frameRef.current) frameRef.current.style.transition = "none";
    if (backdropRef.current) backdropRef.current.style.transition = "none";
  }, [backdropRef, frameRef]);

  const applyDragVisuals = useCallback(
    (rawDelta: number) => {
      const offset = applyBoundaryDamping(rawDelta);
      if (frameRef.current) {
        frameRef.current.style.transform = `translateY(${offset}px)`;
      }
      if (backdropRef.current) {
        const progress = Math.min(
          1,
          Math.max(0, offset) / BACKDROP_FADE_DISTANCE_PX,
        );
        backdropRef.current.style.opacity = String(1 - progress);
      }
    },
    [backdropRef, frameRef],
  );

  const restoreTransitions = useCallback(() => {
    if (frameRef.current) frameRef.current.style.transition = "";
    if (backdropRef.current) backdropRef.current.style.transition = "";
  }, [backdropRef, frameRef]);

  const resetDragVisuals = useCallback(() => {
    restoreTransitions();
    if (frameRef.current) frameRef.current.style.transform = "";
    if (backdropRef.current) backdropRef.current.style.opacity = "";
  }, [backdropRef, frameRef, restoreTransitions]);

  // Allow swiping down anywhere on the mobile sheet body when scrolled to top.
  useEffect(() => {
    if (!enabled) return;
    const scrollEl = scrollRef.current;
    if (!scrollEl) return;

    let trackedTouchId: number | null = null;
    let startX = 0;
    let startY = 0;
    let dragOriginY = 0;
    let startTime = 0;
    let lastY = 0;
    let lastTime = 0;
    let recentVelocity = 0;
    let mode: "pending" | "drag" | "scroll" = "pending";

    const isDesktop = () =>
      typeof window.matchMedia === "function" &&
      window.matchMedia(MOBILE_BREAKPOINT_QUERY).matches;

    const onTouchStart = (event: TouchEvent) => {
      if (
        trackedTouchId !== null ||
        event.touches.length !== 1 ||
        isDesktop() ||
        scrollEl.scrollTop > 0
      ) {
        return;
      }
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest(INTERACTIVE_DRAG_IGNORE_SELECTOR)) return;
      const touch = event.touches.item(0);
      if (!touch) return;
      trackedTouchId = touch.identifier;
      startX = touch.clientX;
      startY = touch.clientY;
      dragOriginY = touch.clientY;
      startTime = performance.now();
      lastY = touch.clientY;
      lastTime = startTime;
      recentVelocity = 0;
      mode = "pending";
    };

    const onTouchMove = (event: TouchEvent) => {
      if (trackedTouchId === null) return;
      const touch = findTouch(event.touches, trackedTouchId);
      if (!touch) return;

      const dx = touch.clientX - startX;
      const dy = touch.clientY - startY;

      if (mode === "pending") {
        if (Math.hypot(dx, dy) < DRAG_MOVE_THRESHOLD_PX) return;
        if (dy > 0 && Math.abs(dy) >= Math.abs(dx) && scrollEl.scrollTop <= 0) {
          mode = "drag";
          dragOriginY = touch.clientY;
          startTime = performance.now();
          lastY = touch.clientY;
          lastTime = startTime;
          beginDragVisuals();
        } else {
          mode = "scroll";
          return;
        }
      }

      if (mode !== "drag") return;

      if (event.cancelable) event.preventDefault();
      const now = performance.now();
      const dt = now - lastTime;
      if (dt > 0) {
        recentVelocity = (touch.clientY - lastY) / dt;
        lastY = touch.clientY;
        lastTime = now;
      }
      applyDragVisuals(touch.clientY - dragOriginY);
    };

    const onTouchEnd = (event: TouchEvent) => {
      if (trackedTouchId === null) return;
      const touch = findTouch(event.changedTouches, trackedTouchId);
      if (!touch) return;

      const wasDragging = mode === "drag";
      const rawDelta = touch.clientY - dragOriginY;
      const elapsedMs = performance.now() - startTime;
      const velocity = recentVelocity;
      trackedTouchId = null;
      mode = "pending";

      if (!wasDragging) return;

      restoreTransitions();
      if (
        event.type !== "touchcancel" &&
        shouldDismissDrag(rawDelta, elapsedMs, velocity)
      ) {
        dismissLatest();
      } else {
        resetDragVisuals();
      }
    };

    scrollEl.addEventListener("touchstart", onTouchStart, { passive: true });
    scrollEl.addEventListener("touchmove", onTouchMove, { passive: false });
    scrollEl.addEventListener("touchend", onTouchEnd);
    scrollEl.addEventListener("touchcancel", onTouchEnd);
    return () => {
      scrollEl.removeEventListener("touchstart", onTouchStart);
      scrollEl.removeEventListener("touchmove", onTouchMove);
      scrollEl.removeEventListener("touchend", onTouchEnd);
      scrollEl.removeEventListener("touchcancel", onTouchEnd);
    };
  }, [
    applyDragVisuals,
    beginDragVisuals,
    enabled,
    resetDragVisuals,
    restoreTransitions,
    scrollRef,
  ]);

  const handleDragStart = (event: PointerEvent<HTMLButtonElement>) => {
    if (activePointerIdRef.current !== null) return;
    const pointerId = event.pointerId ?? 0;
    activePointerIdRef.current = pointerId;
    dragStartYRef.current = event.clientY;
    dragStartTimeRef.current = performance.now();
    lastDragYRef.current = event.clientY;
    lastDragTimeRef.current = dragStartTimeRef.current;
    recentVelocityRef.current = 0;
    draggedRef.current = false;
    beginDragVisuals();
    try {
      event.currentTarget.setPointerCapture?.(pointerId);
    } catch {
      // Ignore synthetic/inactive pointer ids that cannot be captured.
    }
  };

  const handleDragMove = (event: PointerEvent<HTMLButtonElement>) => {
    const pointerId = event.pointerId ?? 0;
    if (
      dragStartYRef.current === null ||
      activePointerIdRef.current !== pointerId
    ) {
      return;
    }
    const rawDelta = event.clientY - dragStartYRef.current;
    if (Math.abs(rawDelta) > DRAG_MOVE_THRESHOLD_PX) {
      draggedRef.current = true;
    }
    const now = performance.now();
    const dt = now - lastDragTimeRef.current;
    if (dt > 0) {
      recentVelocityRef.current = (event.clientY - lastDragYRef.current) / dt;
      lastDragYRef.current = event.clientY;
      lastDragTimeRef.current = now;
    }
    applyDragVisuals(rawDelta);
  };

  const handleDragEnd = (event: PointerEvent<HTMLButtonElement>) => {
    const pointerId = event.pointerId ?? 0;
    if (
      dragStartYRef.current === null ||
      activePointerIdRef.current !== pointerId
    ) {
      return;
    }
    const rawDelta = event.clientY - dragStartYRef.current;
    const elapsedMs = performance.now() - dragStartTimeRef.current;
    const recentVelocity = recentVelocityRef.current;
    activePointerIdRef.current = null;
    dragStartYRef.current = null;

    restoreTransitions();
    try {
      event.currentTarget.releasePointerCapture?.(pointerId);
    } catch {
      // Ignore if capture was not active.
    }

    if (
      event.type !== "pointercancel" &&
      shouldDismissDrag(rawDelta, elapsedMs, recentVelocity)
    ) {
      onDismiss();
    } else {
      resetDragVisuals();
    }
  };

  const handleTap = () => {
    if (draggedRef.current) {
      draggedRef.current = false;
      return;
    }
    onDismiss();
  };

  return {
    handleProps: {
      onPointerDown: handleDragStart,
      onPointerMove: handleDragMove,
      onPointerUp: handleDragEnd,
      onPointerCancel: handleDragEnd,
      onClick: handleTap,
    },
  };
}
