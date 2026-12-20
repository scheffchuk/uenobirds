"use client";

import { XIcon } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
  type ReactNode,
} from "react";
import { useTranslations } from "next-intl";
import { stripLocalePrefix } from "@/lib/season/canonicalize";
import { useSheetDismissGesture } from "./use-sheet-dismiss-gesture";

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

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
  const backdropRef = useRef<HTMLButtonElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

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

  const { handleProps } = useSheetDismissGesture({
    enabled: isSpeciesDetailPath,
    frameRef: dialogRef,
    backdropRef,
    scrollRef,
    onDismiss: dismiss,
  });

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

  if (!isSpeciesDetailPath) return null;

  return (
    <dialog
      open
      className="postcard-modal-root fixed inset-0 z-50 m-0 grid h-full max-h-none w-full max-w-none place-items-end justify-items-center border-0 bg-transparent p-0 pt-[max(3.5rem,env(safe-area-inset-top,0px)+1rem)] md:place-items-center md:p-8"
      aria-modal="true"
      aria-label={t("quickViewLabel")}
    >
      <button
        ref={backdropRef}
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
        className="postcard-modal-frame relative z-10 flex max-h-[calc(100dvh-max(3.5rem,env(safe-area-inset-top,0px)+1rem))] w-full max-w-[820px] flex-col overflow-hidden rounded-t-2xl outline-none md:max-h-[min(86dvh,600px)] md:rounded-[6px]"
      >
        {/* Mobile sheet header: full-width drag/tap bar + explicit close button */}
        <div className="relative flex h-11 w-full shrink-0 items-center justify-center bg-(--card-stock) md:hidden">
          <button
            type="button"
            aria-label={t("dragToClose")}
            {...handleProps}
            className="flex h-full w-full cursor-grab touch-none items-center justify-center active:cursor-grabbing"
          >
            <span
              aria-hidden="true"
              className="h-1 w-11 rounded-full bg-ink/25"
            />
          </button>
          <button
            type="button"
            aria-label={t("closeModal")}
            onClick={dismiss}
            className="absolute top-1/2 right-1.5 flex size-11 -translate-y-1/2 items-center justify-center rounded-full text-ink-soft transition-colors hover:text-ink focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none active:scale-95"
          >
            <span className="flex size-7 items-center justify-center rounded-full bg-paper-2/90 shadow-[inset_0_0_0_1px_var(--card-rule)]">
              <XIcon aria-hidden="true" className="size-3.5" />
            </span>
          </button>
        </div>

        <div
          ref={scrollRef}
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-(--card-stock) p-1.5 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] md:p-0"
        >
          {children}
        </div>
      </div>
    </dialog>
  );
}
