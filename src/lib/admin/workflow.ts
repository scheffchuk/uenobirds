import type { AdminSpecies } from "../../../convex/admin";
import type { SpeciesHabitat, ZooGarden } from "../../../convex/lib/habitat";
import { hasRequiredCutouts } from "../../../convex/lib/illustration";
import { SEASONS, type Season } from "../../../convex/lib/seedPlan";

export type AdminSpeciesFilter =
  | "all"
  | "wild"
  | "zoo"
  | "pendingReview"
  | "queued"
  | "generating"
  | "failed"
  | "approved"
  | "missingAnatomy"
  | "missingFlightAnatomy"
  | "unlisted";

export type IllustrationPipelineSummary = {
  queued: number;
  generating: number;
  pendingReview: number;
  approved: number;
  failed: number;
  missingAnatomy: number;
  missingFlightAnatomy: number;
};

function isTrulyApproved(sp: AdminSpecies): boolean {
  return (
    sp.illustrationStatus === "approved" &&
    hasRequiredCutouts({
      illustrationPerch: sp.illustrationPerch,
      illustrationFlight: sp.illustrationFlight,
      flightless: sp.flightless,
    })
  );
}

/**
 * Derive Illustration pipeline counts, review queue, and anatomy seed queues
 * from the single `listSpecies` inventory so the admin page avoids duplicate
 * Convex subscriptions and storage URL fetches.
 *
 * Seed queues include all species that still need artwork (listed first, then
 * unlisted) without truncating to a fixed prefix, so earlier misses cannot
 * block later species from being seeded.
 */
export function summarizeIllustrationPipeline(species: AdminSpecies[]): {
  summary: IllustrationPipelineSummary;
  pendingReview: AdminSpecies[];
  missingAnatomy: AdminSpecies[];
  missingFlightAnatomy: AdminSpecies[];
} {
  const summary: IllustrationPipelineSummary = {
    queued: 0,
    generating: 0,
    pendingReview: 0,
    approved: 0,
    failed: 0,
    missingAnatomy: 0,
    missingFlightAnatomy: 0,
  };
  const pendingReview: AdminSpecies[] = [];
  const missingAnatomy: AdminSpecies[] = [];
  const missingFlightAnatomy: AdminSpecies[] = [];

  for (const sp of species) {
    if (sp.illustrationStatus === "pendingReview") {
      pendingReview.push(sp);
    }

    summary[sp.illustrationStatus] += 1;
    const needsArt = !isTrulyApproved(sp);
    if (!sp.anatomyRef) {
      summary.missingAnatomy += 1;
      if (needsArt) {
        missingAnatomy.push(sp);
      }
    }
    if (!sp.flightless && !sp.anatomyRefFlight) {
      summary.missingFlightAnatomy += 1;
      if (needsArt) {
        missingFlightAnatomy.push(sp);
      }
    }
  }

  // Prioritize Listed species ahead of Unlisted ones while preserving order within each group.
  const byListed = (a: AdminSpecies, b: AdminSpecies) =>
    Number(b.listed) - Number(a.listed);
  missingAnatomy.sort(byListed);
  missingFlightAnatomy.sort(byListed);

  return { summary, pendingReview, missingAnatomy, missingFlightAnatomy };
}

/** Filter admin species list by search text and pipeline/visibility status. */
export function filterAdminSpecies(
  species: AdminSpecies[],
  options: { query: string; filter: AdminSpeciesFilter },
): AdminSpecies[] {
  const q = options.query.trim().toLowerCase();

  return species.filter((sp) => {
    if (!matchesFilter(sp, options.filter)) return false;
    if (!q) return true;
    return (
      sp.comNameEn.toLowerCase().includes(q) ||
      sp.comNameJa.toLowerCase().includes(q) ||
      sp.comNameZhTw.toLowerCase().includes(q) ||
      sp.sciName.toLowerCase().includes(q) ||
      sp.slug.toLowerCase().includes(q)
    );
  });
}

function matchesFilter(sp: AdminSpecies, filter: AdminSpeciesFilter): boolean {
  switch (filter) {
    case "all":
      return true;
    case "wild":
      return sp.habitat === "wild";
    case "zoo":
      return sp.habitat === "zoo";
    case "unlisted":
      return !sp.listed;
    case "missingAnatomy":
      return !sp.anatomyRef;
    case "missingFlightAnatomy":
      return !sp.flightless && !sp.anatomyRefFlight;
    case "pendingReview":
      return sp.illustrationStatus === "pendingReview";
    case "queued":
    case "generating":
    case "failed":
    case "approved":
      return sp.illustrationStatus === filter;
  }
}

