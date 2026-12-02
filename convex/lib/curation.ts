import { COPY_FIELDS, type CopyField } from "./copyPlan";
import {
  resolveHabitat,
  type SpeciesHabitat,
  type ZooGarden,
} from "./habitat";
import { slugFromSciName } from "./slug";
import { SEASONS, type Season, type SeasonalPrevalence } from "./seedPlan";

export type { Season, SeasonalPrevalence };

const NAME_FIELDS = ["comNameEn", "comNameJa", "comNameZhTw"] as const;

export type NameField = (typeof NAME_FIELDS)[number];

const OPTIONAL_ZOO_STRING_FIELDS = [
  "zooAreaEn",
  "zooAreaJa",
  "zooAreaZhTw",
  "zooUrl",
] as const;

type OptionalZooStringField = (typeof OPTIONAL_ZOO_STRING_FIELDS)[number];

function normalizeOptionalText(value: string | undefined): string | undefined {
  if (value === undefined) return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

export type AdminCreateInput = {
  sciName: string;
  comNameEn: string;
  comNameJa: string;
  comNameZhTw: string;
  habitat?: SpeciesHabitat;
  zooGarden?: ZooGarden;
  zooAreaEn?: string;
  zooAreaJa?: string;
  zooAreaZhTw?: string;
  zooUrl?: string;
  flightless?: boolean;
  listed?: boolean;
  prevalence: SeasonalPrevalence;
};

export type AdminCreatePlan = {
  species: {
    sciName: string;
    comNameEn: string;
    comNameJa: string;
    comNameZhTw: string;
    habitat: SpeciesHabitat;
    zooGarden?: ZooGarden;
    zooAreaEn?: string;
    zooAreaJa?: string;
    zooAreaZhTw?: string;
    zooUrl?: string;
    flightless?: boolean;
    slug: string;
    listed: boolean;
    curatedFields: string[];
    illustrationStatus: "queued";
  };
  prevalence: Array<{ season: Season; value: number; curated: true }>;
};

/** New Guide species: Slug from sciName once; all editable fields curated. */
export function planAdminCreateSpecies(
  input: AdminCreateInput,
): AdminCreatePlan {
  const habitat = resolveHabitat(input.habitat);
  const listed = input.listed ?? habitat === "wild";
  const curatedFields = [
    "sciName",
    "comNameEn",
    "comNameJa",
    "comNameZhTw",
    "habitat",
  ];

  const species: AdminCreatePlan["species"] = {
    sciName: input.sciName,
    comNameEn: input.comNameEn,
    comNameJa: input.comNameJa,
    comNameZhTw: input.comNameZhTw,
    habitat,
    slug: slugFromSciName(input.sciName),
    listed,
    curatedFields,
    illustrationStatus: "queued",
  };

  if (input.zooGarden !== undefined) {
    species.zooGarden = input.zooGarden;
    curatedFields.push("zooGarden");
  }
  for (const field of OPTIONAL_ZOO_STRING_FIELDS) {
    const normalized = normalizeOptionalText(input[field]);
    if (normalized !== undefined) {
      species[field] = normalized;
      curatedFields.push(field);
    }
  }
  if (input.flightless !== undefined) {
    species.flightless = input.flightless;
    curatedFields.push("flightless");
  }

  return {
    species,
    prevalence:
      habitat === "wild"
        ? SEASONS.map((season) => ({
            season,
            value: input.prevalence[season],
            curated: true as const,
          }))
        : [],
  };
}

export type AdminNameEditInput = {
  existing: {
    comNameEn: string;
    comNameJa: string;
    comNameZhTw: string;
    curatedFields: string[];
  };
  patch: Partial<Record<NameField, string>>;
};

export type AdminNameEditPlan = {
  speciesPatch: Partial<{
    comNameEn: string;
    comNameJa: string;
    comNameZhTw: string;
    curatedFields: string[];
  }>;
};

function planCuratedStringEdit<Field extends string>(args: {
  fields: readonly Field[];
  existing: { curatedFields: string[] } & Partial<
    Record<Field, string | undefined>
  >;
  patch: Partial<Record<Field, string>>;
}): {
  speciesPatch: Partial<Record<Field, string>> & { curatedFields?: string[] };
} {
  const curated = new Set(args.existing.curatedFields);
  const fieldPatch: Partial<Record<Field, string>> = {};
  let touched = false;

  for (const field of args.fields) {
    const next = args.patch[field];
    if (next === undefined || next === args.existing[field]) continue;
    fieldPatch[field] = next;
    curated.add(field);
    touched = true;
  }

  if (!touched) return { speciesPatch: {} };

  return { speciesPatch: { ...fieldPatch, curatedFields: [...curated] } };
}

/** Hand-edit common names; append changed field names to curatedFields. */
export function planAdminNameEdit(
  args: AdminNameEditInput,
): AdminNameEditPlan {
  return planCuratedStringEdit({
    fields: NAME_FIELDS,
    existing: args.existing,
    patch: args.patch,
  });
}

/** Hand-edit Prevalence; only changed seasons become curated. */
export function planAdminPrevalenceEdit(args: {
  existing: SeasonalPrevalence | null;
  patch: Partial<Record<Season, number>>;
}): Array<{ season: Season; value: number; curated: true }> {
  const out: Array<{ season: Season; value: number; curated: true }> = [];
  for (const season of SEASONS) {
    const value = args.patch[season];
    if (value === undefined) continue;
    if (args.existing && args.existing[season] === value) continue;
    out.push({ season, value, curated: true });
  }
  return out;
}

/** Soft-hide / restore via Listed only. */
export function planAdminSetListed(listed: boolean): { listed: boolean } {
  return { listed };
}

export type AdminCopyEditInput = {
  existing: {
    curatedFields: string[];
  } & Partial<Record<CopyField, string | undefined>>;
  patch: Partial<Record<CopyField, string>>;
};

export type AdminCopyEditPlan = {
  speciesPatch: Partial<Record<CopyField, string>> & {
    curatedFields?: string[];
  };
};

/** Hand-edit description / spotting tips; append changed fields to curatedFields. */
export function planAdminCopyEdit(
  args: AdminCopyEditInput,
): AdminCopyEditPlan {
  return planCuratedStringEdit({
    fields: COPY_FIELDS,
    existing: args.existing,
    patch: args.patch,
  });
}

export type AdminMetadataEditInput = {
  existing: {
    habitat?: SpeciesHabitat;
    zooGarden?: ZooGarden;
    zooAreaEn?: string;
    zooAreaJa?: string;
    zooAreaZhTw?: string;
    zooUrl?: string;
    flightless?: boolean;
    curatedFields: string[];
  };
  patch: {
    habitat?: SpeciesHabitat;
    zooGarden?: ZooGarden | null;
    zooAreaEn?: string;
    zooAreaJa?: string;
    zooAreaZhTw?: string;
    zooUrl?: string;
    flightless?: boolean;
  };
};

export type AdminMetadataEditPlan = {
  speciesPatch: {
    habitat?: SpeciesHabitat;
    zooGarden?: ZooGarden | undefined;
    zooAreaEn?: string | undefined;
    zooAreaJa?: string | undefined;
    zooAreaZhTw?: string | undefined;
    zooUrl?: string | undefined;
    flightless?: boolean;
    curatedFields?: string[];
  };
};

/** Hand-edit habitat, Zoo exhibit fields, or flightless flag with curatedFields tracking. */
export function planAdminMetadataEdit(
  args: AdminMetadataEditInput,
): AdminMetadataEditPlan {
  const curated = new Set(args.existing.curatedFields);
  const speciesPatch: AdminMetadataEditPlan["speciesPatch"] = {};
  let touched = false;

  if (args.patch.habitat !== undefined) {
    const currentHabitat = resolveHabitat(args.existing.habitat);
    if (args.patch.habitat !== currentHabitat) {
      speciesPatch.habitat = args.patch.habitat;
      curated.add("habitat");
      touched = true;
    }
  }

  if (args.patch.zooGarden !== undefined) {
    const nextGarden =
      args.patch.zooGarden === null ? undefined : args.patch.zooGarden;
    if (nextGarden !== args.existing.zooGarden) {
      speciesPatch.zooGarden = nextGarden;
      curated.add("zooGarden");
      touched = true;
    }
  }

  for (const field of OPTIONAL_ZOO_STRING_FIELDS) {
    const raw = args.patch[field];
    if (raw === undefined) continue;
    const next = normalizeOptionalText(raw);
    const current = normalizeOptionalText(args.existing[field]);
    if (next !== current) {
      speciesPatch[field as OptionalZooStringField] = next;
      curated.add(field);
      touched = true;
    }
  }

  if (args.patch.flightless !== undefined) {
    const currentFlightless = Boolean(args.existing.flightless);
    if (args.patch.flightless !== currentFlightless) {
      speciesPatch.flightless = args.patch.flightless;
      curated.add("flightless");
      touched = true;
    }
  }

  if (!touched) return { speciesPatch: {} };

  return {
    speciesPatch: {
      ...speciesPatch,
      curatedFields: [...curated],
    },
  };
}
