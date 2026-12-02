import { prevalenceForFilter } from "@/lib/guide/prevalence";
import type {
  SeasonalPrevalence,
  SpeciesHabitat,
  ZooGarden,
} from "@/lib/guide/types";
import type { SeasonFilter } from "@/lib/season/types";
import type { PlaceFilter } from "@/lib/season/url";
import type {
  PublicAudio,
  PublicEbirdLink,
  PublicWikipediaLinks,
} from "@/lib/audio/types";
import { resolveHabitat } from "../../../convex/lib/habitat";

/** Lean Listed species row from `listAtlas` (card URL already preferred). */
export type AtlasListSource = {
  slug: string;
  sciName: string;
  comNameEn: string;
  comNameJa: string;
  comNameZhTw: string;
  habitat?: SpeciesHabitat;
  zooGarden?: ZooGarden;
  zooAreaEn?: string;
  zooAreaJa?: string;
  zooAreaZhTw?: string;
  zooUrl?: string;
  flightless?: boolean;
  listed: boolean;
  prevalence: SeasonalPrevalence;
  /** Perch art, else flight; omitted when neither exists. */
  imageUrl?: string;
  audio?: PublicAudio;
  ebird?: PublicEbirdLink;
  wikipedia?: PublicWikipediaLinks;
};

/**
 * Listed Guide species for the Atlas list — no art gate.
 * Wild species are filtered by Season Prevalence > 0; Ueno Zoo species are year-round.
 * Default order places wild birds (by Prevalence desc) before zoo birds.
 */
export function selectForAtlas(
  species: AtlasListSource[],
  filter: SeasonFilter,
  place: PlaceFilter = "all",
) {
  return species
    .flatMap((record) => {
      if (!record.listed) return [];
      const habitat = resolveHabitat(record.habitat);
      if (place === "wild" && habitat !== "wild") return [];
      if (place === "zoo" && habitat !== "zoo") return [];

      const prevalence =
        habitat === "wild" ? prevalenceForFilter(record, filter) : 0;
      if (habitat === "wild" && prevalence <= 0) return [];

      return [
        {
          slug: record.slug,
          sciName: record.sciName,
          comNameEn: record.comNameEn,
          comNameJa: record.comNameJa,
          comNameZhTw: record.comNameZhTw,
          habitat,
          ...(record.zooGarden ? { zooGarden: record.zooGarden } : {}),
          ...(record.zooAreaEn ? { zooAreaEn: record.zooAreaEn } : {}),
          ...(record.zooAreaJa ? { zooAreaJa: record.zooAreaJa } : {}),
          ...(record.zooAreaZhTw ? { zooAreaZhTw: record.zooAreaZhTw } : {}),
          ...(record.zooUrl ? { zooUrl: record.zooUrl } : {}),
          ...(record.flightless ? { flightless: true } : {}),
          prevalence,
          ...(record.imageUrl ? { imageUrl: record.imageUrl } : {}),
          ...(record.audio ? { audio: record.audio } : {}),
          ...(record.ebird ? { ebird: record.ebird } : {}),
          ...(record.wikipedia ? { wikipedia: record.wikipedia } : {}),
        },
      ];
    })
    .sort((a, b) => {
      if (a.habitat !== b.habitat) {
        return a.habitat === "wild" ? -1 : 1;
      }
      if (a.habitat === "wild") {
        return b.prevalence - a.prevalence;
      }
      return a.comNameEn.localeCompare(b.comNameEn) || a.slug.localeCompare(b.slug);
    });
}
