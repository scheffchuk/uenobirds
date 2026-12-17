import { v } from "convex/values";
import { query } from "./_generated/server";
import { internalMutation } from "./functions";
import type { MutationCtx } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import {
  planSpeciesUpsert,
  SEASONS,
  type ExistingPrevalence,
  type Season,
} from "./lib/seedPlan";
import { planZooSpeciesUpsert } from "./lib/zooSeedPlan";
import { planCopyUpsert } from "./lib/copyPlan";
import {
  loadAtlasListSpecies,
  loadPrevalenceForSpecies,
  resolveAudio,
} from "./lib/loadSpecies";
import {
  publicAudioValidator,
  speciesEbirdValidator,
  speciesWikipediaValidator,
} from "./lib/audio";
import {
  isFlightlessSpecies,
  projectPublicHabitatFields,
  publicHabitatFieldsValidator,
  zooExhibitMetadataValidator,
} from "./lib/habitat";

const prevalenceValidator = v.object({
  winter: v.number(),
  spring: v.number(),
  summer: v.number(),
  autumn: v.number(),
});

const guideSpeciesValidator = v.object({
  sciName: v.string(),
  comNameEn: v.string(),
  comNameJa: v.string(),
  comNameZhTw: v.string(),
  slug: v.string(),
  prevalence: prevalenceValidator,
});

const zooSpeciesSeedValidator = zooExhibitMetadataValidator.extend({
  sciName: v.string(),
  comNameEn: v.string(),
  comNameJa: v.string(),
  comNameZhTw: v.string(),
  slug: v.string(),
  flightless: v.boolean(),
});

const speciesRecordValidator = publicHabitatFieldsValidator.extend({
  slug: v.string(),
  sciName: v.string(),
  comNameEn: v.string(),
  comNameJa: v.string(),
  comNameZhTw: v.string(),
  listed: v.boolean(),
  illustrationStatus: v.union(
    v.literal("queued"),
    v.literal("generating"),
    v.literal("pendingReview"),
    v.literal("approved"),
    v.literal("failed"),
  ),
  prevalence: prevalenceValidator,
  descriptionEn: v.optional(v.string()),
  descriptionJa: v.optional(v.string()),
  descriptionZhTw: v.optional(v.string()),
  spottingTipsEn: v.optional(v.string()),
  spottingTipsJa: v.optional(v.string()),
  spottingTipsZhTw: v.optional(v.string()),
  perchUrl: v.optional(v.string()),
  flightUrl: v.optional(v.string()),
  audio: v.optional(publicAudioValidator),
  ebird: v.optional(speciesEbirdValidator),
  wikipedia: v.optional(speciesWikipediaValidator),
});

const atlasListRecordValidator = publicHabitatFieldsValidator.extend({
  slug: v.string(),
  sciName: v.string(),
  comNameEn: v.string(),
  comNameJa: v.string(),
  comNameZhTw: v.string(),
  listed: v.boolean(),
  prevalence: prevalenceValidator,
  imageUrl: v.optional(v.string()),
  audio: v.optional(publicAudioValidator),
  ebird: v.optional(speciesEbirdValidator),
  wikipedia: v.optional(speciesWikipediaValidator),
});

const speciesCopyValidator = v.object({
  slug: v.string(),
  descriptionEn: v.string(),
  descriptionJa: v.string(),
  descriptionZhTw: v.string(),
  spottingTipsEn: v.string(),
  spottingTipsJa: v.string(),
  spottingTipsZhTw: v.string(),
});

/**
 * Listed Guide species for the Atlas list (includes species awaiting art).
 * One card URL (perch else flight); page filters/sorts by Season via selectForAtlas.
 */
export const listAtlas = query({
  args: {},
  returns: v.array(atlasListRecordValidator),
  handler: async (ctx) => {
    return await loadAtlasListSpecies(ctx);
  },
});

/** Atlas detail: Listed seeded species only; Unlisted / missing → null. */
export const getSpecies = query({
  args: { slug: v.string() },
  returns: v.union(speciesRecordValidator, v.null()),
  handler: async (ctx, args) => {
    const sp = await ctx.db
      .query("species")
      .withIndex("by_slug", (q) => q.eq("slug", args.slug))
      .unique();
    if (!sp || !sp.listed) return null;

    const prevalence = await loadPrevalenceForSpecies(ctx, sp._id);
    const perchUrl = sp.illustrationPerch
      ? ((await ctx.storage.getUrl(sp.illustrationPerch)) ?? undefined)
      : undefined;
    const flightUrl =
      !isFlightlessSpecies(sp) && sp.illustrationFlight
        ? ((await ctx.storage.getUrl(sp.illustrationFlight)) ?? undefined)
        : undefined;
    const audio = await resolveAudio(ctx, sp);

    return {
      slug: sp.slug,
      sciName: sp.sciName,
      comNameEn: sp.comNameEn,
      comNameJa: sp.comNameJa,
      comNameZhTw: sp.comNameZhTw,
      ...projectPublicHabitatFields(sp),
      listed: sp.listed,
      illustrationStatus: sp.illustrationStatus,
      prevalence,
      descriptionEn: sp.descriptionEn,
      descriptionJa: sp.descriptionJa,
      descriptionZhTw: sp.descriptionZhTw,
      spottingTipsEn: sp.spottingTipsEn,
      spottingTipsJa: sp.spottingTipsJa,
      spottingTipsZhTw: sp.spottingTipsZhTw,
      perchUrl,
      flightUrl,
      ...(audio ? { audio } : {}),
      ...(sp.ebird ? { ebird: sp.ebird } : {}),
      ...(sp.wikipedia ? { wikipedia: sp.wikipedia } : {}),
    };
  },
});

