import { v } from "convex/values";

export const habitatValidator = v.union(v.literal("wild"), v.literal("zoo"));

export const zooGardenValidator = v.union(
  v.literal("east"),
  v.literal("west"),
);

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
