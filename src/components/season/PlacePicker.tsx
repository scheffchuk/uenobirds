"use client";

import { useRef } from "react";
import { useLocale, useTranslations } from "next-intl";
import { FilterLink } from "@/components/season/FilterLink";
import type { AppLocale } from "@/i18n/routing";
import type { SeasonFilter } from "@/lib/season/types";
import {
  localizedHrefWithSeason,
  PLACE_FILTERS,
  type PlaceFilter,
  type SeasonPickerPath,
} from "@/lib/season/url";
import { useSlidingPill } from "@/lib/ui/use-sliding-pill";
import { cn } from "@/lib/utils";
import { seasonPickerItem, seasonPickerTrack } from "./season-picker-layout";

/** Place filter pills (`All` / `Wild` / `Ueno Zoo`) synced to `?place=` via `replaceState`. */
export function PlacePicker({
  value,
  season,
  pathname,
  className,
}: {
  value: PlaceFilter;
  season: SeasonFilter;
  pathname: SeasonPickerPath;
  className?: string;
}) {
  const t = useTranslations("Place");
  const locale = useLocale() as AppLocale;
  const trackRef = useRef<HTMLDivElement>(null);
  const pillRef = useRef<HTMLSpanElement>(null);

  useSlidingPill(trackRef, pillRef, "[data-pressed]", value, "a");

  return (
    <nav
      ref={trackRef}
      aria-label={t("ariaLabel")}
      className={cn(seasonPickerTrack, className)}
    >
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 z-0 [filter:drop-shadow(0_1px_1.5px_rgba(26,22,18,0.09))]"
      >
        <span
          ref={pillRef}
          className="absolute inset-x-0 inset-y-1 bg-background transition-[clip-path] duration-200 ease-[cubic-bezier(0.77,0,0.175,1)] [clip-path:inset(0px_100%_0px_0px_round_999px)] motion-reduce:transition-none"
        />
      </span>
      {PLACE_FILTERS.map((id) => {
        const active = id === value;
        return (
          <FilterLink
            key={id}
            href={localizedHrefWithSeason(locale, pathname, season, id)}
            aria-label={t(id)}
            aria-current={active ? "page" : undefined}
            data-pressed={active ? "" : undefined}
            className={cn(
              seasonPickerItem,
              "hover:text-ink",
              active && "text-ink",
            )}
          >
            {t(id)}
          </FilterLink>
        );
      })}
    </nav>
  );
}
