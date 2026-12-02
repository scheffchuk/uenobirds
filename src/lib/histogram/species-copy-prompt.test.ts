import { describe, expect, it } from "vitest";
import { buildSpeciesCopyPrompt } from "../../../convex/lib/speciesCopyPrompt";

describe("buildSpeciesCopyPrompt", () => {
  it("builds the wild Ueno Park / Shinobazu Pond prompt by default", () => {
    const prompt = buildSpeciesCopyPrompt({
      sciName: "Alcedo atthis",
      comNameEn: "Common Kingfisher",
      comNameJa: "カワセミ",
      comNameZhTw: "翠鳥",
    });

    expect(prompt).toContain("wild birds seen at Ueno Park and Shinobazu Pond");
    expect(prompt).toContain("Alcedo atthis");
    expect(prompt).toContain("上野公園");
    expect(prompt).toContain("不忍池");
    expect(prompt).not.toContain("上野動物園");
  });

  it("builds a Ueno Zoo prompt with garden and exhibit metadata for zoo species", () => {
    const prompt = buildSpeciesCopyPrompt({
      sciName: "Balaeniceps rex",
      comNameEn: "Shoebill",
      comNameJa: "ハシビロコウ",
      comNameZhTw: "鯨頭鸛",
      habitat: "zoo",
      zooGarden: "west",
      zooAreaEn: "Shoebill Exhibit",
      zooAreaJa: "ハシビロコウ舎",
      zooAreaZhTw: "鯨頭鸛區",
    });

    expect(prompt).toContain("Ueno Zoo");
    expect(prompt).toContain("West Garden");
    expect(prompt).toContain("Shoebill Exhibit");
    expect(prompt).toContain("ハシビロコウ舎");
    expect(prompt).toContain("鯨頭鸛區");
    expect(prompt).toContain("上野動物園");
    expect(prompt).toContain("Do not claim this bird is wild");
  });

  it("handles zoo species without explicit garden or area metadata", () => {
    const prompt = buildSpeciesCopyPrompt({
      sciName: "Spheniscus humboldti",
      comNameEn: "Humboldt Penguin",
      comNameJa: "フンボルトペンギン",
      comNameZhTw: "洪氏環企鵝",
      habitat: "zoo",
    });

    expect(prompt).toContain("Ueno Zoo");
    expect(prompt).toContain("Spheniscus humboldti");
    expect(prompt).not.toContain("undefined");
  });
});
