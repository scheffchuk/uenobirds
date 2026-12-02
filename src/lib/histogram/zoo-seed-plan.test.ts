import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { slugFromSciName } from "../../../convex/lib/slug";
import {
  dedupeZooAgainstWild,
  planZooSpeciesUpsert,
  type ZooSpeciesSeed,
} from "../../../convex/lib/zooSeedPlan";

const SHOEBILL: ZooSpeciesSeed = {
  sciName: "Balaeniceps rex",
  comNameEn: "Shoebill",
  comNameJa: "ハシビロコウ",
  comNameZhTw: "鯨頭鸛",
  slug: "balaeniceps-rex",
  zooGarden: "west",
  zooAreaEn: "Birds of West Garden",
  zooAreaJa: "西園の鳥たち",
  zooAreaZhTw: "西園鳥類區",
  zooUrl: "https://www.tokyo-zoo.net/ueno/encyclopedia/shoebill/index.html",
  flightless: false,
};

describe("dedupeZooAgainstWild", () => {
  it("drops zoo candidates that overlap with wild Guide species", () => {
    const overlap: ZooSpeciesSeed = {
      ...SHOEBILL,
      sciName: "Phalacrocorax carbo",
      comNameEn: "Great Cormorant",
      slug: "phalacrocorax-carbo",
    };

    const filtered = dedupeZooAgainstWild(
      [SHOEBILL, overlap],
      ["phalacrocorax-carbo", "anas-platyrhynchos"],
    );

    expect(filtered.map((s) => s.slug)).toEqual(["balaeniceps-rex"]);
  });
});

describe("planZooSpeciesUpsert", () => {
  it("inserts new zoo species unlisted with habitat=zoo and queued artwork", () => {
    const plan = planZooSpeciesUpsert({
      incoming: SHOEBILL,
      existing: null,
    });

    expect(plan.skipReason).toBeUndefined();
    expect(plan.insert).toEqual({
      ...SHOEBILL,
      habitat: "zoo",
      listed: false,
      illustrationStatus: "queued",
      curatedFields: [],
    });
    expect(plan.speciesPatch).toEqual({});
  });

  it("skips existing wild species (wild takes precedence)", () => {
    const plan = planZooSpeciesUpsert({
      incoming: SHOEBILL,
      existing: {
        slug: SHOEBILL.slug,
        habitat: "wild",
        listed: true,
        curatedFields: [],
        sciName: SHOEBILL.sciName,
        comNameEn: SHOEBILL.comNameEn,
        comNameJa: SHOEBILL.comNameJa,
        comNameZhTw: SHOEBILL.comNameZhTw,
        flightless: false,
      },
    });

    expect(plan.skipReason).toBe("wild-precedence");
    expect(plan.insert).toBeNull();
    expect(plan.speciesPatch).toEqual({});
  });

  it("patches only non-curated changed zoo fields and never touches listed", () => {
    const plan = planZooSpeciesUpsert({
      incoming: {
        ...SHOEBILL,
        comNameEn: "Shoebill Stork",
        zooAreaEn: "West Garden Wetland",
        flightless: true,
      },
      existing: {
        slug: SHOEBILL.slug,
        habitat: "zoo",
        listed: true,
        curatedFields: ["comNameEn"],
        sciName: SHOEBILL.sciName,
        comNameEn: "Shoebill",
        comNameJa: SHOEBILL.comNameJa,
        comNameZhTw: SHOEBILL.comNameZhTw,
        zooGarden: SHOEBILL.zooGarden,
        zooAreaEn: SHOEBILL.zooAreaEn,
        zooAreaJa: SHOEBILL.zooAreaJa,
        zooAreaZhTw: SHOEBILL.zooAreaZhTw,
        zooUrl: SHOEBILL.zooUrl,
        flightless: false,
      },
    });

    expect(plan.insert).toBeNull();
    expect(plan.speciesPatch).toEqual({
      zooAreaEn: "West Garden Wetland",
      flightless: true,
    });
    expect("listed" in plan.speciesPatch).toBe(false);
    expect("comNameEn" in plan.speciesPatch).toBe(false);
  });
});

describe("data/zoo-species.json integrity", () => {
  it("contains valid, deduplicated Ueno Zoo species with zero overlap against wild Guide species", () => {
    const root = resolve(import.meta.dirname, "../../..");
    const wild = JSON.parse(
      readFileSync(resolve(root, "data/guide-species.json"), "utf8"),
    ) as Array<{ slug: string; sciName: string }>;
    const zoo = JSON.parse(
      readFileSync(resolve(root, "data/zoo-species.json"), "utf8"),
    ) as ZooSpeciesSeed[];

    expect(zoo.length).toBeGreaterThanOrEqual(30);

    const wildSlugs = new Set(wild.map((s) => s.slug));
    const seenZooSlugs = new Set<string>();

    for (const sp of zoo) {
      expect(sp.slug).toBe(slugFromSciName(sp.sciName));
      expect(seenZooSlugs.has(sp.slug)).toBe(false);
      seenZooSlugs.add(sp.slug);
      expect(wildSlugs.has(sp.slug)).toBe(false);
      expect(sp.comNameEn.trim().length).toBeGreaterThan(0);
      expect(sp.comNameJa.trim().length).toBeGreaterThan(0);
      expect(sp.comNameZhTw.trim().length).toBeGreaterThan(0);
      expect(typeof sp.flightless).toBe("boolean");
      if (sp.zooGarden !== undefined) {
        expect(["east", "west"]).toContain(sp.zooGarden);
      }
      if (sp.zooUrl !== undefined) {
        expect(sp.zooUrl).toMatch(/^https:\/\/www\.tokyo-zoo\.net\//);
      }
    }

    const penguin = zoo.find((s) => s.slug === "spheniscus-demersus");
    const emu = zoo.find((s) => s.slug === "dromaius-novaehollandiae");
    const shoebill = zoo.find((s) => s.slug === "balaeniceps-rex");
    expect(penguin?.flightless).toBe(true);
    expect(emu?.flightless).toBe(true);
    expect(shoebill?.flightless).toBe(false);
  });
});
