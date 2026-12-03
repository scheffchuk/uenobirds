import { GUIDE_SPECIES_TAG, speciesCacheTag } from "@/lib/guide/cache-tags";
import { mapPool } from "./map-pool";
import type { IllustrationPose } from "../../../convex/lib/illustrationCustomId";
import {
  GEMINI_ILLUSTRATION_MODEL,
  GEMINI_ILLUSTRATION_PRO_MODEL,
} from "../../../convex/lib/convexGatewayImage";

export type { IllustrationPose };
export { GEMINI_ILLUSTRATION_MODEL, GEMINI_ILLUSTRATION_PRO_MODEL };

/** Concurrent Gemini image generation calls. */
const EDIT_CONCURRENCY = 3;

export type GenerateIllustrationsInput = {
  limit?: number;
  slugs?: string[];
  poses?: IllustrationPose[];
  /** Override Convex AI Gateway model id (defaults to GEMINI_ILLUSTRATION_MODEL). */
  model?: string;
};

export type PreparedGenerateRequest = {
  customId: string;
  prompt: string;
  images: Array<{ imageUrl: string }>;
  slug: string;
  pose: IllustrationPose;
  sciName: string;
  comNameEn: string;
};

export type GenerateIllustrationsResult = {
  ok: true;
  mode: "gemini";
  model: string;
  requestCount: number;
  started: number;
  failed: number;
  failures: string[];
  skipped: string[];
  message?: string;
};

export type IllustrationGenerateAdapters = {
  prepare: (input: GenerateIllustrationsInput) => Promise<{
    requests: PreparedGenerateRequest[];
    skipped: string[];
    emptyReason?: string;
  }>;
  generateImage: (input: {
    slug: string;
    pose: IllustrationPose;
    prompt: string;
    model: string;
  }) => Promise<{ imageUrl: string }>;
  startWorkflow: (input: {
    customId: string;
    imageUrl: string;
    sciName: string;
    comNameEn: string;
  }) => Promise<void>;
  failPose: (input: { slug: string; reason: string }) => Promise<void>;
  /** Bust Atlas Cache Components tags after visitor-facing generate success. */
  revalidateTags: (tags: string[]) => void | Promise<void>;
};

export type RejectAndRegenerateInput = {
  speciesId: string;
  pose?: IllustrationPose;
  /** Override Convex AI Gateway model id (defaults to GEMINI_ILLUSTRATION_PRO_MODEL). */
  model?: string;
};

export type IllustrationRejectRegenAdapters = IllustrationGenerateAdapters & {
  reject: (input: RejectAndRegenerateInput) => Promise<{
    slug: string;
    poses: IllustrationPose[];
  }>;
};

export type AnatomySeedSpecies = {
  slug: string;
  sciName: string;
  comNameEn: string;
};

export type SeedAnatomyReferencesInput = {
  pose: IllustrationPose;
  species: AnatomySeedSpecies[];
};

export type SeedAnatomyReferencesResult = {
  ok: number;
  failed: number;
  failures: string[];
};

export type IllustrationAnatomySeedAdapters = {
  ensure: (
    input: AnatomySeedSpecies & { pose: IllustrationPose },
  ) => Promise<{ storageId: string; source: string } | { error: string }>;
  /** Injectable wait between ensure calls (flight rate-limit pacing). */
  delay: (ms: number) => Promise<void>;
};

/**
 * Admin-triggered sync Gemini generate for missing / selected / single-pose slices.
 * Callers get started/failed/skipped; Gemini + storage are substitutable adapters.
 */
export async function generateIllustrations(
  input: GenerateIllustrationsInput,
  adapters: IllustrationGenerateAdapters,
): Promise<GenerateIllustrationsResult> {
  const model = input.model ?? GEMINI_ILLUSTRATION_MODEL;
  const prepared = await adapters.prepare(input);
  const requests = prepared.requests;

  if (requests.length === 0) {
    return {
      ok: true,
      mode: "gemini",
      model,
      requestCount: 0,
      started: 0,
      failed: 0,
      failures: [],
      skipped: prepared.skipped,
      message:
        prepared.emptyReason ?? "No species selected for generation",
    };
  }

  let started = 0;
  let failed = 0;
  const failures: string[] = [];
  const succeededSlugs = new Set<string>();

  await mapPool(requests, EDIT_CONCURRENCY, async (r) => {
    try {
      const { imageUrl } = await adapters.generateImage({
        slug: r.slug,
        pose: r.pose,
        prompt: r.prompt,
        model,
      });
      await adapters.startWorkflow({
        customId: r.customId,
        imageUrl,
        sciName: r.sciName,
        comNameEn: r.comNameEn,
      });
      started += 1;
      succeededSlugs.add(r.slug);
    } catch (err) {
      failed += 1;
      const reason =
        err instanceof Error ? err.message : "Gemini image edit failed";
      failures.push(`${r.customId}: ${reason}`);
      console.error("Illustration Gemini edit failed", {
        customId: r.customId,
        model,
        reason,
      });
      await adapters.failPose({ slug: r.slug, reason });
    }
  });

  if (succeededSlugs.size > 0) {
    await adapters.revalidateTags([
      GUIDE_SPECIES_TAG,
      ...[...succeededSlugs].map((slug) => speciesCacheTag(slug)),
    ]);
  }

  return {
    ok: true,
    mode: "gemini",
    model,
    requestCount: requests.length,
    started,
    failed,
    failures,
    skipped: prepared.skipped,
  };
}

/**
 * Flip Illustration status / clear art, then regenerate through the same
 * generate path (pair or single pose) using the Pro tier by default.
 * Regen cannot drift from generate.
 */
export async function rejectAndRegenerateIllustrations(
  input: RejectAndRegenerateInput,
  adapters: IllustrationRejectRegenAdapters,
): Promise<GenerateIllustrationsResult> {
  const { slug, poses } = await adapters.reject(input);
  return generateIllustrations(
    {
      slugs: [slug],
      poses,
      limit: 1,
      model: input.model ?? GEMINI_ILLUSTRATION_PRO_MODEL,
    },
    adapters,
  );
}

/** Pace iNat/Commons flight fetches so tight loops do not rate-limit. */
const FLIGHT_ANATOMY_PACE_MS = 600;

/**
 * Seed pose-matched Anatomy references for a Guide species slice.
 * Admin readiness buttons call this instead of owning the multi-species loop.
 */
export async function seedAnatomyReferences(
  input: SeedAnatomyReferencesInput,
  adapters: IllustrationAnatomySeedAdapters,
): Promise<SeedAnatomyReferencesResult> {
  let ok = 0;
  const failures: string[] = [];

  for (let i = 0; i < input.species.length; i += 1) {
    const sp = input.species[i]!;
    const result = await adapters.ensure({ ...sp, pose: input.pose });
    if ("storageId" in result) {
      ok += 1;
    } else {
      failures.push(`${sp.slug}: ${result.error}`);
    }
    if (input.pose === "flight" && i < input.species.length - 1) {
      await adapters.delay(FLIGHT_ANATOMY_PACE_MS);
    }
  }

  return { ok, failed: failures.length, failures };
}
