import { describe, expect, it } from "vitest";
import { projectAtlasCatalog, selectCatalogSpecies } from "./catalog";
import type { AtlasListSource } from "./select";

const FIXTURE_SPECIES: AtlasListSource[] = [
  {
    slug: "parus-cinereus",
    sciName: "Parus cinereus",
    comNameEn: "Asian Tit",
    comNameJa: "シジュウカラ",
    comNameZhTw: "蒼背山雀",
    habitat: "wild",
    listed: true,
    prevalence: { winter: 80, spring: 60, summer: 0, autumn: 50 },
    imageUrl: "https://images.example/tit.png",
  },
  {
    slug: "balaeniceps-rex",
    sciName: "Balaeniceps rex",
    comNameEn: "Shoebill",
    comNameJa: "ハシビロコウ",
    comNameZhTw: "鯨頭鸛",
    habitat: "zoo",
    zooGarden: "west",
    zooAreaEn: "Shoebill Exhibit",
    zooAreaJa: "ハシビロコウ舎",
    zooAreaZhTw: "鯨頭鸛展區",
    listed: true,
    prevalence: { winter: 0, spring: 0, summer: 0, autumn: 0 },
    imageUrl: "https://images.example/shoebill.png",
  },
  {
    slug: "unlisted-bird",
    sciName: "Unlisted avis",
    comNameEn: "Unlisted Bird",
    comNameJa: "非公開鳥",
    comNameZhTw: "未公開鳥",
    habitat: "wild",
    listed: false,
    prevalence: { winter: 100, spring: 100, summer: 100, autumn: 100 },
  },
];

describe("projectAtlasCatalog & selectCatalogSpecies", () => {
  it("projects listed species for the active locale and computes peak prevalence", () => {
    const ja = projectAtlasCatalog(FIXTURE_SPECIES, "ja");
    expect(ja).toHaveLength(2);
    expect(ja[0]).toMatchObject({
      slug: "parus-cinereus",
      displayName: "シジュウカラ",
      habitat: "wild",
      peakPrevalence: 80,
    });
    expect(ja[1]).toMatchObject({
      slug: "balaeniceps-rex",
      displayName: "ハシビロコウ",
      habitat: "zoo",
      zooGarden: "west",
      zooAreaLabel: "ハシビロコウ舎",
      peakPrevalence: 0,
    });
  });

  it("filters by place and season in-memory with zoo birds year-round", () => {
    const en = projectAtlasCatalog(FIXTURE_SPECIES, "en");

    expect(
      selectCatalogSpecies(en, "winter", "all").map((s) => s.slug),
    ).toEqual(["parus-cinereus", "balaeniceps-rex"]);
    expect(
      selectCatalogSpecies(en, "summer", "all").map((s) => s.slug),
    ).toEqual(["balaeniceps-rex"]);
    expect(
      selectCatalogSpecies(en, "winter", "wild").map((s) => s.slug),
    ).toEqual(["parus-cinereus"]);
    expect(
      selectCatalogSpecies(en, "summer", "wild").map((s) => s.slug),
    ).toEqual([]);
    expect(
      selectCatalogSpecies(en, "summer", "zoo").map((s) => s.slug),
    ).toEqual(["balaeniceps-rex"]);
  });
});
