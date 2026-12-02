import type { Season } from "@/lib/season/types";
import type {
  SpeciesHabitat,
  ZooGarden,
} from "../../../convex/lib/habitat";
import type { IllustrationStatus } from "../../../convex/lib/selectForGeneration";
import type {
  PublicAudio,
  PublicEbirdLink,
  PublicWikipediaLinks,
} from "@/lib/audio/types";

export type { IllustrationStatus, SpeciesHabitat, ZooGarden };

export type SeasonalPrevalence = Record<Season, number>;

/** Full Guide species row as used by Atlas detail and fixtures. */
export type SpeciesRecord = {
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
  illustrationStatus: IllustrationStatus;
  prevalence: SeasonalPrevalence;
  descriptionEn?: string;
  descriptionJa?: string;
  descriptionZhTw?: string;
  spottingTipsEn?: string;
  spottingTipsJa?: string;
  spottingTipsZhTw?: string;
  perchUrl?: string;
  flightUrl?: string;
  audio?: PublicAudio;
  ebird?: PublicEbirdLink;
  wikipedia?: PublicWikipediaLinks;
};
