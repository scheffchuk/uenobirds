import { v } from "convex/values";
import type { Id } from "./_generated/dataModel";
import { query } from "./_generated/server";
import { mutation } from "./functions";
import {
  audioSourceMetadataFields,
  speciesEbirdValidator,
  speciesWikipediaValidator,
} from "./lib/audio";

const availableAudioValidator = v.object({
  status: v.literal("available"),
  storageId: v.id("_storage"),
  sourceUrl: v.string(),
  catalogueNumber: v.string(),
  recordist: v.string(),
  ...audioSourceMetadataFields,
  licenseUrl: v.string(),
  license: v.string(),
  nonCommercial: v.boolean(),
  durationSeconds: v.number(),
  sha256: v.string(),
  bytes: v.number(),
  contentType: v.optional(v.string()),
});

const unavailableAudioValidator = v.object({
  status: v.literal("unavailable"),
  reason: v.string(),
});

const syncAudioValidator = v.union(
  availableAudioValidator,
  unavailableAudioValidator,
);

function requireAudioSyncSecret(secret: string): void {
  const expected = process.env.AUDIO_SYNC_SECRET;
  if (!expected || secret !== expected) throw new Error("Unauthorized audio sync request");
}

/** Hashes and storage IDs used by the local sync command to skip unchanged files. */
export const listSyncState = query({
  args: { secret: v.string(), slugs: v.array(v.string()) },
  returns: v.array(
    v.object({
      slug: v.string(),
      audio: v.optional(
        v.object({
          status: v.union(v.literal("available"), v.literal("unavailable")),
          sha256: v.optional(v.string()),
          storageId: v.optional(v.id("_storage")),
        }),
      ),
    }),
  ),
  handler: async (ctx, args) => {
    requireAudioSyncSecret(args.secret);
    const speciesList = await Promise.all(
      args.slugs.map((slug) =>
        ctx.db
          .query("species")
          .withIndex("by_slug", (q) => q.eq("slug", slug))
          .unique(),
      ),
    );
    const rows: Array<{
      slug: string;
      audio?: {
        status: "available" | "unavailable";
        sha256?: string;
        storageId?: Id<"_storage">;
      };
    }> = [];
    const missing: string[] = [];
    args.slugs.forEach((slug, index) => {
      const species = speciesList[index];
      if (!species) {
        missing.push(slug);
        return;
      }
      const audio = species.audio;
      rows.push({
        slug,
        ...(audio
          ? {
              audio: {
                status: audio.status,
                ...(audio.sha256 ? { sha256: audio.sha256 } : {}),
                ...(audio.storageId ? { storageId: audio.storageId } : {}),
              },
            }
          : {}),
      });
    });
    if (missing.length > 0) {
      throw new Error(`Species not found: ${missing.join(", ")}`);
    }
    return rows;
  },
});

/** Store generated media metadata; replaced public blobs are retained by the species trigger. */
export const syncSpeciesMedia = mutation({
  args: {
    secret: v.string(),
    slug: v.string(),
    audio: syncAudioValidator,
    ebird: v.optional(v.union(speciesEbirdValidator, v.null())),
    wikipedia: v.optional(v.union(speciesWikipediaValidator, v.null())),
  },
  returns: v.object({ deletedPreviousStorage: v.boolean() }),
  handler: async (ctx, args) => {
    requireAudioSyncSecret(args.secret);
    const species = await ctx.db
      .query("species")
      .withIndex("by_slug", (q) => q.eq("slug", args.slug))
      .unique();
    if (!species) throw new Error(`Species not found: ${args.slug}`);

    const nextAudio = args.audio.status === "available"
      ? {
          ...args.audio,
          storageId: args.audio.storageId,
        }
      : {
          status: "unavailable" as const,
          unavailableReason: args.audio.reason,
        };

    await ctx.db.patch(species._id, {
      audio: nextAudio,
      ...(args.ebird !== undefined ? { ebird: args.ebird ?? undefined } : {}),
      ...(args.wikipedia !== undefined
        ? { wikipedia: args.wikipedia ?? undefined }
        : {}),
    });
    // The species trigger retains replaced media for cached public pages.
    return { deletedPreviousStorage: false };
  },
});

/** Short-lived upload URL for the explicit local audio sync command. */
export const generateAudioUploadUrl = mutation({
  args: { secret: v.string() },
  returns: v.string(),
  handler: async (ctx, args) => {
    requireAudioSyncSecret(args.secret);
    return await ctx.storage.generateUploadUrl();
  },
});