/**
 * Upsert AI-generated copy for Guide species.
 * Skips fields listed in curatedFields; never flips Listed.
 */
export const seedSpeciesCopy = internalMutation({
  args: {
    copies: v.array(speciesCopyValidator),
  },
  returns: v.object({
    patched: v.number(),
    skipped: v.number(),
    missing: v.number(),
  }),
  handler: async (ctx, args) => {
    const existingList = await Promise.all(
      args.copies.map((incoming) =>
        ctx.db
          .query("species")
          .withIndex("by_slug", (q) => q.eq("slug", incoming.slug))
          .unique(),
      ),
    );

    let skipped = 0;
    let missing = 0;
    const patches: Array<{
      id: Id<"species">;
      patch: ReturnType<typeof planCopyUpsert>["speciesPatch"];
    }> = [];

    args.copies.forEach((incoming, index) => {
      const existing = existingList[index];
      if (!existing) {
        missing += 1;
        return;
      }

      const plan = planCopyUpsert({
        incoming: {
          descriptionEn: incoming.descriptionEn,
          descriptionJa: incoming.descriptionJa,
          descriptionZhTw: incoming.descriptionZhTw,
          spottingTipsEn: incoming.spottingTipsEn,
          spottingTipsJa: incoming.spottingTipsJa,
          spottingTipsZhTw: incoming.spottingTipsZhTw,
        },
        existing: {
          curatedFields: existing.curatedFields,
          descriptionEn: existing.descriptionEn,
          descriptionJa: existing.descriptionJa,
          descriptionZhTw: existing.descriptionZhTw,
          spottingTipsEn: existing.spottingTipsEn,
          spottingTipsJa: existing.spottingTipsJa,
          spottingTipsZhTw: existing.spottingTipsZhTw,
        },
      });

      if (Object.keys(plan.speciesPatch).length === 0) {
        skipped += 1;
        return;
      }

      patches.push({ id: existing._id, patch: plan.speciesPatch });
    });

    await Promise.all(
      patches.map(({ id, patch }) => ctx.db.patch(id, patch)),
    );

    return { patched: patches.length, skipped, missing };
  },
});

/**
 * Upsert Guide species + Prevalence from histogram seed.
 * Skips curatedFields / curated prevalence rows; never flips Listed.
 */
export const seedGuideSpecies = internalMutation({
  args: {
    species: v.array(guideSpeciesValidator),
  },
  returns: v.object({
    inserted: v.number(),
    patched: v.number(),
    prevalenceWritten: v.number(),
  }),
  handler: async (ctx, args) => {
    const results = await Promise.all(
      args.species.map(async (incoming) => {
        const existing = await ctx.db
          .query("species")
          .withIndex("by_slug", (q) => q.eq("slug", incoming.slug))
          .unique();

        const existingPrevalence: ExistingPrevalence = {};
        if (existing) {
          const rows = await Promise.all(
            SEASONS.map((season) =>
              ctx.db
                .query("prevalence")
                .withIndex("by_species_and_season", (q) =>
                  q.eq("speciesId", existing._id).eq("season", season),
                )
                .unique(),
            ),
          );
          SEASONS.forEach((season, index) => {
            const row = rows[index];
            if (row) {
              existingPrevalence[season] = {
                value: row.value,
                curated: row.curated,
              };
            }
          });
        }

        const plan = planSpeciesUpsert({
          incoming,
          existing: existing
            ? {
                slug: existing.slug,
                listed: existing.listed,
                curatedFields: existing.curatedFields,
                sciName: existing.sciName,
                comNameEn: existing.comNameEn,
                comNameJa: existing.comNameJa,
                comNameZhTw: existing.comNameZhTw,
              }
            : null,
          existingPrevalence,
        });

        let speciesId: Id<"species">;
        let inserted = 0;
        let patched = 0;

        if (plan.insert) {
          speciesId = await ctx.db.insert("species", {
            sciName: plan.insert.sciName,
            comNameEn: plan.insert.comNameEn,
            comNameJa: plan.insert.comNameJa,
            comNameZhTw: plan.insert.comNameZhTw,
            slug: plan.insert.slug,
            listed: plan.insert.listed,
            curatedFields: [...plan.insert.curatedFields],
            illustrationStatus: plan.insert.illustrationStatus,
          });
          inserted = 1;
        } else if (existing) {
          speciesId = existing._id;
          if (Object.keys(plan.speciesPatch).length > 0) {
            await ctx.db.patch(speciesId, plan.speciesPatch);
            patched = 1;
          }
        } else {
          throw new Error(`Seed plan missing insert for ${incoming.slug}`);
        }

        await Promise.all(
          plan.prevalenceUpserts.map(({ season, value }) =>
            writePrevalence(ctx, speciesId, season, value),
          ),
        );

        return {
          inserted,
          patched,
          prevalenceWritten: plan.prevalenceUpserts.length,
        };
      }),
    );

    return results.reduce(
      (acc, r) => ({
        inserted: acc.inserted + r.inserted,
        patched: acc.patched + r.patched,
        prevalenceWritten: acc.prevalenceWritten + r.prevalenceWritten,
      }),
      { inserted: 0, patched: 0, prevalenceWritten: 0 },
    );
  },
});

