import { describe, expect, it } from "vitest";
import {
  hrefWithSeason,
  localizedHrefWithSeason,
  readPlaceSearchParam,
  readSeasonSearchParam,
  resolveSeasonFilter,
} from "./url";

describe("readSeasonSearchParam", () => {
  it("returns a valid Season filter as-is", () => {
    expect(readSeasonSearchParam("winter")).toBe("winter");
    expect(readSeasonSearchParam("all")).toBe("all");
  });

  it("returns undefined when missing or invalid", () => {
    expect(readSeasonSearchParam(undefined)).toBeUndefined();
    expect(readSeasonSearchParam("fall")).toBeUndefined();
    expect(readSeasonSearchParam("")).toBeUndefined();
  });

  it("uses the first value when the param is an array", () => {
    expect(readSeasonSearchParam(["autumn", "winter"])).toBe("autumn");
    expect(readSeasonSearchParam(["nope"])).toBeUndefined();
  });
});

describe("resolveSeasonFilter", () => {
  const now = Date.UTC(2025, 6, 15, 3); // mid-July → Summer in Tokyo

  it("returns a valid Season filter as-is", () => {
    expect(resolveSeasonFilter("winter", now)).toBe("winter");
    expect(resolveSeasonFilter("all", now)).toBe("all");
  });

  it("falls back to the current Season when missing or invalid", () => {
    expect(resolveSeasonFilter(undefined, now)).toBe("summer");
    expect(resolveSeasonFilter("fall", now)).toBe("summer");
    expect(resolveSeasonFilter("", now)).toBe("summer");
    expect(resolveSeasonFilter("WINTER", now)).toBe("summer");
    expect(resolveSeasonFilter(["nope"], now)).toBe("summer");
  });

  it("uses the first value when the param is an array", () => {
    expect(resolveSeasonFilter(["autumn", "winter"], now)).toBe("autumn");
  });
});

describe("hrefWithSeason", () => {
  it("returns the pathname alone when season is absent", () => {
    expect(hrefWithSeason("/", undefined)).toBe("/");
    expect(hrefWithSeason("/atlas/mallard", undefined)).toBe("/atlas/mallard");
  });

  it("attaches ?season= when present, including all", () => {
    expect(hrefWithSeason("/", "winter")).toEqual({
      pathname: "/",
      query: { season: "winter" },
    });
    expect(hrefWithSeason("/", "all")).toEqual({
      pathname: "/",
      query: { season: "all" },
    });
    expect(hrefWithSeason("/atlas/mallard", "summer")).toEqual({
      pathname: "/atlas/mallard",
      query: { season: "summer" },
    });
  });

  it("omits ?place= for default all and attaches wild/zoo", () => {
    expect(hrefWithSeason("/", "winter", "all")).toEqual({
      pathname: "/",
      query: { season: "winter" },
    });
    expect(hrefWithSeason("/", "winter", "zoo")).toEqual({
      pathname: "/",
      query: { season: "winter", place: "zoo" },
    });
    expect(hrefWithSeason("/atlas/shoebill", undefined, "wild")).toEqual({
      pathname: "/atlas/shoebill",
      query: { place: "wild" },
    });
  });
});

describe("readPlaceSearchParam", () => {
  it("reads valid place params and defaults missing/invalid to all", () => {
    expect(readPlaceSearchParam("wild")).toBe("wild");
    expect(readPlaceSearchParam("zoo")).toBe("zoo");
    expect(readPlaceSearchParam("all")).toBe("all");
    expect(readPlaceSearchParam(undefined)).toBe("all");
    expect(readPlaceSearchParam("park")).toBe("all");
  });
});

describe("localizedHrefWithSeason", () => {
  it("builds locale-prefixed home and fixture URLs omitting default place=all", () => {
    expect(localizedHrefWithSeason("en", "/", "winter", "all")).toBe(
      "/en?season=winter",
    );
    expect(localizedHrefWithSeason("ja", "/", "winter", "wild")).toBe(
      "/ja?season=winter&place=wild",
    );
    expect(localizedHrefWithSeason("zh-tw", "/", "all", "zoo")).toBe(
      "/zh-tw?season=all&place=zoo",
    );
    expect(
      localizedHrefWithSeason("en", "/test-fixture", "summer", "all"),
    ).toBe("/en/test-fixture?season=summer");
  });
});
