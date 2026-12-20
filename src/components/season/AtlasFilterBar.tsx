"use client";

import { useTranslations } from "next-intl";
import { PlacePicker } from "@/components/season/PlacePicker";
import { SeasonFilterControl } from "@/components/season/SeasonFilterControl";
import type { SeasonPickerPath } from "@/lib/season/url";
import {
  usePlaceQuery,
  useSeasonQuery,
} from "@/lib/season/use-season-filter";

/**
 * URL-driven Atlas subtitle + Place/Season filter controls.
 * Reads `useSearchParams()` directly so the controls commit immediately
 * on client navigation and hydration without waiting for species data.
 */
export function AtlasFilterBar({ pathname }: { pathname: SeasonPickerPath }) {
  const t = useTranslations("Atlas");
  const season = useSeasonQuery();
  const place = usePlaceQuery();

  if (!season) {
    return (
      <div className="flex flex-col gap-4" aria-hidden>
        <div className="mx-auto h-5 w-48" />
        <div className="h-[74px] sm:h-8" />
      </div>
    );
  }

  return (
    <>
      <p className="text-center text-sm text-ink-soft">
        {place === "zoo" ? t("subtitleZoo") : t(`subtitle.${season}`)}
      </p>

      <div className="flex flex-wrap items-center justify-center gap-2.5">
        <PlacePicker value={place} season={season} pathname={pathname} />
        {place !== "zoo" ? (
          <SeasonFilterControl
            season={season}
            place={place}
            pathname={pathname}
          />
        ) : null}
      </div>
    </>
  );
}
