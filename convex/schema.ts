import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import {
  speciesAudioValidator,
  speciesEbirdValidator,
  speciesWikipediaValidator,
} from "./lib/audio";
import { storedHabitatFieldsValidator } from "./lib/habitat";
import { maskValidator } from "./lib/maskValidator";

export default defineSchema({
  users: defineTable({
    githubId: v.optional(v.string()),
    login: v.optional(v.string()),
    name: v.optional(v.string()),
    email: v.optional(v.string()),
    avatarUrl: v.optional(v.string()),
    // Legacy Convex Auth v1 fields retained as optional for existing rows.
    image: v.optional(v.string()),
    emailVerificationTime: v.optional(v.number()),
    phone: v.optional(v.string()),
    phoneVerificationTime: v.optional(v.number()),
    isAnonymous: v.optional(v.boolean()),
  }).index("by_githubId", ["githubId"]),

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
    /** Wild vs. Ueno Zoo habitat, optional exhibit metadata, and flightless flag. */
    ...storedHabitatFieldsValidator.fields,
    slug: v.string(),
    listed: v.boolean(),
    curatedFields: v.array(v.string()),
  })
    .index("by_slug", ["slug"])
    .index("by_listed", ["listed"])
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
