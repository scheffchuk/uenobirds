import { v, Infer } from "convex/values";
import { query } from "./_generated/server";
import { mutation, internalMutation } from "./functions";
import type { MutationCtx } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import { requireAdmin } from "./lib/auth";
import {
  planApproveIllustrations,
  planAttachIllustrations,
  planDeferIncompleteIllustrations,
  planRejectIllustrations,
  planStartIllustrationRegen,
} from "./lib/illustration";
import {
  planAdminCopyEdit,
  planAdminCreateSpecies,
  planAdminMetadataEdit,
  planAdminNameEdit,
  planAdminPrevalenceEdit,
  planAdminSetListed,
  type Season,
} from "./lib/curation";
import {
  habitatValidator,
  isFlightlessSpecies,
  resolveHabitat,
  storedHabitatFieldsValidator,
  zooExhibitMetadataValidator,
  zooGardenValidator,
} from "./lib/habitat";
import { SEASONS } from "./lib/seedPlan";

const prevalenceValidator = v.object({
  winter: v.number(),
  spring: v.number(),
  summer: v.number(),
  autumn: v.number(),
});

const prevalenceCuratedValidator = v.object({
  winter: v.boolean(),
  spring: v.boolean(),
  summer: v.boolean(),
  autumn: v.boolean(),
});

const adminSpeciesValidator = zooExhibitMetadataValidator.extend({
  _id: v.id("species"),
  slug: v.string(),
  sciName: v.string(),
  comNameEn: v.string(),
  comNameJa: v.string(),
  comNameZhTw: v.string(),
  habitat: habitatValidator,
  flightless: v.boolean(),
  listed: v.boolean(),
  curatedFields: v.array(v.string()),
  illustrationStatus: v.union(
    v.literal("queued"),
    v.literal("generating"),
    v.literal("pendingReview"),
    v.literal("approved"),
    v.literal("failed"),
  ),
  prevalence: prevalenceValidator,
  prevalenceCurated: prevalenceCuratedValidator,
  descriptionEn: v.optional(v.string()),
  descriptionJa: v.optional(v.string()),
  descriptionZhTw: v.optional(v.string()),
  spottingTipsEn: v.optional(v.string()),
  spottingTipsJa: v.optional(v.string()),
  spottingTipsZhTw: v.optional(v.string()),
  illustrationPerch: v.optional(v.id("_storage")),
  illustrationFlight: v.optional(v.id("_storage")),
  perchUrl: v.optional(v.string()),
  flightUrl: v.optional(v.string()),
  dimsPerch: v.optional(v.array(v.number())),
  dimsFlight: v.optional(v.array(v.number())),
  anatomyRef: v.optional(v.id("_storage")),
  anatomyRefFlight: v.optional(v.id("_storage")),
  anatomyPerchUrl: v.optional(v.string()),
  anatomyFlightUrl: v.optional(v.string()),
});

export type AdminSpecies = Infer<typeof adminSpeciesValidator>;

/** Whether the caller is an allowlisted admin (for UI gating). */
export const viewerIsAdmin = query({
  args: {},
  returns: v.boolean(),
  handler: async (ctx) => {
    try {
      await requireAdmin(ctx);
      return true;
    } catch {
      return false;
    }
  },
});

