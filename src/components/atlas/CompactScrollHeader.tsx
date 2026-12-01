"use client";

import { useEffect, useState } from "react";
import { FastLink } from "@/components/ui/fast-link";
import { cn } from "@/lib/utils";

const COMPACT_ENTER_Y = 56;
const COMPACT_EXIT_Y = 20;

/**
 * Editorial Atlas heading that smoothly shrinks into a single sticky
 * frosted-glass bar as the visitor scrolls down.
 * Uses scroll hysteresis so header height changes never oscillate.
 */
export function CompactScrollHeader({ title }: { title: string }) {
  const [compact, setCompact] = useState(false);

  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const y = window.scrollY;
      setCompact((prev) => {
        if (!prev && y > COMPACT_ENTER_Y) return true;
        if (prev && y < COMPACT_EXIT_Y) return false;
        return prev;
      });
    };
    const onScroll = () => {
      if (!raf) raf = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <header
      data-compact={compact ? "true" : "false"}
      className="compact-scroll-header relative w-full"
    >
      {/* In-flow editorial title — never changes height on scroll */}
      <div className="flex w-full flex-col items-center justify-center px-16 pt-10 pb-2 text-center sm:px-24 md:pt-8">
        <h1 className="font-heading text-[clamp(24px,3vw,36px)] leading-none tracking-tight text-ink">
          <FastLink href="/about" className="transition-colors hover:text-ink-2">
            {title}
          </FastLink>
        </h1>
      </div>

      {/* Fixed-height compact bar revealed via GPU transform + opacity */}
      <div
        aria-hidden={!compact}
        className={cn(
          "fixed inset-x-0 top-0 z-20 flex min-h-[66px] w-full items-center justify-center bg-background/88 px-16 py-3 text-center shadow-[0_1px_0_rgba(26,22,18,0.09)] backdrop-blur-md transition-[opacity,transform] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:translate-y-0 motion-reduce:transition-opacity sm:px-24 md:min-h-[74px]",
          compact
            ? "pointer-events-auto translate-y-0 opacity-100"
            : "pointer-events-none -translate-y-1.5 opacity-0",
        )}
      >
        <FastLink
          href="/about"
          tabIndex={compact ? 0 : -1}
          className="font-heading text-base leading-tight tracking-[0.14em] text-ink uppercase transition-colors hover:text-ink-2 md:text-lg"
        >
          {title}
        </FastLink>
      </div>
    </header>
  );
}
