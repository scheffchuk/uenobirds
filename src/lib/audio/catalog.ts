import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { GuideSpeciesForAudio } from "./types";

function projectAudioSpecies(
  list: readonly GuideSpeciesForAudio[],
): GuideSpeciesForAudio[] {
  return list.map(({ slug, sciName, comNameEn, comNameJa, comNameZhTw }) => ({
    slug,
    sciName,
    comNameEn,
    comNameJa,
    comNameZhTw,
  }));
}

/**
 * Merge wild and Ueno Zoo Guide species lists for audio/reference enrichment.
 * Wild takes precedence when a Slug appears in both.
 */
export function mergeGuideSpeciesForAudio(
  wild: readonly GuideSpeciesForAudio[],
  zoo: readonly GuideSpeciesForAudio[],
): GuideSpeciesForAudio[] {
  const out: GuideSpeciesForAudio[] = [];
  const seen = new Set<string>();

  for (const sp of projectAudioSpecies(wild)) {
    if (seen.has(sp.slug)) continue;
    seen.add(sp.slug);
    out.push(sp);
  }
  for (const sp of projectAudioSpecies(zoo)) {
    if (seen.has(sp.slug)) continue;
    seen.add(sp.slug);
    out.push(sp);
  }

  return out;
}

/** Load wild `data/guide-species.json` + optional `data/zoo-species.json` deduplicated with wild precedence. */
export function loadAllGuideSpeciesForAudio(
  root: string,
): GuideSpeciesForAudio[] {
  const wild = JSON.parse(
    readFileSync(resolve(root, "data/guide-species.json"), "utf8"),
  ) as GuideSpeciesForAudio[];
  const zooPath = resolve(root, "data/zoo-species.json");
  const zoo = existsSync(zooPath)
    ? (JSON.parse(readFileSync(zooPath, "utf8")) as GuideSpeciesForAudio[])
    : [];

  return mergeGuideSpeciesForAudio(wild, zoo);
}