/**
 * Upsert Ueno Zoo Guide species from `data/zoo-species.json`.
 * Inserts new species as `habitat: "zoo"`, `listed: false`.
 * Skips existing `wild` species (Wild takes precedence), respects `curatedFields`,
 * and never flips `listed`.
 */
export const seedZooSpecies = internalMutation({
  args: {
    species: v.array(zooSpeciesSeedValidator),
  },
  returns: v.object({
    inserted: v.number(),
    patched: v.number(),
    skippedWild: v.number(),
    unchanged: v.number(),
  }),
  handler: async (ctx, args) => {
    const outcomes = await Promise.all(
      args.species.map(async (incoming) => {
        const existing = await ctx.db
          .query("species")
          .withIndex("by_slug", (q) => q.eq("slug", incoming.slug))
          .unique();

        const plan = planZooSpeciesUpsert({
          incoming,
          existing: existing
            ? {
                slug: existing.slug,
                habitat: existing.habitat,
                listed: existing.listed,
                curatedFields: existing.curatedFields,
                sciName: existing.sciName,
                comNameEn: existing.comNameEn,
                comNameJa: existing.comNameJa,
                comNameZhTw: existing.comNameZhTw,
                zooGarden: existing.zooGarden,
                zooAreaEn: existing.zooAreaEn,
                zooAreaJa: existing.zooAreaJa,
                zooAreaZhTw: existing.zooAreaZhTw,
                zooUrl: existing.zooUrl,
                flightless: existing.flightless,
              }
            : null,
        });

        if (plan.skipReason === "wild-precedence") {
          return "skippedWild" as const;
        }

        if (plan.insert) {
          await ctx.db.insert("species", {
            sciName: plan.insert.sciName,
            comNameEn: plan.insert.comNameEn,
            comNameJa: plan.insert.comNameJa,
            comNameZhTw: plan.insert.comNameZhTw,
            habitat: plan.insert.habitat,
            ...(plan.insert.zooGarden
              ? { zooGarden: plan.insert.zooGarden }
              : {}),
            ...(plan.insert.zooAreaEn
              ? { zooAreaEn: plan.insert.zooAreaEn }
              : {}),
            ...(plan.insert.zooAreaJa
              ? { zooAreaJa: plan.insert.zooAreaJa }
              : {}),
            ...(plan.insert.zooAreaZhTw
              ? { zooAreaZhTw: plan.insert.zooAreaZhTw }
              : {}),
            ...(plan.insert.zooUrl ? { zooUrl: plan.insert.zooUrl } : {}),
            flightless: plan.insert.flightless,
            slug: plan.insert.slug,
            listed: plan.insert.listed,
            curatedFields: [...plan.insert.curatedFields],
            illustrationStatus: plan.insert.illustrationStatus,
          });
          return "inserted" as const;
        }

        if (existing && Object.keys(plan.speciesPatch).length > 0) {
          await ctx.db.patch("species", existing._id, plan.speciesPatch);
          return "patched" as const;
        }

        return "unchanged" as const;
      }),
    );

    let inserted = 0;
    let patched = 0;
    let skippedWild = 0;
    let unchanged = 0;
    for (const outcome of outcomes) {
      if (outcome === "inserted") inserted += 1;
      else if (outcome === "patched") patched += 1;
      else if (outcome === "skippedWild") skippedWild += 1;
      else unchanged += 1;
    }

    return { inserted, patched, skippedWild, unchanged };
  },
});

async function writePrevalence(
  ctx: MutationCtx,
  speciesId: Id<"species">,
  season: Season,
  value: number,
): Promise<void> {
  const prev = await ctx.db
    .query("prevalence")
    .withIndex("by_species_and_season", (q) =>
      q.eq("speciesId", speciesId).eq("season", season),
    )
    .unique();
  if (prev) {
    await ctx.db.patch(prev._id, { value });
  } else {
    await ctx.db.insert("prevalence", {
      speciesId,
      season,
      value,
      curated: false,
    });
  }
}
