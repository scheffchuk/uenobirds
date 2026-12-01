"use client";

import { ArrowDownAZIcon, BarChart3Icon, CalendarRangeIcon } from "lucide-react";
import { useMemo, useRef, useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  sortAtlasItems,
  type AtlasSortKey,
  type SortableAtlasItem,
} from "@/lib/atlas/sort";
import { useSlidingPill } from "@/lib/ui/use-sliding-pill";
import type { AppLocale } from "@/i18n/routing";
import { cn } from "@/lib/utils";

export type AtlasGridItem = SortableAtlasItem & {
  content: ReactNode;
};

const SORT_OPTIONS: { key: AtlasSortKey; labelKey: string }[] = [
  { key: "prevalence", labelKey: "sortPrevalence" },
  { key: "alpha", labelKey: "sortAlpha" },
  { key: "peak", labelKey: "sortPeak" },
];

export function AtlasGrid({ items }: { items: AtlasGridItem[] }) {
  const t = useTranslations("Atlas");
  const locale = useLocale() as AppLocale;
  const [sortBy, setSortBy] = useState<AtlasSortKey>("prevalence");
  const sortTrackRef = useRef<HTMLDivElement>(null);
  const sortPillRef = useRef<HTMLSpanElement>(null);

  useSlidingPill(sortTrackRef, sortPillRef, 'button[aria-pressed="true"]', sortBy);

  const sorted = useMemo(
    () => sortAtlasItems(items, sortBy, locale),
    [items, locale, sortBy],
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <p
          role="status"
          className="font-mono text-[11px] text-ink-soft tabular-nums"
        >
          {t("results", { count: sorted.length })}
        </p>

        <TooltipProvider>
          <div
            ref={sortTrackRef}
            role="group"
            aria-label={t("sortLabel")}
            className="relative inline-flex items-center rounded-full bg-paper-2 p-[3px] shadow-(--recess)"
          >
            <span
              ref={sortPillRef}
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-[3px] left-0 z-0 rounded-full bg-background shadow-(--raised) transition-[transform,width] duration-300 ease-[cubic-bezier(0.7,0.05,0.2,1)]"
            />
            {SORT_OPTIONS.map((option) => {
              const active = sortBy === option.key;
              const label = t(option.labelKey);
              return (
                <Tooltip key={option.key}>
                  <TooltipTrigger
                    render={
                      <button
                        type="button"
                        aria-label={label}
                        aria-pressed={active}
                        onClick={() => setSortBy(option.key)}
                        className={cn(
                          "relative z-10 inline-flex h-7 w-8 items-center justify-center rounded-full transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/60",
                          active
                            ? "text-ink"
                            : "text-ink-soft hover:text-ink",
                        )}
                      />
                    }
                  >
                    {option.key === "prevalence" ? (
                      <BarChart3Icon aria-hidden className="size-3.5" />
                    ) : option.key === "alpha" ? (
                      <ArrowDownAZIcon aria-hidden className="size-3.5" />
                    ) : (
                      <CalendarRangeIcon aria-hidden className="size-3.5" />
                    )}
                  </TooltipTrigger>
                  <TooltipContent side="bottom">{label}</TooltipContent>
                </Tooltip>
              );
            })}
          </div>
        </TooltipProvider>
      </div>

      <ul className="grid grid-cols-1 gap-3 group-has-[[data-filtering]]:opacity-60 group-has-[[data-filtering]]:transition-opacity sm:grid-cols-2 sm:gap-5 lg:grid-cols-4">
        {sorted.map((item) => (
          <li key={item.slug}>{item.content}</li>
        ))}
      </ul>
    </div>
  );
}
