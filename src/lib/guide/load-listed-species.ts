import { cacheLife, cacheTag } from "next/cache";
import { fetchQuery } from "convex/nextjs";
import { api } from "../../../convex/_generated/api";
import { GUIDE_SPECIES_TAG, speciesCacheTag } from "./cache-tags";
import { findBrowserFixtureSpecies } from "@/lib/fixtures/browser-species";

/**
 * Cached Atlas detail payload for a Listed Guide species Slug.
 * Long-lived; invalidated by Convex public-content mutations.
 */
export async function loadListedSpecies(slug: string) {
  "use cache: remote";
  cacheLife("max");
  cacheTag(GUIDE_SPECIES_TAG, speciesCacheTag(slug));
  const fixture = findBrowserFixtureSpecies(slug);
  if (fixture) return fixture;
  return await fetchQuery(api.species.getSpecies, { slug });
}
