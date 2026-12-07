// @vitest-environment jsdom
import * as React from "react";
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createRoot, type Root } from "react-dom/client";
import { NextIntlClientProvider } from "next-intl";
import en from "../../../../messages/en.json";
import { AtlasGrid, type AtlasGridItem } from "./AtlasGrid";

class ResizeObserverStub {
  observe() {}
  disconnect() {}
}

let roots: Array<{ root: Root; container: HTMLDivElement }> = [];

beforeEach(() => {
  vi.stubGlobal("ResizeObserver", ResizeObserverStub);
});

afterEach(() => {
  for (const { root, container } of roots) {
    act(() => root.unmount());
    container.remove();
  }
  roots = [];
  vi.unstubAllGlobals();
});

const SAMPLE_ITEMS: AtlasGridItem[] = [
  {
    slug: "corvus-macrorhynchos",
    displayName: "Large-billed Crow",
    prevalence: 85,
    peakPrevalence: 88,
    content: <span>Large-billed Crow</span>,
  },
  {
    slug: "ardea-cinerea",
    displayName: "Grey Heron",
    prevalence: 60,
    peakPrevalence: 60,
    content: <span>Grey Heron</span>,
  },
  {
    slug: "anas-acuta",
    displayName: "Northern Pintail",
    prevalence: 30,
    peakPrevalence: 95,
    content: <span>Northern Pintail</span>,
  },
];

describe("AtlasGrid with sort pill", () => {
  it("reorders cards when switching sort modes", () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    roots.push({ root, container });

    act(() => {
      root.render(
        <NextIntlClientProvider locale="en" messages={en}>
          <AtlasGrid items={SAMPLE_ITEMS} />
        </NextIntlClientProvider>,
      );
    });

    const listTexts = () =>
      Array.from(container.querySelectorAll("ul li")).map(
        (li) => li.textContent,
      );

    expect(listTexts()).toEqual([
      "Large-billed Crow",
      "Grey Heron",
      "Northern Pintail",
    ]);

    const alphaBtn = container.querySelector<HTMLButtonElement>(
      'button[aria-label="A to Z"]',
    )!;
    act(() => {
      alphaBtn.click();
    });
    expect(listTexts()).toEqual([
      "Grey Heron",
      "Large-billed Crow",
      "Northern Pintail",
    ]);

    const peakBtn = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Year-round peak"]',
    )!;
    act(() => {
      peakBtn.click();
    });
    expect(listTexts()).toEqual([
      "Northern Pintail",
      "Large-billed Crow",
      "Grey Heron",
    ]);
  });

  it("swaps sort controls to A to Z and By zoo area when place is zoo", () => {
    const zooItems: AtlasGridItem[] = [
      {
        slug: "shoebill",
        displayName: "Shoebill",
        habitat: "zoo",
        zooGarden: "west",
        zooAreaLabel: "Shoebill Exhibit",
        prevalence: 0,
        peakPrevalence: 0,
        content: <span>Shoebill</span>,
      },
      {
        slug: "hornbill",
        displayName: "Great Hornbill",
        habitat: "zoo",
        zooGarden: "east",
        zooAreaLabel: "Bird House",
        prevalence: 0,
        peakPrevalence: 0,
        content: <span>Great Hornbill</span>,
      },
      {
        slug: "flamingo",
        displayName: "Greater Flamingo",
        habitat: "zoo",
        zooGarden: "west",
        zooAreaLabel: "Flamingo Pond",
        prevalence: 0,
        peakPrevalence: 0,
        content: <span>Greater Flamingo</span>,
      },
    ];

    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    roots.push({ root, container });

    act(() => {
      root.render(
        <NextIntlClientProvider locale="en" messages={en}>
          <AtlasGrid items={zooItems} place="zoo" />
        </NextIntlClientProvider>,
      );
    });

    expect(
      container.querySelector('button[aria-label="Most common"]'),
    ).toBeNull();
    expect(
      container.querySelector('button[aria-label="Year-round peak"]'),
    ).toBeNull();

    const listTexts = () =>
      Array.from(container.querySelectorAll("ul li")).map(
        (li) => li.textContent,
      );

    // Defaults to A to Z in zoo-only mode.
    expect(listTexts()).toEqual([
      "Great Hornbill",
      "Greater Flamingo",
      "Shoebill",
    ]);

    const areaBtn = container.querySelector<HTMLButtonElement>(
      'button[aria-label="By zoo area"]',
    )!;
    expect(areaBtn).not.toBeNull();
    act(() => {
      areaBtn.click();
    });
    expect(listTexts()).toEqual([
      "Great Hornbill",
      "Greater Flamingo",
      "Shoebill",
    ]);
  });

  it("updates sort defaults across place changes without remounting the grid", () => {
    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    roots.push({ root, container });

    const renderWithPlace = (place: "all" | "wild" | "zoo") => {
      act(() => {
        root.render(
          <NextIntlClientProvider locale="en" messages={en}>
            <AtlasGrid
              items={SAMPLE_ITEMS}
              place={place}
              renderItem={(item, index) => (
                <span data-index={index}>{item.displayName}</span>
              )}
            />
          </NextIntlClientProvider>,
        );
      });
    };

    renderWithPlace("all");
    const listEl = container.querySelector("ul");
    expect(
      container
        .querySelector('button[aria-label="Most common"]')
        ?.getAttribute("aria-pressed"),
    ).toBe("true");

    renderWithPlace("zoo");
    expect(container.querySelector("ul")).toBe(listEl);
    expect(
      container
        .querySelector('button[aria-label="A to Z"]')
        ?.getAttribute("aria-pressed"),
    ).toBe("true");

    renderWithPlace("wild");
    expect(container.querySelector("ul")).toBe(listEl);
    expect(
      container
        .querySelector('button[aria-label="Most common"]')
        ?.getAttribute("aria-pressed"),
    ).toBe("true");
  });
});
