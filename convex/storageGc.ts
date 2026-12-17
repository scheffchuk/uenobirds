import { Infer, v } from "convex/values";
import {
  action,
  internalAction,
  internalQuery,
  type QueryCtx,
} from "./_generated/server";
import { internalMutation } from "./functions";
import { PUBLIC_STORAGE_RETENTION_MS } from "./lib/retireReplacedStorage";
import { api, internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";

const orphanReportValidator = v.object({
  storageCount: v.number(),
  referencedCount: v.number(),
  orphanCount: v.number(),
  orphanBytes: v.number(),
  referencedBytes: v.number(),
  totalBytes: v.number(),
  orphanIds: v.array(v.id("_storage")),
});

const gcResultValidator = v.object({
  dryRun: v.boolean(),
  deleted: v.number(),
  bytesFreed: v.number(),
  remaining: v.number(),
  storageCount: v.number(),
  referencedCount: v.number(),
  orphanCount: v.number(),
  orphanBytes: v.number(),
  referencedBytes: v.number(),
  totalBytes: v.number(),
});

export type OrphanReport = Infer<typeof orphanReportValidator>;
export type GcResult = Infer<typeof gcResultValidator>;

/** Collect every `_storage` id referenced by species or stylePrints. */
async function collectReferencedStorageIds(
  ctx: QueryCtx,
): Promise<Set<Id<"_storage">>> {
  const referenced = new Set<Id<"_storage">>();
  // The guide catalog is intentionally inventoried in full for garbage collection.
  const species = await ctx.db.query("species").collect();
  for (const sp of species) {
    if (sp.illustrationPerch) referenced.add(sp.illustrationPerch);
    if (sp.illustrationFlight) referenced.add(sp.illustrationFlight);
    if (sp.anatomyRef) referenced.add(sp.anatomyRef);
    if (sp.anatomyRefFlight) referenced.add(sp.anatomyRefFlight);
    if (sp.audio?.storageId) referenced.add(sp.audio.storageId);
  }
  // The style-print table is intentionally inventoried in full for garbage collection.
  const stylePrints = await ctx.db.query("stylePrints").collect();
  for (const row of stylePrints) {
    referenced.add(row.storageId);
  }
  return referenced;
}

export const listOrphanStorage = internalQuery({
  args: { now: v.number() },
  returns: orphanReportValidator,
  handler: async (ctx, args): Promise<OrphanReport> => {
    // Storage is intentionally inventoried in full for garbage collection.
    const [files, referenced] = await Promise.all([
      ctx.db.system.query("_storage").collect(),
      collectReferencedStorageIds(ctx),
    ]);
    const retiredRows = await Promise.all(
      files.map((file) =>
        ctx.db
          .query("retiredStorage")
          .withIndex("by_storageId", (q) => q.eq("storageId", file._id))
          .unique(),
      ),
    );

    const orphanIds: Id<"_storage">[] = [];
    let orphanBytes = 0;
    let referencedBytes = 0;
    let totalBytes = 0;

    files.forEach((file, index) => {
      totalBytes += file.size;
      const retired = retiredRows[index];
      const retained =
        retired !== null &&
        args.now < retired.retiredAt + PUBLIC_STORAGE_RETENTION_MS;
      if (referenced.has(file._id) || retained) {
        referencedBytes += file.size;
      } else {
        orphanIds.push(file._id);
        orphanBytes += file.size;
      }
    });

    return {
      storageCount: files.length,
      referencedCount: referenced.size,
      orphanCount: orphanIds.length,
      orphanBytes,
      referencedBytes,
      totalBytes,
      orphanIds,
    };
  },
});

export const deleteOrphanStorageBatch = internalMutation({
  args: {
    ids: v.array(v.id("_storage")),
  },
  returns: v.number(),
  handler: async (ctx, args) => {
    const referenced = await collectReferencedStorageIds(ctx);
    const unreferenced = args.ids.filter((id) => !referenced.has(id));
    const retiredRows = await Promise.all(
      unreferenced.map((id) =>
        ctx.db
          .query("retiredStorage")
          .withIndex("by_storageId", (q) => q.eq("storageId", id))
          .unique(),
      ),
    );
    const now = Date.now();
    const toDelete = unreferenced
      .map((id, index) => ({ id, retired: retiredRows[index] }))
      .filter(
        ({ retired }) =>
          !(retired && now < retired.retiredAt + PUBLIC_STORAGE_RETENTION_MS),
      );
    await Promise.all(
      toDelete.map(async ({ id, retired }) => {
        await ctx.storage.delete(id);
        if (retired) await ctx.db.delete(retired._id);
      }),
    );
    return toDelete.length;
  },
});

async function runGc(
  ctx: {
    runQuery: (
      ref: typeof internal.storageGc.listOrphanStorage,
      args: { now: number },
    ) => Promise<OrphanReport>;
    runMutation: (
      ref: typeof internal.storageGc.deleteOrphanStorageBatch,
      args: { ids: Id<"_storage">[] },
    ) => Promise<number>;
  },
  args: { dryRun: boolean; batchSize?: number },
): Promise<GcResult> {
  const report = await ctx.runQuery(internal.storageGc.listOrphanStorage, {
    now: Date.now(),
  });

  if (args.dryRun) {
    return {
      dryRun: true,
      deleted: 0,
      bytesFreed: 0,
      remaining: report.orphanCount,
      storageCount: report.storageCount,
      referencedCount: report.referencedCount,
      orphanCount: report.orphanCount,
      orphanBytes: report.orphanBytes,
      referencedBytes: report.referencedBytes,
      totalBytes: report.totalBytes,
    };
  }

  const batchSize = args.batchSize ?? 50;
  let deleted = 0;
  for (let i = 0; i < report.orphanIds.length; i += batchSize) {
    const batch = report.orphanIds.slice(i, i + batchSize);
    deleted += await ctx.runMutation(
      internal.storageGc.deleteOrphanStorageBatch,
      { ids: batch },
    );
  }

  const after =
    deleted === 0
      ? report
      : await ctx.runQuery(internal.storageGc.listOrphanStorage, {
          now: Date.now(),
        });

  return {
    dryRun: false,
    deleted,
    bytesFreed: report.orphanBytes - after.orphanBytes,
    remaining: after.orphanCount,
    storageCount: after.storageCount,
    referencedCount: after.referencedCount,
    orphanCount: after.orphanCount,
    orphanBytes: after.orphanBytes,
    referencedBytes: after.referencedBytes,
    totalBytes: after.totalBytes,
  };
}

/** CLI: `pnpm exec convex run storageGc:gcOrphanStorageInternal '{"dryRun":true}'` */
export const gcOrphanStorageInternal = internalAction({
  args: {
    dryRun: v.boolean(),
    batchSize: v.optional(v.number()),
  },
  returns: gcResultValidator,
  handler: async (ctx, args): Promise<GcResult> => runGc(ctx, args),
});

/** Browser/admin session entry point. */
export const gcOrphanStorage = action({
  args: {
    dryRun: v.boolean(),
    batchSize: v.optional(v.number()),
  },
  returns: gcResultValidator,
  handler: async (ctx, args): Promise<GcResult> => {
    const isAdmin = await ctx.runQuery(api.admin.viewerIsAdmin, {});
    if (!isAdmin) throw new Error("Unauthorized");
    return await runGc(ctx, args);
  },
});
