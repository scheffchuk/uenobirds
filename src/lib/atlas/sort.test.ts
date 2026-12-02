import { describe, expect, it } from "vitest";
import { sortAtlasItems } from "./sort";

describe("Atlas sorting", () => {
  const items = [
    {
      slug: "anas-acuta",
      displayName: "Northern Pintail",
      prevalence: 40,
      peakPrevalence: 95,
    },
    {
      slug: "corvus-macrorhynchos",
      displayName: "Large-billed Crow",
      prevalence: 85,
      peakPrevalence: 88,
    },
    {
      slug: "ardea-cinerea",
      displayName: "Grey Heron",
      prevalence: 60,
      peakPrevalence: 60,
    },
  ];

  it("sorts by current Season Prevalence descending by default", () => {
    expect(
      sortAtlasItems(items, "prevalence", "en").map((i) => i.slug),
    ).toEqual(["corvus-macrorhynchos", "ardea-cinerea", "anas-acuta"]);
  });

  it("sorts alphabetically in EN, JA, and ZH-TW Locales", () => {
    expect(sortAtlasItems(items, "alpha", "en").map((i) => i.slug)).toEqual([
      "ardea-cinerea",
      "corvus-macrorhynchos",
      "anas-acuta",
    ]);

    const jaItems = [
      { slug: "crow", displayName: "ハシブトガラス", prevalence: 80, peakPrevalence: 80 },
      { slug: "heron", displayName: "アオサギ", prevalence: 60, peakPrevalence: 60 },
      { slug: "pintail", displayName: "オナガガモ", prevalence: 40, peakPrevalence: 90 },
    ];
    expect(sortAtlasItems(jaItems, "alpha", "ja").map((i) => i.slug)).toEqual([
      "heron",
      "pintail",
      "crow",
    ]);

    const zhItems = [
      { slug: "crow", displayName: "巨嘴鴉", prevalence: 80, peakPrevalence: 80 },
      { slug: "heron", displayName: "蒼鷺", prevalence: 60, peakPrevalence: 60 },
      { slug: "sparrow", displayName: "麻雀", prevalence: 70, peakPrevalence: 70 },
    ];
    const zhSorted = sortAtlasItems(zhItems, "alpha", "zh-tw");
    expect(zhSorted).toHaveLength(3);
    expect(zhSorted).toEqual(sortAtlasItems(zhItems, "alpha", "zh-tw"));
  });

  it("sorts by all-year peak Prevalence descending", () => {
    expect(sortAtlasItems(items, "peak", "en").map((i) => i.slug)).toEqual([
      "anas-acuta",
      "corvus-macrorhynchos",
      "ardea-cinerea",
    ]);
  });

  it("ranks wild birds before alphabetical zoo birds in prevalence/peak sort, and interleaves in alpha sort", () => {
    const mixed = [
      {
        slug: "balaeniceps-rex",
        displayName: "Shoebill",
        habitat: "zoo" as const,
        zooGarden: "west" as const,
        zooAreaLabel: "Shoebill Exhibit",
        prevalence: 0,
        peakPrevalence: 0,
      },
      {
        slug: "spheniscus-humboldti",
        displayName: "Humboldt Penguin",
        habitat: "zoo" as const,
        zooGarden: "west" as const,
        zooAreaLabel: "Penguin Pool",
        prevalence: 0,
        peakPrevalence: 0,
      },
      {
        slug: "anas-acuta",
        displayName: "Northern Pintail",
        habitat: "wild" as const,
        prevalence: 40,
        peakPrevalence: 95,
      },
      {
        slug: "ardea-cinerea",
        displayName: "Grey Heron",
        habitat: "wild" as const,
        prevalence: 60,
        peakPrevalence: 60,
      },
    ];

    expect(
      sortAtlasItems(mixed, "prevalence", "en").map((i) => i.slug),
    ).toEqual([
      "ardea-cinerea",
      "anas-acuta",
      "spheniscus-humboldti",
      "balaeniceps-rex",
    ]);

    expect(sortAtlasItems(mixed, "alpha", "en").map((i) => i.slug)).toEqual([
      "ardea-cinerea",
      "spheniscus-humboldti",
      "anas-acuta",
      "balaeniceps-rex",
    ]);
  });

  it("sorts zoo birds by garden (East then West then unspecified), area label, and name", () => {
    const zooItems = [
      {
        slug: "shoebill",
        displayName: "Shoebill",
        habitat: "zoo" as const,
        zooGarden: "west" as const,
        zooAreaLabel: "Shoebill Exhibit",
        prevalence: 0,
        peakPrevalence: 0,
      },
      {
        slug: "penguin",
        displayName: "Humboldt Penguin",
        habitat: "zoo" as const,
        zooGarden: "west" as const,
        zooAreaLabel: "Penguin Pool",
        prevalence: 0,
        peakPrevalence: 0,
      },
      {
        slug: "owl",
        displayName: "Snowy Owl",
        habitat: "zoo" as const,
        zooGarden: "east" as const,
        zooAreaLabel: "Birds of Prey",
        prevalence: 0,
        peakPrevalence: 0,
      },
      {
        slug: "hornbill",
        displayName: "Great Hornbill",
        habitat: "zoo" as const,
        zooGarden: "east" as const,
        zooAreaLabel: "Bird House",
        prevalence: 0,
        peakPrevalence: 0,
      },
      {
        slug: "unknown-area",
        displayName: "African Grey Parrot",
        habitat: "zoo" as const,
        prevalence: 0,
        peakPrevalence: 0,
      },
    ];

    expect(sortAtlasItems(zooItems, "area", "en").map((i) => i.slug)).toEqual([
      "hornbill",
      "owl",
      "penguin",
      "shoebill",
      "unknown-area",
    ]);
  });
});
