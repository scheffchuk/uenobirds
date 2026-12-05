"use client";

import { useTranslations } from "next-intl";
import type { AppLocale } from "@/i18n/routing";
import type { ZooGarden } from "@/lib/guide/types";
import { zooAreaForLocale } from "@/lib/locale/species";

/** Compact inline hairline residency strip for Ueno Zoo species (replaces seasonal Prevalence bars). */
export function ZooResidencyStrip({
  locale,
  zooGarden,
  zooAreaEn,
  zooAreaJa,
  zooAreaZhTw,
}: {
  locale: AppLocale;
  zooGarden?: ZooGarden;
  zooAreaEn?: string;
  zooAreaJa?: string;
  zooAreaZhTw?: string;
}) {
  const tAtlas = useTranslations("Atlas");
  const tDetail = useTranslations("AtlasDetail");

  const gardenLabel =
    zooGarden === "east"
      ? tDetail("zooGardenEast")
      : zooGarden === "west"
        ? tDetail("zooGardenWest")
        : undefined;
  const areaLabel = zooAreaForLocale(
    { zooAreaEn, zooAreaJa, zooAreaZhTw },
    locale,
  );
  const locationParts = [gardenLabel, areaLabel].filter(Boolean);

  return (
    <div
      className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-t border-hairline/70 pt-3 font-mono text-[11px] leading-[1.45]"
      aria-label={tDetail("zooResidency")}
    >
      <span className="font-medium text-ink">
        {tAtlas("uenoZoo")}
        <span className="mx-1.5 text-ink-soft/70" aria-hidden>
          ·
        </span>
        <span className="font-normal text-ink-2">
          {tDetail("zooYearRound")}
        </span>
      </span>
      {locationParts.length > 0 ? (
        <span className="text-ink-soft">{locationParts.join(" · ")}</span>
      ) : null}
    </div>
  );
}
