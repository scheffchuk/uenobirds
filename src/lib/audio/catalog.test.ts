import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  loadAllGuideSpeciesForAudio,
  mergeGuideSpeciesForAudio,
} from "./catalog";

describe("mergeGuideSpeciesForAudio", () => {
  it("merges wild and zoo species with wild taking precedence on overlap", () => {
    const merged = mergeGuideSpeciesForAudio(
      [
        {
          slug: "phalacrocorax-carbo",
          sciName: "Phalacrocorax carbo",
          comNameEn: "Great Cormorant",
          comNameJa: "カワウ",
          comNameZhTw: "鸕鶿",
        },
      ],
      [
        {
          slug: "phalacrocorax-carbo",
          sciName: "Phalacrocorax carbo",
          comNameEn: "Zoo Cormorant",
          comNameJa: "カワウ",
          comNameZhTw: "鸕鶿",
        },
        {
          slug: "balaeniceps-rex",
          sciName: "Balaeniceps rex",
          comNameEn: "Shoebill",
          comNameJa: "ハシビロコウ",
          comNameZhTw: "鯨頭鸛",
        },
      ],
    );

    expect(merged.map((s) => `${s.slug}:${s.comNameEn}`)).toEqual([
      "phalacrocorax-carbo:Great Cormorant",
      "balaeniceps-rex:Shoebill",
    ]);
  });
});

describe("loadAllGuideSpeciesForAudio", () => {
  it("loads both wild guide-species.json and zoo-species.json without duplicates", () => {
    const root = resolve(import.meta.dirname, "../../..");
    const all = loadAllGuideSpeciesForAudio(root);
    const slugs = all.map((s) => s.slug);

    expect(new Set(slugs).size).toBe(slugs.length);
    expect(slugs).toContain("passer-montanus");
    expect(slugs).toContain("balaeniceps-rex");
  });
});
