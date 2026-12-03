// @vitest-environment jsdom
import * as React from "react";
import { act } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { createRoot, type Root } from "react-dom/client";
import { NextIntlClientProvider } from "next-intl";
import en from "../../../../../messages/en.json";
import ja from "../../../../../messages/ja.json";
import { SpeciesReferenceLinks } from "./SpeciesReferenceLinks";
import { ZooResidencyStrip } from "./ZooResidencyStrip";

let roots: Array<{ root: Root; container: HTMLDivElement }> = [];

afterEach(() => {
  for (const { root, container } of roots) {
    act(() => root.unmount());
    container.remove();
  }
  roots = [];
});

describe("ZooResidencyStrip", () => {
  it("renders Ueno Zoo year-round residency with garden and exhibit area in English", () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    roots.push({ root, container });

    act(() => {
      root.render(
        <NextIntlClientProvider locale="en" messages={en}>
          <ZooResidencyStrip
            locale="en"
            zooGarden="east"
            zooAreaEn="Bird House"
            zooAreaJa="バードハウス"
            zooAreaZhTw="鳥舍"
          />
        </NextIntlClientProvider>,
      );
    });

    expect(container.textContent).toContain("Ueno Zoo");
    expect(container.textContent).toContain("Year-round");
    expect(container.textContent).toContain("East Garden");
    expect(container.textContent).toContain("Bird House");
  });

  it("renders localized Japanese garden and exhibit area with EN fallback when JA area is empty", () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    roots.push({ root, container });

    act(() => {
      root.render(
        <NextIntlClientProvider locale="ja" messages={ja}>
          <ZooResidencyStrip
            locale="ja"
            zooGarden="west"
            zooAreaEn="Shoebill Exhibit"
          />
        </NextIntlClientProvider>,
      );
    });

    expect(container.textContent).toContain("上野動物園");
    expect(container.textContent).toContain("通年");
    expect(container.textContent).toContain("西園");
    expect(container.textContent).toContain("Shoebill Exhibit");
  });
});

describe("SpeciesReferenceLinks", () => {
  it("renders optional Tokyo Zoo Net link alongside Wikipedia and eBird", () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    roots.push({ root, container });

    act(() => {
      root.render(
        <SpeciesReferenceLinks
          wikipediaUrl="https://en.wikipedia.org/wiki/Shoebill"
          ebirdUrl="https://ebird.org/species/shoebi1"
          zooUrl="https://www.tokyo-zoo.net/zoo/ueno/"
          labels={{
            wikipedia: "Wikipedia",
            ebird: "eBird",
            uenoZoo: "Ueno Zoo",
            viewOnWikipedia: "View on Wikipedia",
            viewOnEbird: "View on eBird",
            viewOnUenoZoo: "View on Tokyo Zoo Net",
            opensNewTab: "opens in a new tab",
          }}
        />,
      );
    });

    const links = [...container.querySelectorAll("a")];
    expect(links.map((a) => a.getAttribute("href"))).toEqual([
      "https://www.tokyo-zoo.net/zoo/ueno/",
      "https://en.wikipedia.org/wiki/Shoebill",
      "https://ebird.org/species/shoebi1",
    ]);
    expect(container.textContent).toContain("View on Tokyo Zoo Net");
  });

  it("ignores unsafe non-HTTPS zooUrl values", () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    roots.push({ root, container });

    act(() => {
      root.render(
        <SpeciesReferenceLinks
          zooUrl="javascript:alert(1)"
          labels={{
            wikipedia: "Wikipedia",
            ebird: "eBird",
            uenoZoo: "Ueno Zoo",
            viewOnWikipedia: "View on Wikipedia",
            viewOnEbird: "View on eBird",
            viewOnUenoZoo: "View on Tokyo Zoo Net",
            opensNewTab: "opens in a new tab",
          }}
        />,
      );
    });

    expect(container.querySelectorAll("a")).toHaveLength(0);
  });
});