export type SpeciesEditDraft = {
  comNameEn: string;
  comNameJa: string;
  comNameZhTw: string;
  habitat: SpeciesHabitat;
  zooGarden: ZooGarden | "";
  zooAreaEn: string;
  zooAreaJa: string;
  zooAreaZhTw: string;
  zooUrl: string;
  flightless: boolean;
  descriptionEn: string;
  descriptionJa: string;
  descriptionZhTw: string;
  spottingTipsEn: string;
  spottingTipsJa: string;
  spottingTipsZhTw: string;
  prevalence: Record<Season, number>;
};

export function createSpeciesDraft(species: AdminSpecies): SpeciesEditDraft {
  return {
    comNameEn: species.comNameEn,
    comNameJa: species.comNameJa,
    comNameZhTw: species.comNameZhTw,
    habitat: species.habitat,
    zooGarden: species.zooGarden ?? "",
    zooAreaEn: species.zooAreaEn ?? "",
    zooAreaJa: species.zooAreaJa ?? "",
    zooAreaZhTw: species.zooAreaZhTw ?? "",
    zooUrl: species.zooUrl ?? "",
    flightless: species.flightless,
    descriptionEn: species.descriptionEn ?? "",
    descriptionJa: species.descriptionJa ?? "",
    descriptionZhTw: species.descriptionZhTw ?? "",
    spottingTipsEn: species.spottingTipsEn ?? "",
    spottingTipsJa: species.spottingTipsJa ?? "",
    spottingTipsZhTw: species.spottingTipsZhTw ?? "",
    prevalence: { ...species.prevalence },
  };
}

export type SpeciesUpdatePatch = {
  comNameEn?: string;
  comNameJa?: string;
  comNameZhTw?: string;
  habitat?: SpeciesHabitat;
  zooGarden?: ZooGarden | null;
  zooAreaEn?: string;
  zooAreaJa?: string;
  zooAreaZhTw?: string;
  zooUrl?: string;
  flightless?: boolean;
  descriptionEn?: string;
  descriptionJa?: string;
  descriptionZhTw?: string;
  spottingTipsEn?: string;
  spottingTipsJa?: string;
  spottingTipsZhTw?: string;
  prevalence?: Partial<Record<Season, number>>;
};

/**
 * Compute only fields that actually changed from `species` so saving never
 * falsely marks untouched (including undefined) fields as curated.
 */
export function buildSpeciesUpdatePatch(
  species: AdminSpecies,
  draft: SpeciesEditDraft,
): { patch: SpeciesUpdatePatch; hasChanges: boolean } {
  const patch: SpeciesUpdatePatch = {};
  let hasChanges = false;

  if (draft.comNameEn !== species.comNameEn) {
    patch.comNameEn = draft.comNameEn;
    hasChanges = true;
  }
  if (draft.comNameJa !== species.comNameJa) {
    patch.comNameJa = draft.comNameJa;
    hasChanges = true;
  }
  if (draft.comNameZhTw !== species.comNameZhTw) {
    patch.comNameZhTw = draft.comNameZhTw;
    hasChanges = true;
  }
  if (draft.habitat !== species.habitat) {
    patch.habitat = draft.habitat;
    hasChanges = true;
  }
  const existingGarden = species.zooGarden ?? "";
  if (draft.zooGarden !== existingGarden) {
    patch.zooGarden = draft.zooGarden === "" ? null : draft.zooGarden;
    hasChanges = true;
  }
  const zooTextKeys = [
    "zooAreaEn",
    "zooAreaJa",
    "zooAreaZhTw",
    "zooUrl",
  ] as const;
  for (const key of zooTextKeys) {
    const existing = species[key] ?? "";
    if (draft[key] !== existing) {
      patch[key] = draft[key];
      hasChanges = true;
    }
  }
  if (draft.flightless !== species.flightless) {
    patch.flightless = draft.flightless;
    hasChanges = true;
  }

  const copyKeys = [
    "descriptionEn",
    "descriptionJa",
    "descriptionZhTw",
    "spottingTipsEn",
    "spottingTipsJa",
    "spottingTipsZhTw",
  ] as const;

  for (const key of copyKeys) {
    const existing = species[key] ?? "";
    if (draft[key] !== existing) {
      patch[key] = draft[key];
      hasChanges = true;
    }
  }

  const prevalencePatch: Partial<Record<Season, number>> = {};
  let hasPrevChanges = false;
  for (const season of SEASONS) {
    if (draft.prevalence[season] !== species.prevalence[season]) {
      prevalencePatch[season] = draft.prevalence[season];
      hasPrevChanges = true;
    }
  }
  if (hasPrevChanges) {
    patch.prevalence = prevalencePatch;
    hasChanges = true;
  }

  return { patch, hasChanges };
}
