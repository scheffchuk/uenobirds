import { v } from "convex/values";

export const habitatValidator = v.union(v.literal("wild"), v.literal("zoo"));

export const zooGardenValidator = v.union(
  v.literal("east"),
  v.literal("west"),
);

/** Optional zoo exhibit area + link fields shared across schema, seed, and query validators. */
export const zooExhibitMetadataValidator = v.object({
  zooGarden: v.optional(zooGardenValidator),
  zooAreaEn: v.optional(v.string()),
  zooAreaJa: v.optional(v.string()),
  zooAreaZhTw: v.optional(v.string()),
  zooUrl: v.optional(v.string()),
});

/** Habitat + zoo exhibit + flightless fields stored on `species` (all optional for legacy docs). */
export const storedHabitatFieldsValidator = zooExhibitMetadataValidator.extend({
  habitat: v.optional(habitatValidator),
  flightless: v.optional(v.boolean()),
});

/** Public habitat + zoo exhibit fields returned by queries (habitat always resolved). */
export const publicHabitatFieldsValidator = zooExhibitMetadataValidator.extend({
  habitat: habitatValidator,
  flightless: v.optional(v.boolean()),
});

export type SpeciesHabitat = "wild" | "zoo";

export type ZooGarden = "east" | "west";

export type ZooExhibitFields = {
  habitat?: SpeciesHabitat;
  zooGarden?: ZooGarden;
  zooAreaEn?: string;
  zooAreaJa?: string;
  zooAreaZhTw?: string;
  zooUrl?: string;
  flightless?: boolean;
};

/** Legacy species documents without a `habitat` field are wild park birds. */
export function resolveHabitat(habitat?: SpeciesHabitat): SpeciesHabitat {
  return habitat ?? "wild";
}

export function isZooSpecies(species: { habitat?: SpeciesHabitat }): boolean {
  return resolveHabitat(species.habitat) === "zoo";
}

export function isFlightlessSpecies(species: {
  flightless?: boolean;
}): boolean {
  return Boolean(species.flightless);
}

/** Project normalized public habitat and optional zoo exhibit metadata from a species row. */
export function projectPublicHabitatFields(sp: ZooExhibitFields) {
  return {
    habitat: resolveHabitat(sp.habitat),
    ...(sp.zooGarden ? { zooGarden: sp.zooGarden } : {}),
    ...(sp.zooAreaEn ? { zooAreaEn: sp.zooAreaEn } : {}),
    ...(sp.zooAreaJa ? { zooAreaJa: sp.zooAreaJa } : {}),
    ...(sp.zooAreaZhTw ? { zooAreaZhTw: sp.zooAreaZhTw } : {}),
    ...(sp.zooUrl ? { zooUrl: sp.zooUrl } : {}),
    ...(isFlightlessSpecies(sp) ? { flightless: true } : {}),
  };
}
