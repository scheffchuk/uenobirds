import type { AppLocale } from "@/i18n/routing";
import type { PublicAudio } from "@/lib/audio/types";
import { prevalenceForFilter } from "@/lib/guide/prevalence";
import type {
  SeasonalPrevalence,
  SpeciesHabitat,
  ZooGarden,
} from "@/lib/guide/types";
import { commonNameForLocale, zooAreaForLocale } from "@/lib/locale/species";
import type { SeasonFilter } from "@/lib/season/types";
import type { PlaceFilter } from "@/lib/season/url";
import { resolveHabitat } from "../../../convex/lib/habitat";
import type { AtlasListSource } from "./select";
import type { SortableAtlasItem } from "./sort";

/**
 * Compact, single-locale Listed species payload serialized from the server to
 * the client Atlas catalog for instant in-memory Place and Season filtering.
 */
export type AtlasCatalogSpecies = {
  slug: string;
  sciName: string;
  displayName: string;
  habitat: SpeciesHabitat;
  zooGarden?: ZooGarden;
  zooAreaLabel?: string;
  prevalence: SeasonalPrevalence;
  peakPrevalence: number;
  imageUrl?: string;
  audio?: PublicAudio;
};

/** A catalog entry resolved for a specific Season filter, ready for sorting/rendering. */
export type SelectedCatalogSpecies = SortableAtlasItem & {
  sciName: string;
  habitat: SpeciesHabitat;
  imageUrl?: string;
  audio?: PublicAudio;
};

/**
 * Projects Listed species to the active Locale on the server so the client
 * receives one compact array instead of per-filter serialized card trees.
 */
export function projectAtlasCatalog(
  species: readonly AtlasListSource[],
  locale: AppLocale,
): AtlasCatalogSpecies[] {
  const result: AtlasCatalogSpecies[] = [];
  for (const record of species) {
    if (!record.listed) continue;
    const habitat = resolveHabitat(record.habitat);
    const zooAreaLabel =
      habitat === "zoo" ? zooAreaForLocale(record, locale) : undefined;
    const peakPrevalence =
      habitat === "wild" ? prevalenceForFilter(record, "all") : 0;

    result.push({
      slug: record.slug,
      sciName: record.sciName,
      displayName: commonNameForLocale(record, locale),
      habitat,
      ...(habitat === "zoo" && record.zooGarden
        ? { zooGarden: record.zooGarden }
        : {}),
      ...(zooAreaLabel ? { zooAreaLabel } : {}),
      prevalence: record.prevalence,
      peakPrevalence,
      ...(record.imageUrl ? { imageUrl: record.imageUrl } : {}),
      ...(record.audio ? { audio: record.audio } : {}),
    });
  }
  return result;
}

/**
 * In-memory equivalent of `selectForAtlas` operating on the locale-projected
 * catalog. Wild species require Season Prevalence > 0; Ueno Zoo species are
 * year-round (`prevalence: 0`).
 */
export function selectCatalogSpecies(
  catalog: readonly AtlasCatalogSpecies[],
  season: SeasonFilter,
  place: PlaceFilter = "all",
): SelectedCatalogSpecies[] {
  const result: SelectedCatalogSpecies[] = [];
  for (const entry of catalog) {
    if (place === "wild" && entry.habitat !== "wild") continue;
    if (place === "zoo" && entry.habitat !== "zoo") continue;

    const prevalence =
      entry.habitat === "wild" ? prevalenceForFilter(entry, season) : 0;
    if (entry.habitat === "wild" && prevalence <= 0) continue;

    result.push({
      slug: entry.slug,
      sciName: entry.sciName,
      displayName: entry.displayName,
      habitat: entry.habitat,
      ...(entry.zooGarden ? { zooGarden: entry.zooGarden } : {}),
      ...(entry.zooAreaLabel ? { zooAreaLabel: entry.zooAreaLabel } : {}),
      prevalence,
      peakPrevalence: entry.peakPrevalence,
      ...(entry.imageUrl ? { imageUrl: entry.imageUrl } : {}),
      ...(entry.audio ? { audio: entry.audio } : {}),
    });
  }
  return result;
}
