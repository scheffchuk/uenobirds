import type { AppLocale } from "@/i18n/routing";
import type { SpeciesHabitat, ZooGarden } from "@/lib/guide/types";
import { resolveHabitat } from "../../../convex/lib/habitat";

export type AtlasSortKey = "prevalence" | "alpha" | "peak" | "area";

export type SortableAtlasItem = {
  slug: string;
  displayName: string;
  habitat?: SpeciesHabitat;
  zooGarden?: ZooGarden;
  zooAreaLabel?: string;
  prevalence: number;
  peakPrevalence: number;
};

const COLLATORS = new Map<string, Intl.Collator>();

function collatorFor(locale: AppLocale): Intl.Collator {
  const tag =
    locale === "ja" ? "ja-JP" : locale === "zh-tw" ? "zh-Hant-TW" : "en-US";
  let collator = COLLATORS.get(tag);
  if (!collator) {
    collator = new Intl.Collator(tag, { sensitivity: "base" });
    COLLATORS.set(tag, collator);
  }
  return collator;
}

function gardenRank(garden?: ZooGarden): number {
  if (garden === "east") return 0;
  if (garden === "west") return 1;
  return 2;
}

/**
 * Deterministic sort for Atlas list items across EN, JA, and ZH-TW Locales.
 * In prevalence/peak modes, wild species rank first by Prevalence and Ueno Zoo
 * species follow alphabetically. In area mode, zoo species group by East Garden,
 * West Garden, exhibit area label, then name.
 */
export function sortAtlasItems<T extends SortableAtlasItem>(
  items: readonly T[],
  sortBy: AtlasSortKey,
  locale: AppLocale,
): T[] {
  const collator = collatorFor(locale);
  const compareNames = (a: T, b: T) =>
    collator.compare(a.displayName, b.displayName) ||
    a.slug.localeCompare(b.slug);

  const copy = [...items];

  copy.sort((a, b) => {
    if (sortBy === "alpha") {
      return compareNames(a, b);
    }

    if (sortBy === "area") {
      const gardenDiff = gardenRank(a.zooGarden) - gardenRank(b.zooGarden);
      if (gardenDiff !== 0) return gardenDiff;
      const aArea = a.zooAreaLabel?.trim() ?? "";
      const bArea = b.zooAreaLabel?.trim() ?? "";
      if (Boolean(aArea) !== Boolean(bArea)) {
        return aArea ? -1 : 1;
      }
      const areaDiff = collator.compare(aArea, bArea);
      if (areaDiff !== 0) return areaDiff;
      return compareNames(a, b);
    }

    const aHabitat = resolveHabitat(a.habitat);
    const bHabitat = resolveHabitat(b.habitat);
    if (aHabitat !== bHabitat) {
      return aHabitat === "wild" ? -1 : 1;
    }
    if (aHabitat === "zoo") {
      return compareNames(a, b);
    }

    if (sortBy === "peak") {
      return (
        b.peakPrevalence - a.peakPrevalence ||
        b.prevalence - a.prevalence ||
        compareNames(a, b)
      );
    }
    return (
      b.prevalence - a.prevalence ||
      b.peakPrevalence - a.peakPrevalence ||
      compareNames(a, b)
    );
  });

  return copy;
}
