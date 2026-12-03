import { describe, expect, it } from "vitest";
import {
  planAdminCreateSpecies,
  planAdminMetadataEdit,
  planAdminNameEdit,
  planAdminPrevalenceEdit,
  planAdminSetListed,
} from "./curation";

describe("planAdminCreateSpecies", () => {
  it("derives slug once, lists wild species, and marks name fields curated", () => {
    const planned = planAdminCreateSpecies({
      sciName: "Passer montanus",
      comNameEn: "Eurasian Tree Sparrow",
      comNameJa: "スズメ",
      comNameZhTw: "麻雀",
      prevalence: { winter: 80, spring: 70, summer: 60, autumn: 75 },
    });

    expect(planned).toEqual({
      species: {
        sciName: "Passer montanus",
        comNameEn: "Eurasian Tree Sparrow",
        comNameJa: "スズメ",
        comNameZhTw: "麻雀",
        habitat: "wild",
        slug: "passer-montanus",
        listed: true,
        curatedFields: [
          "sciName",
          "comNameEn",
          "comNameJa",
          "comNameZhTw",
          "habitat",
        ],
        illustrationStatus: "queued",
      },
      prevalence: [
        { season: "winter", value: 80, curated: true },
        { season: "spring", value: 70, curated: true },
        { season: "summer", value: 60, curated: true },
        { season: "autumn", value: 75, curated: true },
      ],
    });
  });

  it("creates zoo species unlisted by default with zoo metadata and no prevalence rows", () => {
    const planned = planAdminCreateSpecies({
      sciName: "Balaeniceps rex",
      comNameEn: "Shoebill",
      comNameJa: "ハシビロコウ",
      comNameZhTw: "鯨頭鸛",
      habitat: "zoo",
      zooGarden: "west",
      zooAreaEn: "Shoebill Exhibit",
      zooAreaJa: "ハシビロコウ舎",
      zooAreaZhTw: "鯨頭鸛區",
      zooUrl: "https://www.tokyo-zoo.net/zoo/ueno/",
      flightless: false,
      prevalence: { winter: 0, spring: 0, summer: 0, autumn: 0 },
    });

    expect(planned).toEqual({
      species: {
        sciName: "Balaeniceps rex",
        comNameEn: "Shoebill",
        comNameJa: "ハシビロコウ",
        comNameZhTw: "鯨頭鸛",
        habitat: "zoo",
        zooGarden: "west",
        zooAreaEn: "Shoebill Exhibit",
        zooAreaJa: "ハシビロコウ舎",
        zooAreaZhTw: "鯨頭鸛區",
        zooUrl: "https://www.tokyo-zoo.net/zoo/ueno/",
        flightless: false,
        slug: "balaeniceps-rex",
        listed: false,
        curatedFields: [
          "sciName",
          "comNameEn",
          "comNameJa",
          "comNameZhTw",
          "habitat",
          "zooGarden",
          "zooAreaEn",
          "zooAreaJa",
          "zooAreaZhTw",
          "zooUrl",
          "flightless",
        ],
        illustrationStatus: "queued",
      },
      prevalence: [],
    });
  });
});

describe("planAdminMetadataEdit", () => {
  it("patches changed habitat, zoo metadata, and flightless while recording curatedFields", () => {
    const planned = planAdminMetadataEdit({
      existing: {
        habitat: "wild",
        curatedFields: ["comNameEn"],
      },
      patch: {
        habitat: "zoo",
        zooGarden: "west",
        zooAreaEn: "Penguin Pool",
        zooUrl: "https://www.tokyo-zoo.net/zoo/ueno/",
        flightless: true,
      },
    });

    expect(planned).toEqual({
      speciesPatch: {
        habitat: "zoo",
        zooGarden: "west",
        zooAreaEn: "Penguin Pool",
        zooUrl: "https://www.tokyo-zoo.net/zoo/ueno/",
        flightless: true,
        curatedFields: [
          "comNameEn",
          "habitat",
          "zooGarden",
          "zooAreaEn",
          "zooUrl",
          "flightless",
        ],
      },
    });
  });

  it("clears optional zoo fields when set to null or blank string", () => {
    const planned = planAdminMetadataEdit({
      existing: {
        habitat: "zoo",
        zooGarden: "east",
        zooAreaEn: "Bird House",
        zooUrl: "https://www.tokyo-zoo.net/zoo/ueno/",
        curatedFields: [],
      },
      patch: {
        zooGarden: null,
        zooAreaEn: "   ",
        zooUrl: "",
      },
    });

    expect(planned.speciesPatch).toEqual({
      zooGarden: undefined,
      zooAreaEn: undefined,
      zooUrl: undefined,
      curatedFields: ["zooGarden", "zooAreaEn", "zooUrl"],
    });
  });

  it("no-ops when metadata values are unchanged", () => {
    const planned = planAdminMetadataEdit({
      existing: {
        habitat: "zoo",
        zooGarden: "east",
        zooAreaEn: "Bird House",
        flightless: false,
        curatedFields: [],
      },
      patch: {
        habitat: "zoo",
        zooGarden: "east",
        zooAreaEn: "Bird House",
        flightless: false,
      },
    });

    expect(planned.speciesPatch).toEqual({});
  });
});

describe("planAdminNameEdit", () => {
  it("patches changed names and appends them to curatedFields without touching slug", () => {
    const planned = planAdminNameEdit({
      existing: {
        comNameEn: "Old EN",
        comNameJa: "旧",
        comNameZhTw: "舊",
        curatedFields: ["comNameJa"],
      },
      patch: {
        comNameEn: "New EN",
        comNameZhTw: "新",
      },
    });

    expect(planned).toEqual({
      speciesPatch: {
        comNameEn: "New EN",
        comNameZhTw: "新",
        curatedFields: ["comNameJa", "comNameEn", "comNameZhTw"],
      },
    });
  });

  it("no-ops when values are unchanged", () => {
    const planned = planAdminNameEdit({
      existing: {
        comNameEn: "Same",
        comNameJa: "同じ",
        comNameZhTw: "相同",
        curatedFields: [],
      },
      patch: { comNameEn: "Same" },
    });
    expect(planned.speciesPatch).toEqual({});
  });
});

describe("planAdminPrevalenceEdit", () => {
  it("only upserts seasons whose value changed", () => {
    expect(
      planAdminPrevalenceEdit({
        existing: {
          winter: 10,
          spring: 20,
          summer: 30,
          autumn: 40,
        },
        patch: {
          winter: 10,
          summer: 55,
        },
      }),
    ).toEqual([{ season: "summer", value: 55, curated: true }]);
  });

  it("writes all provided seasons when no existing baseline", () => {
    expect(
      planAdminPrevalenceEdit({
        existing: null,
        patch: { winter: 10, summer: 55 },
      }),
    ).toEqual([
      { season: "winter", value: 10, curated: true },
      { season: "summer", value: 55, curated: true },
    ]);
  });
});

describe("planAdminSetListed", () => {
  it("only returns the listed flag", () => {
    expect(planAdminSetListed(false)).toEqual({ listed: false });
    expect(planAdminSetListed(true)).toEqual({ listed: true });
  });
});
