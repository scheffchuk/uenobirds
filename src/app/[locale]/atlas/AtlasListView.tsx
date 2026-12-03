import { getLocale, getTranslations } from "next-intl/server";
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
import { prevalenceForFilter } from "@/lib/guide/prevalence";
import { commonNameForLocale, zooAreaForLocale } from "@/lib/locale/species";
import type { SeasonFilter } from "@/lib/season/types";
import type { AppLocale } from "@/i18n/routing";

/** Place + Season filtering and cards render on the server; sort and audio are client islands. */
export async function AtlasListView({
  species,
  season,
  place = "all",
  pickerPath = "/",
}: {
  species: AtlasListSource[];
  season: SeasonFilter;
  place?: PlaceFilter;
  pickerPath?: SeasonPickerPath;
}) {
  const [t, localeRaw] = await Promise.all([
    getTranslations("Atlas"),
    getLocale(),
  ]);
  const locale = localeRaw as AppLocale;
  const rows = selectForAtlas(species, season, place);
  const peakBySlug = new Map(
    species.map((sp) => [sp.slug, prevalenceForFilter(sp, "all")]),
  );
  const cardLabels = {
    play: t("playAudio"),
    pause: t("pauseAudio"),
    loading: t("loadingAudio"),
    retry: t("retryAudio"),
    unavailable: t("audioUnavailable"),
  };
  const zooBadge = t("uenoZoo");

  return (
    <div className="group flex flex-col gap-4">
      <p className="text-center text-sm text-ink-soft">
        {place === "zoo" ? t("subtitleZoo") : t(`subtitle.${season}`)}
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

      {rows.length === 0 ? (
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
        <AtlasPlaybackProvider>
          <AtlasGrid
            key={place}
            place={place}
            items={rows.map((row, index) => {
              const displayName = commonNameForLocale(row, locale);
              const zooAreaLabel = zooAreaForLocale(row, locale);
              return {
                slug: row.slug,
                displayName,
                habitat: row.habitat,
                zooGarden: row.zooGarden,
                zooAreaLabel,
                prevalence: row.prevalence,
                peakPrevalence: peakBySlug.get(row.slug) ?? row.prevalence,
                content: (
                  <AtlasSpeciesCard
                    slug={row.slug}
                    comName={displayName}
                    sciName={row.sciName}
                    imageUrl={row.imageUrl}
                    index={index}
                    season={season}
                    place={place}
                    zooBadge={row.habitat === "zoo" ? zooBadge : undefined}
                    audio={row.audio}
                    labels={cardLabels}
                  />
                ),
              };
            })}
          />
        </AtlasPlaybackProvider>
      )}
    </div>
  );
}
