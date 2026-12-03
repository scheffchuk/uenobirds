import {
  resolveHabitat,
  type SpeciesHabitat,
  type ZooGarden,
} from "./habitat";

export type ZooSpeciesSeed = {
  sciName: string;
  comNameEn: string;
  comNameJa: string;
  comNameZhTw: string;
  slug: string;
  zooGarden?: ZooGarden;
  zooAreaEn?: string;
  zooAreaJa?: string;
  zooAreaZhTw?: string;
  zooUrl?: string;
  flightless: boolean;
};

export type ExistingZooCandidate = {
  slug: string;
  habitat?: SpeciesHabitat;
  listed: boolean;
  curatedFields: string[];
  sciName: string;
  comNameEn: string;
  comNameJa: string;
  comNameZhTw: string;
  zooGarden?: ZooGarden;
  zooAreaEn?: string;
  zooAreaJa?: string;
  zooAreaZhTw?: string;
  zooUrl?: string;
  flightless?: boolean;
};

export type ZooSpeciesUpsertPlan = {
  touchListed: false;
  skipReason?: "wild-precedence";
  insert:
    | (ZooSpeciesSeed & {
        habitat: "zoo";
        listed: false;
        illustrationStatus: "queued";
        curatedFields: [];
      })
    | null;
  speciesPatch: Partial<{
    sciName: string;
    comNameEn: string;
    comNameJa: string;
    comNameZhTw: string;
    zooGarden: ZooGarden | undefined;
    zooAreaEn: string | undefined;
    zooAreaJa: string | undefined;
    zooAreaZhTw: string | undefined;
    zooUrl: string | undefined;
    flightless: boolean;
  }>;
};

const SEEDED_TEXT_FIELDS = [
  "sciName",
  "comNameEn",
  "comNameJa",
  "comNameZhTw",
] as const;

const SEEDED_OPTIONAL_ZOO_TEXT_FIELDS = [
  "zooAreaEn",
  "zooAreaJa",
  "zooAreaZhTw",
  "zooUrl",
] as const;

/** Enforce Wild takes precedence: drop zoo entries whose Slug already belongs to wild Guide species. */
export function dedupeZooAgainstWild<T extends { slug: string }>(
  zooSpecies: readonly T[],
  wildSlugs: Iterable<string>,
): T[] {
  const wildSet = new Set(wildSlugs);
  const seen = new Set<string>();
  const out: T[] = [];
  for (const sp of zooSpecies) {
    if (wildSet.has(sp.slug) || seen.has(sp.slug)) continue;
    seen.add(sp.slug);
    out.push(sp);
  }
  return out;
}

/**
 * Pure zoo re-seed plan:
 * - New zoo species insert as `habitat: "zoo"`, `listed: false`, `illustrationStatus: "queued"`.
 * - Existing `wild` species are skipped (Wild takes precedence).
 * - Existing `zoo` species patch only non-curated changed fields; never flips `listed`.
 */
export function planZooSpeciesUpsert(args: {
  incoming: ZooSpeciesSeed;
  existing: ExistingZooCandidate | null;
}): ZooSpeciesUpsertPlan {
  const { incoming, existing } = args;

  if (!existing) {
    return {
      touchListed: false,
      insert: {
        ...incoming,
        habitat: "zoo",
        listed: false,
        illustrationStatus: "queued",
        curatedFields: [],
      },
      speciesPatch: {},
    };
  }

  if (resolveHabitat(existing.habitat) === "wild") {
    return {
      touchListed: false,
      skipReason: "wild-precedence",
      insert: null,
      speciesPatch: {},
    };
  }

  const curated = new Set(existing.curatedFields);
  const speciesPatch: ZooSpeciesUpsertPlan["speciesPatch"] = {};

  for (const field of SEEDED_TEXT_FIELDS) {
    if (curated.has(field)) continue;
    if (existing[field] !== incoming[field]) {
      speciesPatch[field] = incoming[field];
    }
  }

  if (!curated.has("zooGarden") && existing.zooGarden !== incoming.zooGarden) {
    speciesPatch.zooGarden = incoming.zooGarden;
  }

  for (const field of SEEDED_OPTIONAL_ZOO_TEXT_FIELDS) {
    if (curated.has(field)) continue;
    if (existing[field] !== incoming[field]) {
      speciesPatch[field] = incoming[field];
    }
  }

  if (
    !curated.has("flightless") &&
    Boolean(existing.flightless) !== incoming.flightless
  ) {
    speciesPatch.flightless = incoming.flightless;
  }

  return {
    touchListed: false,
    insert: null,
    speciesPatch,
  };
}
