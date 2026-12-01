import { describe, expect, it } from "vitest";
import {
  isSeasonCanonicalPath,
  seasonCanonicalLocation,
  stripLocalePrefix,
} from "./canonicalize";

describe("stripLocalePrefix", () => {
  it("strips known Locale prefixes", () => {
    expect(stripLocalePrefix("/ja")).toBe("/");
    expect(stripLocalePrefix("/en/atlas")).toBe("/atlas");
    expect(stripLocalePrefix("/zh-tw/atlas/mallard")).toBe("/atlas/mallard");
    expect(stripLocalePrefix("/en/about")).toBe("/about");
  });
});

describe("isSeasonCanonicalPath", () => {
  it("matches Atlas home only", () => {
    expect(isSeasonCanonicalPath("/")).toBe(true);
    expect(isSeasonCanonicalPath("/ja")).toBe(true);
    expect(isSeasonCanonicalPath("/en/atlas")).toBe(false);
    expect(isSeasonCanonicalPath("/zh-tw/atlas/")).toBe(false);
    expect(isSeasonCanonicalPath("/en/atlas/mallard")).toBe(false);
    expect(isSeasonCanonicalPath("/ja/about")).toBe(false);
    expect(isSeasonCanonicalPath("/en/audio")).toBe(false);
    expect(isSeasonCanonicalPath("/admin")).toBe(false);
  });
});

describe("seasonCanonicalLocation", () => {
  const july = Date.UTC(2025, 6, 15, 3);

  it("returns null when ?season= is already valid on home", () => {
    expect(
      seasonCanonicalLocation(
        new URL("https://example.test/en?season=winter"),
        july,
      ),
    ).toBeNull();
    expect(
      seasonCanonicalLocation(
        new URL("https://example.test/ja?season=all"),
        july,
      ),
    ).toBeNull();
  });

  it("pins missing or invalid season on home to the current Tokyo Season", () => {
    const missing = seasonCanonicalLocation(
      new URL("https://example.test/en"),
      july,
    );
    expect(missing?.pathname).toBe("/en");
    expect(missing?.searchParams.get("season")).toBe("summer");

    const invalid = seasonCanonicalLocation(
      new URL("https://example.test/ja?season=fall"),
      july,
    );
    expect(invalid?.pathname).toBe("/ja");
    expect(invalid?.searchParams.get("season")).toBe("summer");
  });

  it("redirects legacy /atlas list routes to home while canonicalizing season", () => {
    const missingSeason = seasonCanonicalLocation(
      new URL("https://example.test/en/atlas"),
      july,
    );
    expect(missingSeason?.pathname).toBe("/en");
    expect(missingSeason?.searchParams.get("season")).toBe("summer");

    const validSeason = seasonCanonicalLocation(
      new URL("https://example.test/ja/atlas?season=all"),
      july,
    );
    expect(validSeason?.pathname).toBe("/ja");
    expect(validSeason?.searchParams.get("season")).toBe("all");

    const trailingSlash = seasonCanonicalLocation(
      new URL("https://example.test/zh-tw/atlas/?season=winter&utm=1"),
      july,
    );
    expect(trailingSlash?.pathname).toBe("/zh-tw");
    expect(trailingSlash?.searchParams.get("season")).toBe("winter");
    expect(trailingSlash?.searchParams.get("utm")).toBe("1");

    const invalidSeason = seasonCanonicalLocation(
      new URL("https://example.test/ja/atlas?season=fall"),
      july,
    );
    expect(invalidSeason?.pathname).toBe("/ja");
    expect(invalidSeason?.searchParams.get("season")).toBe("summer");
  });

  it("does not rewrite species detail or about", () => {
    expect(
      seasonCanonicalLocation(
        new URL("https://example.test/en/atlas/mallard"),
        july,
      ),
    ).toBeNull();
    expect(
      seasonCanonicalLocation(new URL("https://example.test/en/about"), july),
    ).toBeNull();
  });

  it("keeps other query params when writing season", () => {
    const next = seasonCanonicalLocation(
      new URL("https://example.test/en?utm=1"),
      july,
    );
    expect(next?.searchParams.get("utm")).toBe("1");
    expect(next?.searchParams.get("season")).toBe("summer");
  });
});