/** All Guide species for admin (includes Unlisted) with provenance. */
export const listSpecies = query({
  args: {},
  returns: v.array(adminSpeciesValidator),
  handler: async (ctx) => {
    await requireAdmin(ctx);

    // Both tables are bounded (~65–130 Guide species, 4 seasons each).
    const [all, allPrevalence] = await Promise.all([
      ctx.db.query("species").collect(),
      ctx.db.query("prevalence").collect(),
    ]);

    const prevalenceBySpecies = new Map<
      Id<"species">,
      {
        values: Record<Season, number>;
        curated: Record<Season, boolean>;
      }
    >();
    for (const row of allPrevalence) {
      let entry = prevalenceBySpecies.get(row.speciesId);
      if (!entry) {
        entry = {
          values: { winter: 0, spring: 0, summer: 0, autumn: 0 },
          curated: {
            winter: false,
            spring: false,
            summer: false,
            autumn: false,
          },
        };
        prevalenceBySpecies.set(row.speciesId, entry);
      }
      entry.values[row.season] = row.value;
      entry.curated[row.season] = row.curated;
    }

    const out = await Promise.all(
      all.map(async (sp) => {
        const entry = prevalenceBySpecies.get(sp._id);
        const [perchUrl, flightUrl, anatomyPerchUrl, anatomyFlightUrl] =
          await Promise.all([
            sp.illustrationPerch
              ? ctx.storage.getUrl(sp.illustrationPerch)
              : null,
            sp.illustrationFlight
              ? ctx.storage.getUrl(sp.illustrationFlight)
              : null,
            sp.anatomyRef ? ctx.storage.getUrl(sp.anatomyRef) : null,
            sp.anatomyRefFlight
              ? ctx.storage.getUrl(sp.anatomyRefFlight)
              : null,
          ]);

        return {
          _id: sp._id,
          slug: sp.slug,
          sciName: sp.sciName,
          comNameEn: sp.comNameEn,
          comNameJa: sp.comNameJa,
          comNameZhTw: sp.comNameZhTw,
          habitat: resolveHabitat(sp.habitat),
          zooGarden: sp.zooGarden,
          zooAreaEn: sp.zooAreaEn,
          zooAreaJa: sp.zooAreaJa,
          zooAreaZhTw: sp.zooAreaZhTw,
          zooUrl: sp.zooUrl,
          flightless: isFlightlessSpecies(sp),
          listed: sp.listed,
          curatedFields: sp.curatedFields,
          illustrationStatus: sp.illustrationStatus,
          prevalence: entry?.values ?? {
            winter: 0,
            spring: 0,
            summer: 0,
            autumn: 0,
          },
          prevalenceCurated: entry?.curated ?? {
            winter: false,
            spring: false,
            summer: false,
            autumn: false,
          },
          descriptionEn: sp.descriptionEn,
          descriptionJa: sp.descriptionJa,
          descriptionZhTw: sp.descriptionZhTw,
          spottingTipsEn: sp.spottingTipsEn,
          spottingTipsJa: sp.spottingTipsJa,
          spottingTipsZhTw: sp.spottingTipsZhTw,
          illustrationPerch: sp.illustrationPerch,
          illustrationFlight: sp.illustrationFlight,
          perchUrl: perchUrl ?? undefined,
          flightUrl: flightUrl ?? undefined,
          dimsPerch: sp.dimsPerch,
          dimsFlight: sp.dimsFlight,
          anatomyRef: sp.anatomyRef,
          anatomyRefFlight: sp.anatomyRefFlight,
          anatomyPerchUrl: anatomyPerchUrl ?? undefined,
          anatomyFlightUrl: anatomyFlightUrl ?? undefined,
        };
      }),
    );

    out.sort((a, b) => a.comNameEn.localeCompare(b.comNameEn));
    return out;
  },
});

export const createSpecies = mutation({
  args: {
    sciName: v.string(),
    comNameEn: v.string(),
    comNameJa: v.string(),
    comNameZhTw: v.string(),
    ...storedHabitatFieldsValidator.fields,
    prevalence: prevalenceValidator,
  },
  returns: v.id("species"),
  handler: async (ctx, args) => {
    await requireAdmin(ctx);

    const plan = planAdminCreateSpecies(args);

    const existing = await ctx.db
      .query("species")
      .withIndex("by_slug", (q) => q.eq("slug", plan.species.slug))
      .unique();
    if (existing) {
      throw new Error(`Species already exists: ${plan.species.slug}`);
    }

    const speciesId = await ctx.db.insert("species", plan.species);
    await Promise.all(
      plan.prevalence.map((row) =>
        ctx.db.insert("prevalence", {
          speciesId,
          season: row.season,
          value: row.value,
          curated: true,
        }),
      ),
    );
    return speciesId;
  },
});

