import type { Doc } from "../_generated/dataModel";

export type IllustrationStatus = Doc<"species">["illustrationStatus"];

export type GenerationCandidate = {
  slug: string;
  listed: boolean;
  flightless?: boolean;
  illustrationStatus: IllustrationStatus;
  hasAnatomyRef: boolean;
  /** Flight-pose anatomy photo required for flying species. */
  hasFlightAnatomyRef: boolean;
  /** True when required cutouts (perch-only if flightless, else pair) are stored. */
  hasCutoutPair?: boolean;
};

/** Eligible for a new illustration generate submit. */
const NEEDS_ART = new Set<IllustrationStatus>([
  "queued",
  "failed",
  "generating",
]);

function hasRequiredAnatomyRefs(c: GenerationCandidate): boolean {
  if (c.flightless) return c.hasAnatomyRef;
  return c.hasAnatomyRef && c.hasFlightAnatomyRef;
}

/**
 * Guide species (listed first, then unlisted) missing approved art, with required anatomy refs.
 * Flightless species only require perch anatomy; flying species require both perch + flight.
 * Default limit 20 for the validation slice.
 *
 * "approved" without required cutouts is treated as needing generation
 * (status was stamped wrongly / placeholders).
 */
export function selectSpeciesForGeneration(
  candidates: GenerationCandidate[],
  opts: { limit?: number; slugs?: string[] } = {},
): GenerationCandidate[] {
  const slugFilter = opts.slugs ? new Set(opts.slugs) : null;
  const limit = opts.limit ?? 20;

  const selected = candidates.filter((c) => {
    if (!hasRequiredAnatomyRefs(c)) return false;
    if (slugFilter && !slugFilter.has(c.slug)) return false;

    const trulyApproved =
      c.illustrationStatus === "approved" && c.hasCutoutPair === true;
    if (trulyApproved) return false;

    if (slugFilter) return true;

    if (NEEDS_ART.has(c.illustrationStatus)) return true;
    // Bogus approved / pending without files
    if (
      (c.illustrationStatus === "approved" ||
        c.illustrationStatus === "pendingReview") &&
      c.hasCutoutPair !== true
    ) {
      return true;
    }
    return false;
  });

  // Prioritize Listed species ahead of Unlisted ones while preserving order within each group.
  selected.sort((a, b) => Number(b.listed) - Number(a.listed));

  return selected.slice(0, limit);
}

/** Explain an empty selection for admin UI. */
export function explainEmptyGenerationSelection(
  candidates: GenerationCandidate[],
): string {
  const listedCount = candidates.filter((c) => c.listed).length;
  const unlistedCount = candidates.length - listedCount;
  const withAnatomy = candidates.filter((c) => hasRequiredAnatomyRefs(c));
  const withCutouts = withAnatomy.filter((c) => c.hasCutoutPair === true);
  const queuedOrFailed = withAnatomy.filter(
    (c) =>
      c.illustrationStatus === "queued" || c.illustrationStatus === "failed",
  );
  const generating = withAnatomy.filter(
    (c) => c.illustrationStatus === "generating",
  );
  const pending = withAnatomy.filter(
    (c) => c.illustrationStatus === "pendingReview",
  );
  const approved = withAnatomy.filter(
    (c) => c.illustrationStatus === "approved",
  );
  const approvedNoArt = approved.filter((c) => c.hasCutoutPair !== true);
  const missingPerchAnatomy = candidates.filter((c) => !c.hasAnatomyRef).length;
  const missingFlightAnatomy = candidates.filter(
    (c) => !c.flightless && c.hasAnatomyRef && !c.hasFlightAnatomyRef,
  ).length;

  return [
    `No species selected.`,
    `Total ${candidates.length} (listed ${listedCount}, unlisted ${unlistedCount}); ready anatomy ${withAnatomy.length}; missing perch anatomy ${missingPerchAnatomy}; missing flight anatomy ${missingFlightAnatomy};`,
    `cutouts ready ${withCutouts.length}; queued/failed ${queuedOrFailed.length}; generating ${generating.length};`,
    `pendingReview ${pending.length}; approved ${approved.length} (${approvedNoArt.length} without cutouts).`,
    approvedNoArt.length > 0
      ? `Approved-without-cutouts should be selectable — refresh and retry Generate.`
      : "",
    missingPerchAnatomy > 0 && withAnatomy.length === 0
      ? `Seed perch anatomy first.`
      : "",
    missingFlightAnatomy > 0 && withAnatomy.length === 0
      ? `Upload or seed flight anatomy first.`
      : "",
  ]
    .filter(Boolean)
    .join(" ");
}
