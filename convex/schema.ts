import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import { authTables } from "@convex-dev/auth/server";
import {
  speciesAudioValidator,
  speciesEbirdValidator,
  speciesWikipediaValidator,
} from "./lib/audio";
import { habitatValidator, zooGardenValidator } from "./lib/habitat";
import { maskValidator } from "./lib/maskValidator";

export default defineSchema({
  ...authTables,

  /** Public media still referenced by cached guide pages. */
  retiredStorage: defineTable({
    storageId: v.id("_storage"),
    retiredAt: v.number(),
  }).index("by_storageId", ["storageId"]),

  species: defineTable({
    sciName: v.string(),
    comNameEn: v.string(),
    comNameJa: v.string(),
    comNameZhTw: v.string(),
    descriptionEn: v.optional(v.string()),
    descriptionJa: v.optional(v.string()),
    descriptionZhTw: v.optional(v.string()),
    spottingTipsEn: v.optional(v.string()),
    spottingTipsJa: v.optional(v.string()),
    spottingTipsZhTw: v.optional(v.string()),
    illustrationPerch: v.optional(v.id("_storage")),
    illustrationFlight: v.optional(v.id("_storage")),
    maskPerch: v.optional(maskValidator),
    maskFlight: v.optional(maskValidator),
    dimsPerch: v.optional(v.array(v.number())),
    dimsFlight: v.optional(v.array(v.number())),
    illustrationStatus: v.union(
      v.literal("queued"),
      v.literal("generating"),
      v.literal("pendingReview"),
      v.literal("approved"),
      v.literal("failed"),
    ),
    anatomyRef: v.optional(v.id("_storage")),
    /** Flight-pose anatomy photo (Commons); perch uses anatomyRef. */
    anatomyRefFlight: v.optional(v.id("_storage")),
    /** Generated xeno-canto provenance and the Convex Storage copy. */
    audio: v.optional(speciesAudioValidator),
    /** Generated direct eBird taxonomy link. */
    ebird: v.optional(speciesEbirdValidator),
    /** Generated EN / JA / ZH-TW Wikipedia destinations. */
    wikipedia: v.optional(speciesWikipediaValidator),
    /** Wild park bird vs. Ueno Zoo exhibit bird (legacy docs default to wild). */
    habitat: v.optional(habitatValidator),
    /** Ueno Zoo garden area (east = 東園, west = 西園) for zoo species. */
    zooGarden: v.optional(zooGardenValidator),
    zooAreaEn: v.optional(v.string()),
    zooAreaJa: v.optional(v.string()),
    zooAreaZhTw: v.optional(v.string()),
    /** Optional Tokyo Zoo Net species page URL. */
    zooUrl: v.optional(v.string()),
    /** True for flightless species (single perched/standing illustration pose). */
    flightless: v.optional(v.boolean()),
    slug: v.string(),
    listed: v.boolean(),
    curatedFields: v.array(v.string()),
  })
    .index("by_slug", ["slug"])
    .index("by_listed", ["listed"])
    .index("by_habitat", ["habitat"])
    .index("by_illustration_status", ["illustrationStatus"]),

  prevalence: defineTable({
    speciesId: v.id("species"),
    season: v.union(
      v.literal("winter"),
      v.literal("spring"),
      v.literal("summer"),
      v.literal("autumn"),
    ),
    value: v.number(),
    curated: v.boolean(),
  })
    .index("by_season", ["season"])
    .index("by_species_and_season", ["speciesId", "season"]),

  /** Style-print refs served at /refs/style/:key (public HTTPS for generate). */
  stylePrints: defineTable({
    key: v.string(),
    pose: v.union(v.literal("perch"), v.literal("flight")),
    storageId: v.id("_storage"),
  })
    .index("by_key", ["key"])
    .index("by_pose", ["pose"]),
});
