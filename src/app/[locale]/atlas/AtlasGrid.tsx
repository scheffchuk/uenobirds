"use client";

import {
  ArrowDownAZIcon,
  BarChart3Icon,
  CalendarRangeIcon,
  MapPinIcon,
} from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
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
import type { PlaceFilter } from "@/lib/season/url";
import type { AppLocale } from "@/i18n/routing";
import { cn } from "@/lib/utils";

export type AtlasGridItem = SortableAtlasItem & {
  content?: ReactNode;
};

const DEFAULT_SORT_OPTIONS: { key: AtlasSortKey; labelKey: string }[] = [
  { key: "prevalence", labelKey: "sortPrevalence" },
  { key: "alpha", labelKey: "sortAlpha" },
  { key: "peak", labelKey: "sortPeak" },
];

const ZOO_SORT_OPTIONS: { key: AtlasSortKey; labelKey: string }[] = [
  { key: "alpha", labelKey: "sortAlpha" },
  { key: "area", labelKey: "sortZooArea" },
];

function SortIcon({ sortKey }: { sortKey: AtlasSortKey }) {
  switch (sortKey) {
    case "prevalence":
      return <BarChart3Icon aria-hidden className="size-3.5" />;
    case "alpha":
      return <ArrowDownAZIcon aria-hidden className="size-3.5" />;
    case "peak":
      return <CalendarRangeIcon aria-hidden className="size-3.5" />;
    case "area":
      return <MapPinIcon aria-hidden className="size-3.5" />;
  }
}

export function AtlasGrid<T extends AtlasGridItem = AtlasGridItem>({
  items,
  place = "all",
  renderItem,
}: {
  items: readonly T[];
  place?: PlaceFilter;
  renderItem?: (item: T, index: number) => ReactNode;
}) {
  const t = useTranslations("Atlas");
  const locale = useLocale() as AppLocale;
  const sortOptions =
    place === "zoo" ? ZOO_SORT_OPTIONS : DEFAULT_SORT_OPTIONS;
  const [prevPlace, setPrevPlace] = useState<PlaceFilter>(place);
  const [sortBy, setSortBy] = useState<AtlasSortKey>(
    place === "zoo" ? "alpha" : "prevalence",
  );
  if (prevPlace !== place) {
    setPrevPlace(place);
    if (place === "zoo") {
      setSortBy("alpha");
    } else if (prevPlace === "zoo") {
      setSortBy("prevalence");
    }
  }
  const effectiveSort = sortOptions.some((option) => option.key === sortBy)
    ? sortBy
    : sortOptions[0]!.key;
  const activeSortIndex = Math.max(
    0,
    sortOptions.findIndex((option) => option.key === effectiveSort),
  );

  const sorted = useMemo(
    () => sortAtlasItems(items, effectiveSort, locale),
    [items, locale, effectiveSort],
  );

  return (
    <TooltipProvider>
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3">
          <p
            role="status"
            className="font-mono text-[11px] text-ink-soft tabular-nums"
          >
            {t("results", { count: sorted.length })}
          </p>

          <div
            role="group"
            aria-label={t("sortLabel")}
            className="relative inline-flex items-center rounded-full bg-paper-2 p-[3px] shadow-(--recess)"
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-[3px] left-[3px] z-0 w-8 rounded-full bg-background shadow-(--raised) transition-transform duration-200 ease-[cubic-bezier(0.77,0,0.175,1)] motion-reduce:transition-none"
              style={{ transform: `translateX(${activeSortIndex * 100}%)` }}
            />
            {sortOptions.map((option) => {
              const active = effectiveSort === option.key;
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
                    <SortIcon sortKey={option.key} />
                  </TooltipTrigger>
                  <TooltipContent side="bottom">{label}</TooltipContent>
                </Tooltip>
              );
            })}
          </div>
        </div>

        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4">
          {sorted.map((item, index) => (
            <li key={item.slug} className="atlas-grid-item">
              {renderItem ? renderItem(item, index) : item.content}
            </li>
          ))}
        </ul>
      </div>
    </TooltipProvider>
  );
}
