"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { FastLink } from "@/components/ui/fast-link";
import type { SeasonFilter } from "@/lib/season/types";
import {
  hrefWithSeason,
  SEASON_FILTERS,
  type PlaceFilter,
  type SeasonPickerPath,
} from "@/lib/season/url";
import { useSlidingPill } from "@/lib/ui/use-sliding-pill";
import { cn } from "@/lib/utils";
import {
  SeasonPickerLabel,
  seasonPickerItem,
  seasonPickerTrack,
} from "./season-picker-layout";

/** Season pills as FastLink navigations — prefetch all five. */
export function SeasonPicker({
  value,
  place,
  pathname,
  className,
}: {
  value: SeasonFilter;
  place?: PlaceFilter;
  pathname: SeasonPickerPath;
  className?: string;
}) {
  const t = useTranslations("Season");
  const trackRef = useRef<HTMLDivElement>(null);
  const pillRef = useRef<HTMLSpanElement>(null);
  const [pendingFor, setPendingFor] = useState<SeasonFilter | null>(null);
  if (pendingFor === value) {
    setPendingFor(null);
  }
  const pending = pendingFor !== null && pendingFor !== value;

  useSlidingPill(trackRef, pillRef, "[data-pressed]", value, "a");

  return (
    <nav
      ref={trackRef}
      aria-label={t("ariaLabel")}
      data-filtering={pending || undefined}
      className={cn(
        seasonPickerTrack,
        className,
      )}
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
      {SEASON_FILTERS.map((id) => {
        const active = id === value;
        return (
          <FastLink
            key={id}
            href={hrefWithSeason(pathname, id, place)}
            replace
            prefetch={true}
            aria-label={t(id)}
            aria-current={active ? "page" : undefined}
            data-pressed={active ? "" : undefined}
            onPressNavigate={() => setPendingFor(id)}
            className={cn(
              seasonPickerItem,
              "hover:text-ink",
              active && "text-ink",
            )}
          >
            <SeasonPickerLabel full={t(id)} short={t(`short.${id}`)} />
          </FastLink>
        );
      })}
    </nav>
  );
}
