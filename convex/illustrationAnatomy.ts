"use node";

import { v } from "convex/values";
import { action, type ActionCtx } from "./_generated/server";
import { api, internal } from "./_generated/api";
import {
  downloadAnatomyBytes,
  resolveAnatomyImageUrl,
} from "./lib/anatomyRef";
import { resolveFlightAnatomyImageUrl } from "./lib/anatomyFlightRef";
import { ANATOMY_MAX_BYTES } from "./lib/anatomyImageUrl";
import { compressReferenceJpeg } from "./lib/imageProcessing";
import type { IllustrationPose } from "./lib/illustrationCustomId";
import type { Id } from "./_generated/dataModel";

const ensureAnatomyArgs = {
  slug: v.string(),
  sciName: v.string(),
  comNameEn: v.optional(v.string()),
  force: v.optional(v.boolean()),
};

const ensureAnatomyReturns = v.union(
  v.object({
    storageId: v.id("_storage"),
    source: v.string(),
  }),
  v.object({
    error: v.string(),
  }),
);

type EnsureAnatomyResult =
  | { storageId: Id<"_storage">; source: string }
  | { error: string };

async function ensureAnatomyPose(
  ctx: ActionCtx,
  args: {
    slug: string;
    sciName: string;
    comNameEn?: string;
    force?: boolean;
  },
  pose: IllustrationPose,
): Promise<EnsureAnatomyResult> {
  const isAdmin = await ctx.runQuery(api.admin.viewerIsAdmin, {});
  if (!isAdmin) throw new Error("Unauthorized");

  if (!args.force) {
    const existing: Id<"_storage"> | null = await ctx.runQuery(
      internal.illustrationPipeline.resolveAnatomyStorage,
      { slug: args.slug, pose },
    );
    if (existing) {
      return { storageId: existing, source: "existing" };
    }
  }

  const queryInput = {
    sciName: args.sciName,
    comNameEn: args.comNameEn ?? args.sciName,
  };
  const resolved =
    pose === "flight"
      ? await resolveFlightAnatomyImageUrl(queryInput)
      : await resolveAnatomyImageUrl(queryInput);

  if (!resolved.ok) {
    console.error(`${pose} anatomy resolve failed`, args.slug, resolved.reason);
    return { error: resolved.reason };
  }

  const downloaded = await downloadAnatomyBytes(resolved.imageUrl);
  if (!downloaded) {
    console.error(
      `${pose} anatomy download failed`,
      args.slug,
      resolved.imageUrl,
    );
    return { error: `Download failed: ${resolved.imageUrl}` };
  }

  const compressed = await compressReferenceJpeg(downloaded.bytes);
  const blob = new Blob([new Uint8Array(compressed.bytes)], {
    type: compressed.contentType,
  });
  const storageId = await ctx.storage.store(blob);

  await ctx.runMutation(internal.illustrationPipeline.setAnatomyRefInternal, {
    slug: args.slug,
    storageId,
    pose,
  });
  return { storageId, source: resolved.source };
}

/**
 * Fetch a Wikipedia / Wikidata perched anatomy photo and store as anatomyRef.
 */
export const ensureAnatomyFromWikipedia = action({
  args: ensureAnatomyArgs,
  returns: ensureAnatomyReturns,
  handler: async (ctx, args): Promise<EnsureAnatomyResult> =>
    ensureAnatomyPose(ctx, args, "perch"),
});

/**
 * Fetch an in-flight anatomy photo (iNaturalist first, Commons fallback)
 * and store as anatomyRefFlight.
 */
export const ensureFlightAnatomyFromCommons = action({
  args: ensureAnatomyArgs,
  returns: ensureAnatomyReturns,
  handler: async (ctx, args): Promise<EnsureAnatomyResult> =>
    ensureAnatomyPose(ctx, args, "flight"),
});

/**
 * Re-encode anatomy refs that are too large for HTTP serving / xAI fetch.
 */
export const shrinkOversizedAnatomyRefs = action({
  args: {
    maxBytes: v.optional(v.number()),
    limit: v.optional(v.number()),
  },
  returns: v.object({
    checked: v.number(),
    shrunk: v.number(),
    skipped: v.number(),
    errors: v.array(v.string()),
  }),
  handler: async (ctx, args) => {
    const isAdmin = await ctx.runQuery(api.admin.viewerIsAdmin, {});
    if (!isAdmin) throw new Error("Unauthorized");

    const maxBytes = args.maxBytes ?? ANATOMY_MAX_BYTES;
    const limit = args.limit ?? 80;
    const rows: Array<{
      slug: string;
      sciName: string;
      comNameEn: string;
      pose: "perch" | "flight";
      storageId: Id<"_storage">;
    }> = await ctx.runQuery(
      internal.illustrationPipeline.listAnatomyRefsInternal,
      {},
    );

    const targetRows = rows.slice(0, limit);
    const checked = targetRows.length;
    let shrunk = 0;
    let skipped = 0;
    const errors: string[] = [];

    const processRow = async (row: (typeof targetRows)[number]) => {
      const blob = await ctx.storage.get(row.storageId);
      if (!blob) {
        errors.push(`${row.slug}/${row.pose}: missing blob`);
        return;
      }
      const raw = await blob.arrayBuffer();
      if (raw.byteLength <= maxBytes) {
        skipped += 1;
        return;
      }

      try {
        const compressed = await compressReferenceJpeg(raw);
        const next = new Blob([new Uint8Array(compressed.bytes)], {
          type: compressed.contentType,
        });
        const storageId = await ctx.storage.store(next);
        await ctx.runMutation(
          internal.illustrationPipeline.setAnatomyRefInternal,
          { slug: row.slug, storageId, pose: row.pose },
        );
        shrunk += 1;
        console.log("Shrunk anatomy", {
          slug: row.slug,
          pose: row.pose,
          before: raw.byteLength,
          after: compressed.bytes.byteLength,
        });
      } catch (e) {
        errors.push(
          `${row.slug}/${row.pose}: ${e instanceof Error ? e.message : "compress failed"}`,
        );
      }
    };

    const concurrency = Math.min(4, targetRows.length);
    let nextIndex = 0;
    const runWorker = async (): Promise<void> => {
      const index = nextIndex++;
      if (index >= targetRows.length) return;
      await processRow(targetRows[index]);
      return runWorker();
    };
    await Promise.all(Array.from({ length: concurrency }, runWorker));

    return { checked, shrunk, skipped, errors };
  },
});
