"use client";

import { usePathname, useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
  type PointerEvent,
  type ReactNode,
} from "react";
import { useTranslations } from "next-intl";
import { stripLocalePrefix } from "@/lib/season/canonicalize";

const DISMISS_THRESHOLD_PX = 110;
const DISMISS_MIN_FLICK_PX = 48;
const DISMISS_VELOCITY_PX_PER_MS = 0.11;
const MIN_FLICK_ELAPSED_MS = 16;
const DRAG_MOVE_THRESHOLD_PX = 8;

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function applyBoundaryDamping(rawDelta: number): number {
  if (rawDelta >= 0) return rawDelta;
  // Rising resistance when pulling slightly past the top boundary.
  return -Math.min(20, Math.round(Math.log1p(-rawDelta) * 3.5));
}

export function PostcardModal({
  children,
  onClose,
}: {
  children: ReactNode;
  /** Optional test/override close callback; defaults to `router.back()`. */
  onClose?: () => void;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const t = useTranslations("AtlasDetail");
  const dialogRef = useRef<HTMLDivElement>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const dragStartYRef = useRef<number | null>(null);
  const dragStartTimeRef = useRef<number>(0);
  const draggedRef = useRef(false);

  // If the visitor soft-navigates to another top-level route (e.g. /about) while
  // the parallel @modal slot stays mounted, hide the modal cleanly.
  const strippedPath = pathname ? stripLocalePrefix(pathname) : "";
  const isSpeciesDetailPath = !pathname || strippedPath.startsWith("/atlas/");

  const dismiss = useCallback(() => {
    if (onClose) {
      onClose();
    } else {
      router.back();
    }
  }, [onClose, router]);

  const onDismiss = useEffectEvent(dismiss);

  useEffect(() => {
    if (!isSpeciesDetailPath) return;
    const previouslyFocused =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialogRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onDismiss();
        return;
      }
      if (event.key === "Tab" && dialogRef.current) {
        const focusables = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
        ).filter((el) => el.offsetParent !== null || el === document.activeElement);
        if (focusables.length === 0) {
          event.preventDefault();
          dialogRef.current.focus();
          return;
        }
        const first = focusables[0]!;
        const last = focusables[focusables.length - 1]!;
        if (event.shiftKey) {
          if (
            document.activeElement === first ||
            document.activeElement === dialogRef.current
          ) {
            event.preventDefault();
            last.focus();
          }
        } else if (document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
      previouslyFocused?.focus?.();
    };
  }, [isSpeciesDetailPath]);

  const handleDragStart = (event: PointerEvent<HTMLButtonElement>) => {
    // Ignore secondary touch points while a drag is already active.
    if (activePointerIdRef.current !== null) return;
    const pointerId = event.pointerId ?? 0;
    activePointerIdRef.current = pointerId;
    dragStartYRef.current = event.clientY;
    dragStartTimeRef.current = performance.now();
    draggedRef.current = false;
    if (dialogRef.current) {
      dialogRef.current.style.transition = "none";
    }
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
    const offset = applyBoundaryDamping(rawDelta);
    if (dialogRef.current) {
      dialogRef.current.style.transform = `translateY(${offset}px)`;
    }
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
    activePointerIdRef.current = null;
    dragStartYRef.current = null;

    if (dialogRef.current) {
      dialogRef.current.style.transition = "";
    }
    try {
      event.currentTarget.releasePointerCapture?.(pointerId);
    } catch {
      // Ignore if capture was not active.
    }

    const isVelocityFlick =
      event.type !== "pointercancel" &&
      rawDelta >= DISMISS_MIN_FLICK_PX &&
      elapsedMs >= MIN_FLICK_ELAPSED_MS &&
      rawDelta / elapsedMs > DISMISS_VELOCITY_PX_PER_MS;

    if (
      event.type !== "pointercancel" &&
      (rawDelta >= DISMISS_THRESHOLD_PX || isVelocityFlick)
    ) {
      dismiss();
    } else if (dialogRef.current) {
      dialogRef.current.style.transform = "";
    }
  };

  if (!isSpeciesDetailPath) return null;

  return (
    <dialog
      open
      className="postcard-modal-root fixed inset-0 z-50 m-0 grid h-full max-h-none w-full max-w-none place-items-end justify-items-center border-0 bg-transparent p-0 pt-3 md:place-items-center md:p-8"
      aria-modal="true"
      aria-label={t("quickViewLabel")}
    >
      <button
        type="button"
        tabIndex={-1}
        aria-hidden="true"
        className="postcard-modal-backdrop fixed inset-0 border-0 p-0"
        data-testid="postcard-backdrop"
        onClick={dismiss}
      />

      <div
        ref={dialogRef}
        tabIndex={-1}
        className="postcard-modal-frame relative z-10 flex max-h-[calc(100dvh-12px)] w-full max-w-[820px] flex-col overflow-hidden rounded-t-2xl outline-none md:max-h-[min(86dvh,600px)] md:rounded-[6px]"
      >
        {/* Mobile drag-to-dismiss handle */}
        <button
          type="button"
          aria-label={t("dragToClose")}
          onPointerDown={handleDragStart}
          onPointerMove={handleDragMove}
          onPointerUp={handleDragEnd}
          onPointerCancel={handleDragEnd}
          onClick={() => {
            if (draggedRef.current) {
              draggedRef.current = false;
              return;
            }
            dismiss();
          }}
          className="flex h-8 w-full shrink-0 cursor-grab touch-none items-center justify-center bg-(--card-stock) active:cursor-grabbing md:hidden"
        >
          <span
            aria-hidden="true"
            className="h-1 w-10 rounded-full bg-ink/25"
          />
        </button>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-(--card-stock) p-1.5 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] md:p-0">
          {children}
        </div>
      </div>
    </dialog>
  );
}
