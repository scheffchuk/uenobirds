"use client";

import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { AtlasPlaybackProvider } from "@/components/atlas/AtlasPlaybackProvider";
import type { AtlasAudioLabels } from "@/components/atlas/AtlasAudioControl";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  selectCatalogSpecies,
  type AtlasCatalogSpecies,
  type SelectedCatalogSpecies,
} from "@/lib/atlas/catalog";
import type { SeasonFilter } from "@/lib/season/types";
import type { PlaceFilter } from "@/lib/season/url";
import {
  usePlaceQuery,
  useSeasonQuery,
} from "@/lib/season/use-season-filter";
import { AtlasGrid } from "./AtlasGrid";
import { AtlasSpeciesCard } from "./AtlasSpeciesCard";

/**
 * Client-side Place & Season filter over server-fetched, locale-projected species.
 * Initial render SSRs the URL's `initialSeason`/`initialPlace`; subsequent pill
 * clicks update `useSearchParams()` in-place via `history.replaceState` with zero
 * server round-trips.
 */
export function AtlasCatalog({
  catalog,
  initialSeason,
  initialPlace = "all",
}: {
  catalog: AtlasCatalogSpecies[];
  initialSeason: SeasonFilter;
  initialPlace?: PlaceFilter;
}) {
  const t = useTranslations("Atlas");
  const querySeason = useSeasonQuery();
  const queryPlace = usePlaceQuery();
  const season = querySeason ?? initialSeason;
  const place = querySeason ? queryPlace : initialPlace;

  const selected = useMemo(
    () => selectCatalogSpecies(catalog, season, place),
    [catalog, season, place],
  );

  const cardLabels: AtlasAudioLabels = useMemo(
    () => ({
      play: t("playAudio"),
      pause: t("pauseAudio"),
      loading: t("loadingAudio"),
      retry: t("retryAudio"),
      unavailable: t("audioUnavailable"),
    }),
    [t],
  );
  const zooBadge = t("uenoZoo");

  const renderCard = (entry: SelectedCatalogSpecies, index: number) => (
    <AtlasSpeciesCard
      slug={entry.slug}
      comName={entry.displayName}
      sciName={entry.sciName}
      imageUrl={entry.imageUrl}
      index={index}
      season={season}
      place={place}
      zooBadge={entry.habitat === "zoo" ? zooBadge : undefined}
      audio={entry.audio}
      labels={cardLabels}
    />
  );

  return (
    <AtlasPlaybackProvider>
      {selected.length === 0 ? (
        <Empty className="border-0 py-16">
          <EmptyHeader>
            <EmptyTitle className="font-heading text-xl">
              {place === "zoo" ? t("emptyZooTitle") : t("emptyTitle")}
            </EmptyTitle>
            <EmptyDescription>
              {place === "zoo"
                ? t("emptyZooDescription")
                : t("emptyDescription")}
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <AtlasGrid items={selected} place={place} renderItem={renderCard} />
      )}
    </AtlasPlaybackProvider>
  );
}