export const updateNames = mutation({
  args: {
    speciesId: v.id("species"),
    comNameEn: v.optional(v.string()),
    comNameJa: v.optional(v.string()),
    comNameZhTw: v.optional(v.string()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requireAdmin(ctx);

    const sp = await ctx.db.get(args.speciesId);
    if (!sp) throw new Error("Species not found");

    const { speciesPatch } = planAdminNameEdit({
      existing: {
        comNameEn: sp.comNameEn,
        comNameJa: sp.comNameJa,
        comNameZhTw: sp.comNameZhTw,
        curatedFields: sp.curatedFields,
      },
      patch: {
        comNameEn: args.comNameEn,
        comNameJa: args.comNameJa,
        comNameZhTw: args.comNameZhTw,
      },
    });

    if (Object.keys(speciesPatch).length > 0) {
      await ctx.db.patch(args.speciesId, speciesPatch);
    }
    return null;
  },
});

export const updateCopy = mutation({
  args: {
    speciesId: v.id("species"),
    descriptionEn: v.optional(v.string()),
    descriptionJa: v.optional(v.string()),
    descriptionZhTw: v.optional(v.string()),
    spottingTipsEn: v.optional(v.string()),
    spottingTipsJa: v.optional(v.string()),
    spottingTipsZhTw: v.optional(v.string()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requireAdmin(ctx);

    const sp = await ctx.db.get(args.speciesId);
    if (!sp) throw new Error("Species not found");

    const { speciesPatch } = planAdminCopyEdit({
      existing: {
        curatedFields: sp.curatedFields,
        descriptionEn: sp.descriptionEn,
        descriptionJa: sp.descriptionJa,
        descriptionZhTw: sp.descriptionZhTw,
        spottingTipsEn: sp.spottingTipsEn,
        spottingTipsJa: sp.spottingTipsJa,
        spottingTipsZhTw: sp.spottingTipsZhTw,
      },
      patch: {
        descriptionEn: args.descriptionEn,
        descriptionJa: args.descriptionJa,
        descriptionZhTw: args.descriptionZhTw,
        spottingTipsEn: args.spottingTipsEn,
        spottingTipsJa: args.spottingTipsJa,
        spottingTipsZhTw: args.spottingTipsZhTw,
      },
    });

    if (Object.keys(speciesPatch).length > 0) {
      await ctx.db.patch(args.speciesId, speciesPatch);
    }
    return null;
  },
});

export const updatePrevalence = mutation({
  args: {
    speciesId: v.id("species"),
    winter: v.optional(v.number()),
    spring: v.optional(v.number()),
    summer: v.optional(v.number()),
    autumn: v.optional(v.number()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requireAdmin(ctx);

    const sp = await ctx.db.get(args.speciesId);
    if (!sp) throw new Error("Species not found");

    const existingPrevalence = await loadSpeciesPrevalence(ctx, args.speciesId);
    const upserts = planAdminPrevalenceEdit({
      existing: existingPrevalence,
      patch: {
        winter: args.winter,
        spring: args.spring,
        summer: args.summer,
        autumn: args.autumn,
      },
    });

    for (const row of upserts) {
      await writeCuratedPrevalence(ctx, args.speciesId, row.season, row.value);
    }
    return null;
  },
});

/** Atomic edit of names, copy, habitat/zoo metadata, and Prevalence in one mutation and one cache invalidation. */
export const updateSpecies = mutation({
  args: {
    speciesId: v.id("species"),
    comNameEn: v.optional(v.string()),
    comNameJa: v.optional(v.string()),
    comNameZhTw: v.optional(v.string()),
    habitat: v.optional(habitatValidator),
    zooGarden: v.optional(v.union(zooGardenValidator, v.null())),
    ...zooExhibitMetadataValidator.omit("zooGarden").fields,
    flightless: v.optional(v.boolean()),
    descriptionEn: v.optional(v.string()),
    descriptionJa: v.optional(v.string()),
    descriptionZhTw: v.optional(v.string()),
    spottingTipsEn: v.optional(v.string()),
    spottingTipsJa: v.optional(v.string()),
    spottingTipsZhTw: v.optional(v.string()),
    prevalence: v.optional(
      v.object({
        winter: v.optional(v.number()),
        spring: v.optional(v.number()),
        summer: v.optional(v.number()),
        autumn: v.optional(v.number()),
      }),
    ),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requireAdmin(ctx);

    const sp = await ctx.db.get(args.speciesId);
    if (!sp) throw new Error("Species not found");

    const { speciesPatch: namePatch } = planAdminNameEdit({
      existing: {
        comNameEn: sp.comNameEn,
        comNameJa: sp.comNameJa,
        comNameZhTw: sp.comNameZhTw,
        curatedFields: sp.curatedFields,
      },
      patch: {
        comNameEn: args.comNameEn,
        comNameJa: args.comNameJa,
        comNameZhTw: args.comNameZhTw,
      },
    });

    const { speciesPatch: copyPatch } = planAdminCopyEdit({
      existing: {
        curatedFields: namePatch.curatedFields ?? sp.curatedFields,
        descriptionEn: sp.descriptionEn,
        descriptionJa: sp.descriptionJa,
        descriptionZhTw: sp.descriptionZhTw,
        spottingTipsEn: sp.spottingTipsEn,
        spottingTipsJa: sp.spottingTipsJa,
        spottingTipsZhTw: sp.spottingTipsZhTw,
      },
      patch: {
        descriptionEn: args.descriptionEn,
        descriptionJa: args.descriptionJa,
        descriptionZhTw: args.descriptionZhTw,
        spottingTipsEn: args.spottingTipsEn,
        spottingTipsJa: args.spottingTipsJa,
        spottingTipsZhTw: args.spottingTipsZhTw,
      },
    });

    const { speciesPatch: metaPatch } = planAdminMetadataEdit({
      existing: {
        habitat: sp.habitat,
        zooGarden: sp.zooGarden,
        zooAreaEn: sp.zooAreaEn,
        zooAreaJa: sp.zooAreaJa,
        zooAreaZhTw: sp.zooAreaZhTw,
        zooUrl: sp.zooUrl,
        flightless: sp.flightless,
        curatedFields:
          copyPatch.curatedFields ??
          namePatch.curatedFields ??
          sp.curatedFields,
      },
      patch: {
        habitat: args.habitat,
        zooGarden: args.zooGarden,
        zooAreaEn: args.zooAreaEn,
        zooAreaJa: args.zooAreaJa,
        zooAreaZhTw: args.zooAreaZhTw,
        zooUrl: args.zooUrl,
        flightless: args.flightless,
      },
    });

    const mergedPatch = { ...namePatch, ...copyPatch, ...metaPatch };
    if (Object.keys(mergedPatch).length > 0) {
      await ctx.db.patch(args.speciesId, mergedPatch);
    }

    if (args.prevalence) {
      const existingPrevalence = await loadSpeciesPrevalence(
        ctx,
        args.speciesId,
      );
      const upserts = planAdminPrevalenceEdit({
        existing: existingPrevalence,
        patch: args.prevalence,
      });
      for (const row of upserts) {
        await writeCuratedPrevalence(ctx, args.speciesId, row.season, row.value);
      }
    }

    return null;
  },
});

export const setListed = mutation({
  args: {
    speciesId: v.id("species"),
    listed: v.boolean(),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requireAdmin(ctx);

    const sp = await ctx.db.get(args.speciesId);
    if (!sp) throw new Error("Species not found");

    const patch = planAdminSetListed(args.listed);
    await ctx.db.patch(args.speciesId, patch);
    return null;
  },
});

const maskArg = v.object({
  w: v.number(),
  h: v.number(),
  bits: v.string(),
});

/** Short-lived upload URL for illustration cutouts. */
export const generateUploadUrl = mutation({
  args: {},
  returns: v.string(),
  handler: async (ctx) => {
    await requireAdmin(ctx);
    return await ctx.storage.generateUploadUrl();
  },
});

const attachIllustrationsArgs = {
  speciesId: v.id("species"),
  illustrationPerch: v.id("_storage"),
  illustrationFlight: v.optional(v.id("_storage")),
  maskPerch: v.optional(maskArg),
  maskFlight: v.optional(maskArg),
  dimsPerch: v.optional(v.array(v.number())),
  dimsFlight: v.optional(v.array(v.number())),
};

async function attachIllustrationsCore(
  ctx: MutationCtx,
  args: {
    speciesId: Id<"species">;
    illustrationPerch: Id<"_storage">;
    illustrationFlight?: Id<"_storage">;
    maskPerch?: { w: number; h: number; bits: string };
    maskFlight?: { w: number; h: number; bits: string };
    dimsPerch?: number[];
    dimsFlight?: number[];
  },
): Promise<null> {
  const sp = await ctx.db.get(args.speciesId);
  if (!sp) throw new Error("Species not found");

  const patch = planAttachIllustrations({
    illustrationPerch: args.illustrationPerch,
    illustrationFlight: args.illustrationFlight,
    maskPerch: args.maskPerch,
    maskFlight: args.maskFlight,
    dimsPerch: args.dimsPerch,
    dimsFlight: args.dimsFlight,
    flightless: sp.flightless,
  });

  await ctx.db.patch("species", args.speciesId, {
    illustrationPerch: args.illustrationPerch,
    ...(sp.flightless
      ? {
          illustrationFlight: undefined,
          maskFlight: undefined,
          dimsFlight: undefined,
        }
      : args.illustrationFlight
        ? {
            illustrationFlight: args.illustrationFlight,
            ...(patch.maskFlight ? { maskFlight: patch.maskFlight } : {}),
            ...(patch.dimsFlight ? { dimsFlight: patch.dimsFlight } : {}),
          }
        : {}),
    illustrationStatus: patch.illustrationStatus,
    ...(patch.maskPerch ? { maskPerch: patch.maskPerch } : {}),
    ...(patch.dimsPerch ? { dimsPerch: patch.dimsPerch } : {}),
  });
  return null;
}

/** Attach perched (+ flight for flying species) cutouts as one submission. */
export const attachIllustrations = mutation({
  args: attachIllustrationsArgs,
  returns: v.null(),
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    return await attachIllustrationsCore(ctx, args);
  },
});

export const attachIllustrationsInternal = internalMutation({
  args: attachIllustrationsArgs,
  returns: v.null(),
  handler: async (ctx, args) => {
    return await attachIllustrationsCore(ctx, args);
  },
});

export const approveIllustrations = mutation({
  args: { speciesId: v.id("species") },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requireAdmin(ctx);

    const sp = await ctx.db.get(args.speciesId);
    if (!sp) throw new Error("Species not found");

    const patch = planApproveIllustrations({
      illustrationPerch: sp.illustrationPerch,
      illustrationFlight: sp.illustrationFlight,
      flightless: sp.flightless,
    });
    await ctx.db.patch(args.speciesId, patch);
    return null;
  },
});

export const rejectIllustrations = mutation({
  args: { speciesId: v.id("species") },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requireAdmin(ctx);

    const sp = await ctx.db.get(args.speciesId);
    if (!sp) throw new Error("Species not found");

    await ctx.db.patch(args.speciesId, planRejectIllustrations());
    return null;
  },
});

