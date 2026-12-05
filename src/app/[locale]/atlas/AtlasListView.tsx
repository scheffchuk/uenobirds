import { getLocale } from "next-intl/server";
import { PlacePicker } from "@/components/season/PlacePicker";
import { SeasonFilterControl } from "@/components/season/SeasonFilterControl";
import type { PlaceFilter, SeasonPickerPath } from "@/lib/season/url";
import { AtlasSpeciesCard } from "./AtlasSpeciesCard";
import { AtlasPlaybackProvider } from "@/components/atlas/AtlasPlaybackProvider";
import { AtlasGrid } from "./AtlasGrid";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import { selectForAtlas, type AtlasListSource } from "@/lib/atlas/select";
import { sortAtlasItems } from "@/lib/atlas/sort";
import { prevalenceForFilter } from "@/lib/guide/prevalence";
import { commonNameForLocale, zooAreaForLocale } from "@/lib/locale/species";
import type { SeasonFilter } from "@/lib/season/types";
import { loadMessages } from "@/i18n/load-messages";
import type { AppLocale } from "@/i18n/routing";

/** Place + Season filtering and cards render on the server; sort and audio are client islands. */
export async function AtlasListView({
  species,
  season,
  place = "all",
  pickerPath = "/",
  locale: localeProp,
  showControls = true,
}: {
  species: AtlasListSource[];
  season: SeasonFilter;
  place?: PlaceFilter;
  pickerPath?: SeasonPickerPath;
  locale?: AppLocale;
  showControls?: boolean;
}) {
  const locale = localeProp ?? ((await getLocale()) as AppLocale);
  const messages = await loadMessages(locale);
  const atlasCopy = messages.Atlas;
  const rows = selectForAtlas(species, season, place);
  const peakBySlug = new Map(
    species.map((sp) => [sp.slug, prevalenceForFilter(sp, "all")]),
  );
  const cardLabels = {
    play: atlasCopy.playAudio,
    pause: atlasCopy.pauseAudio,
    loading: atlasCopy.loadingAudio,
    retry: atlasCopy.retryAudio,
    unavailable: atlasCopy.audioUnavailable,
  };
  const zooBadge = atlasCopy.uenoZoo;
  const defaultSort = place === "zoo" ? "alpha" : "prevalence";

  const sortedRows = sortAtlasItems(
    rows.map((row) => ({
      row,
      slug: row.slug,
      displayName: commonNameForLocale(row, locale),
      habitat: row.habitat,
      zooGarden: row.zooGarden,
      zooAreaLabel: zooAreaForLocale(row, locale),
      prevalence: row.prevalence,
      peakPrevalence: peakBySlug.get(row.slug) ?? row.prevalence,
    })),
    defaultSort,
    locale,
  );

  const gridContent =
    sortedRows.length === 0 ? (
      <Empty className="border-0 py-16">
        <EmptyHeader>
          <EmptyTitle className="font-heading text-xl">
            {place === "zoo" ? atlasCopy.emptyZooTitle : atlasCopy.emptyTitle}
          </EmptyTitle>
          <EmptyDescription>
            {place === "zoo"
              ? atlasCopy.emptyZooDescription
              : atlasCopy.emptyDescription}
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    ) : (
      <AtlasPlaybackProvider>
        <AtlasGrid
          key={place}
          place={place}
          items={sortedRows.map((entry, index) => ({
            slug: entry.slug,
            displayName: entry.displayName,
            habitat: entry.habitat,
            zooGarden: entry.zooGarden,
            zooAreaLabel: entry.zooAreaLabel,
            prevalence: entry.prevalence,
            peakPrevalence: entry.peakPrevalence,
            content: (
              <AtlasSpeciesCard
                slug={entry.row.slug}
                comName={entry.displayName}
                sciName={entry.row.sciName}
                imageUrl={entry.row.imageUrl}
                index={index}
                season={season}
                place={place}
                zooBadge={entry.row.habitat === "zoo" ? zooBadge : undefined}
                audio={entry.row.audio}
                labels={cardLabels}
              />
            ),
          }))}
        />
      </AtlasPlaybackProvider>
    );

  if (!showControls) {
    return gridContent;
  }

  return (
    <div className="group flex flex-col gap-4">
      <p className="text-center text-sm text-ink-soft">
        {place === "zoo" ? atlasCopy.subtitleZoo : atlasCopy.subtitle[season]}
      </p>

      <div className="flex flex-wrap items-center justify-center gap-2.5">
        <PlacePicker value={place} season={season} pathname={pickerPath} />
        {place !== "zoo" ? (
          <SeasonFilterControl
            season={season}
            place={place}
            pathname={pickerPath}
          />
        ) : null}
      </div>

      {gridContent}
    </div>
  );
}
