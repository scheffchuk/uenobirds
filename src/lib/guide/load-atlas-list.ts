import { cacheLife, cacheTag } from "next/cache";
import { fetchQuery } from "convex/nextjs";
import { api } from "../../../convex/_generated/api";
import { GUIDE_SPECIES_TAG } from "./cache-tags";

/**
 * Cached Atlas list payload for Listed Guide species.
 * Long-lived; invalidated by Convex public-content mutations.
 * Season is chosen on the server from `?season=` after proxy canonicalize.
 */
export async function loadAtlasList() {
  "use cache: remote";
  cacheLife("max");
  cacheTag(GUIDE_SPECIES_TAG);
  return await fetchQuery(api.species.listAtlas);
}