/** Flip approved art to generating so the collage drops it until re-approval. */
export const startIllustrationRegen = mutation({
  args: { speciesId: v.id("species") },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requireAdmin(ctx);

    const sp = await ctx.db.get(args.speciesId);
    if (!sp) throw new Error("Species not found");

    await ctx.db.patch(args.speciesId, planStartIllustrationRegen());
    return null;
  },
});

/**
 * Park incomplete illustration pairs as queued for later manual attach.
 * Does not clear partial cutouts.
 */
export const deferIncompleteIllustrations = mutation({
  args: {},
  returns: v.object({
    deferred: v.number(),
    slugs: v.array(v.string()),
  }),
  handler: async (ctx) => {
    await requireAdmin(ctx);
    return await deferIncompleteIllustrationsInternal(ctx);
  },
});

export const deferIncompleteIllustrationsNow = internalMutation({
  args: {},
  returns: v.object({
    deferred: v.number(),
    slugs: v.array(v.string()),
  }),
  handler: async (ctx) => {
    return await deferIncompleteIllustrationsInternal(ctx);
  },
});

async function deferIncompleteIllustrationsInternal(
  ctx: MutationCtx,
): Promise<{ deferred: number; slugs: string[] }> {
  // This is a bounded Guide list (~65), so the inventory is intentionally complete.
  const all = await ctx.db.query("species").collect();
  const toDefer: Array<{
    id: Id<"species">;
    slug: string;
    patch: NonNullable<ReturnType<typeof planDeferIncompleteIllustrations>>;
  }> = [];
  for (const sp of all) {
    const patch = planDeferIncompleteIllustrations({
      illustrationStatus: sp.illustrationStatus,
      illustrationPerch: sp.illustrationPerch,
      illustrationFlight: sp.illustrationFlight,
      flightless: sp.flightless,
    });
    if (patch) toDefer.push({ id: sp._id, slug: sp.slug, patch });
  }
  await Promise.all(toDefer.map(({ id, patch }) => ctx.db.patch(id, patch)));
  const slugs = toDefer.map(({ slug }) => slug);
  return { deferred: slugs.length, slugs };
}

async function loadSpeciesPrevalence(
  ctx: MutationCtx,
  speciesId: Id<"species">,
): Promise<Record<Season, number>> {
  const existingPrevalence: Record<Season, number> = {
    winter: 0,
    spring: 0,
    summer: 0,
    autumn: 0,
  };
  const rows = await Promise.all(
    SEASONS.map((season) =>
      ctx.db
        .query("prevalence")
        .withIndex("by_species_and_season", (q) =>
          q.eq("speciesId", speciesId).eq("season", season),
        )
        .unique(),
    ),
  );
  SEASONS.forEach((season, index) => {
    const row = rows[index];
    if (row) existingPrevalence[season] = row.value;
  });
  return existingPrevalence;
}

async function writeCuratedPrevalence(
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
    await ctx.db.patch(prev._id, { value, curated: true });
  } else {
    await ctx.db.insert("prevalence", {
      speciesId,
      season,
      value,
      curated: true,
    });
  }
}
