import { getLocale } from "next-intl/server";
import { PlacePicker } from "@/components/season/PlacePicker";
import { SeasonFilterControl } from "@/components/season/SeasonFilterControl";
import type { PlaceFilter, SeasonPickerPath } from "@/lib/season/url";
import { projectAtlasCatalog } from "@/lib/atlas/catalog";
import type { AtlasListSource } from "@/lib/atlas/select";
import type { SeasonFilter } from "@/lib/season/types";
import { loadMessages } from "@/i18n/load-messages";
import type { AppLocale } from "@/i18n/routing";
import { AtlasCatalog } from "./AtlasCatalog";

/**
 * Server-fetched Atlas catalog: projects Listed species to the active Locale on
 * the server and hands a compact array to `AtlasCatalog` for instant client-side
 * Place/Season filtering and sorting (while still SSR-rendering the initial URL).
 */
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
  const catalog = projectAtlasCatalog(species, locale);

  const gridContent = (
    <AtlasCatalog
      catalog={catalog}
      initialSeason={season}
      initialPlace={place}
    />
  );

  if (!showControls) {
    return gridContent;
  }

  const messages = await loadMessages(locale);
  const atlasCopy = messages.Atlas;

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
