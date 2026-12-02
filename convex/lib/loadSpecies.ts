import type { QueryCtx } from "../_generated/server";
import type { Doc, Id } from "../_generated/dataModel";
import { isFlightlessSpecies, resolveHabitat } from "./habitat";
import { SEASONS, type SeasonalPrevalence } from "./seedPlan";

export async function loadPrevalenceForSpecies(
  ctx: QueryCtx,
  speciesId: Id<"species">,
): Promise<SeasonalPrevalence> {
  const prevalence: SeasonalPrevalence = {
    winter: 0,
    spring: 0,
    summer: 0,
    autumn: 0,
  };
  for (const season of SEASONS) {
    const row = await ctx.db
      .query("prevalence")
      .withIndex("by_species_and_season", (q) =>
        q.eq("speciesId", speciesId).eq("season", season),
      )
      .unique();
    if (row) prevalence[season] = row.value;
  }
  return prevalence;
}

/** Prefer perch; only resolve flight when perch is missing. */
async function resolveCardIllustrationUrl(
  ctx: QueryCtx,
  sp: Doc<"species">,
): Promise<string | undefined> {
  if (sp.illustrationPerch) {
    return (await ctx.storage.getUrl(sp.illustrationPerch)) ?? undefined;
  }
  if (sp.illustrationFlight) {
    return (await ctx.storage.getUrl(sp.illustrationFlight)) ?? undefined;
  }
  return undefined;
}

export async function resolveAudio(
  ctx: QueryCtx,
  sp: Doc<"species">,
) {
  const audio = sp.audio;
  if (!audio) return undefined;
  if (audio.status === "unavailable") {
    return {
      status: audio.status,
      ...(audio.unavailableReason
        ? { unavailableReason: audio.unavailableReason }
        : {}),
    };
  }

  const url = audio.storageId
    ? ((await ctx.storage.getUrl(audio.storageId)) ?? undefined)
    : undefined;
  return {
    status: audio.status,
    ...(url ? { url } : {}),
    ...(audio.sourceUrl ? { sourceUrl: audio.sourceUrl } : {}),
    ...(audio.catalogueNumber
      ? { catalogueNumber: audio.catalogueNumber }
      : {}),
    ...(audio.recordist ? { recordist: audio.recordist } : {}),
    ...(audio.soundType ? { soundType: audio.soundType } : {}),
    ...(audio.quality ? { quality: audio.quality } : {}),
    ...(audio.originalFilename
      ? { originalFilename: audio.originalFilename }
      : {}),
    ...(audio.licenseUrl ? { licenseUrl: audio.licenseUrl } : {}),
    ...(audio.license ? { license: audio.license } : {}),
    ...(audio.nonCommercial !== undefined
      ? { nonCommercial: audio.nonCommercial }
      : {}),
    ...(audio.durationSeconds !== undefined
      ? { durationSeconds: audio.durationSeconds }
      : {}),
    ...(audio.sha256 ? { sha256: audio.sha256 } : {}),
    ...(audio.bytes !== undefined ? { bytes: audio.bytes } : {}),
    ...(audio.contentType ? { contentType: audio.contentType } : {}),
  };
}

/** Listed Guide species for Atlas list — one card URL, no copy fields. */
export async function loadAtlasListSpecies(ctx: QueryCtx) {
  const listed = await ctx.db
    .query("species")
    .withIndex("by_listed", (q) => q.eq("listed", true))
    .collect();

  return await Promise.all(
    listed.map(async (sp) => {
      const imageUrl = await resolveCardIllustrationUrl(ctx, sp);
      const audio = await resolveAudio(ctx, sp);
      return {
        slug: sp.slug,
        sciName: sp.sciName,
        comNameEn: sp.comNameEn,
        comNameJa: sp.comNameJa,
        comNameZhTw: sp.comNameZhTw,
        habitat: resolveHabitat(sp.habitat),
        ...(sp.zooGarden ? { zooGarden: sp.zooGarden } : {}),
        ...(sp.zooAreaEn ? { zooAreaEn: sp.zooAreaEn } : {}),
        ...(sp.zooAreaJa ? { zooAreaJa: sp.zooAreaJa } : {}),
        ...(sp.zooAreaZhTw ? { zooAreaZhTw: sp.zooAreaZhTw } : {}),
        ...(sp.zooUrl ? { zooUrl: sp.zooUrl } : {}),
        ...(isFlightlessSpecies(sp) ? { flightless: true } : {}),
        listed: true,
        prevalence: await loadPrevalenceForSpecies(ctx, sp._id),
        ...(imageUrl ? { imageUrl } : {}),
        ...(audio ? { audio } : {}),
        ...(sp.ebird ? { ebird: sp.ebird } : {}),
        ...(sp.wikipedia ? { wikipedia: sp.wikipedia } : {}),
      };
    }),
  );
}
