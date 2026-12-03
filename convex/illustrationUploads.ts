"use node";

import { v } from "convex/values";
import { action } from "./_generated/server";
import { api, internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import {
  compressReferenceJpeg,
  processCutoutImage,
} from "./lib/imageProcessing";

const poseValidator = v.union(v.literal("perch"), v.literal("flight"));

/**
 * Compress a manually uploaded anatomy photo with sharp (EXIF auto-orient,
 * 1600px max edge, mozjpeg q85), attach it to the species, and delete the raw upload.
 */
export const attachUploadedAnatomyRef = action({
  args: {
    speciesId: v.id("species"),
    storageId: v.id("_storage"),
    pose: poseValidator,
  },
  returns: v.object({
    storageId: v.id("_storage"),
  }),
  handler: async (ctx, args): Promise<{ storageId: Id<"_storage"> }> => {
    const isAdmin = await ctx.runQuery(api.admin.viewerIsAdmin, {});
    if (!isAdmin) throw new Error("Unauthorized");

    const blob = await ctx.storage.get(args.storageId);
    if (!blob) throw new Error("Uploaded anatomy file not found");

    let compressedId: Id<"_storage"> | null = null;
    try {
      const raw = await blob.arrayBuffer();
      const compressed = await compressReferenceJpeg(raw);
      const nextBlob = new Blob([new Uint8Array(compressed.bytes)], {
        type: compressed.contentType,
      });
      compressedId = await ctx.storage.store(nextBlob);

      await ctx.runMutation(
        internal.illustrationPipeline.attachAnatomyRefByIdInternal,
        {
          speciesId: args.speciesId,
          storageId: compressedId,
          pose: args.pose,
        },
      );
      return { storageId: compressedId };
    } catch (err) {
      if (compressedId) {
        await ctx.storage.delete(compressedId).catch(() => {});
      }
      throw err;
    } finally {
      await ctx.storage.delete(args.storageId).catch(() => {});
    }
  },
});

/**
 * Process manually uploaded perched (+ flight for flying species) cutouts with sharp
 * (trim/pad, cap resolution, level-9 PNG, dims, and <= 93px silhouette hit-test masks),
 * attach them to the species, and delete the raw uploads.
 */
export const attachUploadedIllustrations = action({
  args: {
    speciesId: v.id("species"),
    rawPerchStorageId: v.id("_storage"),
    rawFlightStorageId: v.optional(v.id("_storage")),
  },
  returns: v.object({
    illustrationPerch: v.id("_storage"),
    illustrationFlight: v.optional(v.id("_storage")),
    dimsPerch: v.array(v.number()),
    dimsFlight: v.optional(v.array(v.number())),
  }),
  handler: async (
    ctx,
    args,
  ): Promise<{
    illustrationPerch: Id<"_storage">;
    illustrationFlight?: Id<"_storage">;
    dimsPerch: number[];
    dimsFlight?: number[];
  }> => {
    const isAdmin = await ctx.runQuery(api.admin.viewerIsAdmin, {});
    if (!isAdmin) throw new Error("Unauthorized");

    const rawIds = [
      ...new Set(
        args.rawFlightStorageId
          ? [args.rawPerchStorageId, args.rawFlightStorageId]
          : [args.rawPerchStorageId],
      ),
    ];

    let illustrationPerch: Id<"_storage"> | null = null;
    let illustrationFlight: Id<"_storage"> | undefined;

    try {
      const [perchBlob, flightBlob] = await Promise.all([
        ctx.storage.get(args.rawPerchStorageId),
        args.rawFlightStorageId
          ? ctx.storage.get(args.rawFlightStorageId)
          : Promise.resolve(null),
      ]);

      if (!perchBlob) throw new Error("Uploaded perched cutout not found");
      if (args.rawFlightStorageId && !flightBlob) {
        throw new Error("Uploaded flight cutout not found");
      }

      const [perchRaw, flightRaw] = await Promise.all([
        perchBlob.arrayBuffer(),
        flightBlob ? flightBlob.arrayBuffer() : Promise.resolve(null),
      ]);

      const [perch, flight] = await Promise.all([
        processCutoutImage(perchRaw),
        flightRaw ? processCutoutImage(flightRaw) : Promise.resolve(null),
      ]);

      const [storedPerch, storedFlight] = await Promise.all([
        ctx.storage.store(
          new Blob([new Uint8Array(perch.png)], { type: "image/png" }),
        ),
        flight
          ? ctx.storage.store(
              new Blob([new Uint8Array(flight.png)], { type: "image/png" }),
            )
          : Promise.resolve(undefined),
      ]);
      illustrationPerch = storedPerch;
      illustrationFlight = storedFlight;

      await ctx.runMutation(internal.admin.attachIllustrationsInternal, {
        speciesId: args.speciesId,
        illustrationPerch,
        maskPerch: perch.mask,
        dimsPerch: perch.dims,
        ...(illustrationFlight && flight
          ? {
              illustrationFlight,
              maskFlight: flight.mask,
              dimsFlight: flight.dims,
            }
          : {}),
      });

      return {
        illustrationPerch,
        dimsPerch: perch.dims,
        ...(illustrationFlight && flight
          ? {
              illustrationFlight,
              dimsFlight: flight.dims,
            }
          : {}),
      };
    } catch (err) {
      if (illustrationPerch) {
        await ctx.storage.delete(illustrationPerch).catch(() => {});
      }
      if (illustrationFlight) {
        await ctx.storage.delete(illustrationFlight).catch(() => {});
      }
      throw err;
    } finally {
      await Promise.all(
        rawIds.map((id) => ctx.storage.delete(id).catch(() => {})),
      );
    }
  },
});
