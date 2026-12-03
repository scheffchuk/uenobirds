// @vitest-environment jsdom
import * as React from "react";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AdminSpecies } from "../../../../convex/admin";
import type { Id } from "../../../../convex/_generated/dataModel";

import { getFunctionName, type FunctionReference } from "convex/server";

const mutationHandlers = new Map<string, ReturnType<typeof vi.fn>>();

vi.mock("convex/react", () => ({
  useMutation: (ref: FunctionReference<"mutation">) => {
    const key = getFunctionName(ref);
    let fn = mutationHandlers.get(key);
    if (!fn) {
      fn = vi.fn().mockResolvedValue(null);
      mutationHandlers.set(key, fn);
    }
    return fn;
  },
}));

vi.mock("@convex-dev/auth/react", () => ({
  useAuthToken: () => "test-jwt",
}));

vi.mock("next/image", () => ({
  default: (props: React.ImgHTMLAttributes<HTMLImageElement>) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img {...props} alt={props.alt ?? ""} />
  ),
}));

import { api } from "../../../../convex/_generated/api";
import { IllustrationPipelinePanel } from "./IllustrationPipelinePanel";
import { SpeciesManager } from "./SpeciesManager";
import type { AdminSpeciesFilter } from "@/lib/admin/workflow";

let roots: Array<{ root: Root; container: HTMLDivElement }> = [];

function render(node: React.ReactElement) {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  act(() => {
    root.render(node);
  });
  roots.push({ root, container });
  return container;
}

function makeSpecies(overrides: Partial<AdminSpecies> = {}): AdminSpecies {
  return {
    _id: "sp_1" as Id<"species">,
    slug: "zosterops-japonicus",
    sciName: "Zosterops japonicus",
    comNameEn: "Warbling White-eye",
    comNameJa: "メジロ",
    comNameZhTw: "綠繡眼",
    habitat: "wild",
    flightless: false,
    listed: true,
    curatedFields: [],
    illustrationStatus: "queued",
    prevalence: { winter: 50, spring: 60, summer: 20, autumn: 40 },
    prevalenceCurated: {
      winter: false,
      spring: false,
      summer: false,
      autumn: false,
    },
    ...overrides,
  };
}

function setInputValue(
  input: HTMLInputElement | HTMLTextAreaElement,
  value: string,
) {
  const proto =
    input instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
  setter?.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

beforeEach(() => {
  mutationHandlers.clear();
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          ok: 1,
          failed: 0,
          failures: [],
          started: 1,
          requestCount: 1,
          skipped: [],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    ),
  );
});

afterEach(() => {
  for (const { root, container } of roots) {
    act(() => root.unmount());
    container.remove();
  }
  roots = [];
  vi.unstubAllGlobals();
});

describe("IllustrationPipelinePanel", () => {
  it("renders status counts and review queue from species and runs approve + regenerate", async () => {
    const species = [
      makeSpecies({
        _id: "sp_pending" as Id<"species">,
        slug: "mejiro",
        comNameEn: "Warbling White-eye",
        illustrationStatus: "pendingReview",
        anatomyRef: "a1" as Id<"_storage">,
        anatomyRefFlight: "a2" as Id<"_storage">,
        perchUrl: "https://example.com/perch.png",
        flightUrl: "https://example.com/flight.png",
      }),
      makeSpecies({
        _id: "sp_queued" as Id<"species">,
        slug: "suzume",
        comNameEn: "Eurasian Tree Sparrow",
        illustrationStatus: "queued",
      }),
    ];

    const onSelectFilter = vi.fn();
    const onJumpToSpecies = vi.fn();

    const container = render(
      <IllustrationPipelinePanel
        species={species}
        activeFilter="all"
        onSelectFilter={onSelectFilter}
        onJumpToSpecies={onJumpToSpecies}
      />,
    );

    expect(container.textContent).toContain("Review queue (1)");
    expect(container.textContent).toContain("Seed anatomy (1)");
    expect(container.textContent).toContain("Seed flight anatomy (1)");

    const buttons = [...container.querySelectorAll("button")];
    const approveBtn = buttons.find((b) => b.textContent === "Approve");
    const regenFlightBtn = buttons.find((b) => b.textContent === "Regen flight");
    const generateBtn = buttons.find(
      (b) => b.textContent === "Generate missing (20)",
    );

    expect(approveBtn).toBeTruthy();
    expect(regenFlightBtn).toBeTruthy();
    expect(generateBtn).toBeTruthy();

    await act(async () => {
      approveBtn!.click();
    });
    expect(
      mutationHandlers.get(getFunctionName(api.admin.approveIllustrations)),
    ).toHaveBeenCalledWith({
      speciesId: "sp_pending",
    });

    await act(async () => {
      regenFlightBtn!.click();
    });
    expect(fetch).toHaveBeenCalledWith(
      "/api/illustrations/reject-and-regenerate",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          token: "test-jwt",
          speciesId: "sp_pending",
          pose: "flight",
        }),
      }),
    );

    await act(async () => {
      generateBtn!.click();
    });
    expect(fetch).toHaveBeenCalledWith(
      "/api/illustrations/generate",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ token: "test-jwt", limit: 20 }),
      }),
    );
  });
});

describe("SpeciesManager + SpeciesEditor", () => {
  it("filters species, expands one row, and saves name + copy + prevalence in one mutation", async () => {
    const species = [
      makeSpecies({
        _id: "sp_1" as Id<"species">,
        slug: "mejiro",
        comNameEn: "Warbling White-eye",
        comNameJa: "メジロ",
      }),
      makeSpecies({
        _id: "sp_2" as Id<"species">,
        slug: "suzume",
        sciName: "Passer montanus",
        comNameEn: "Eurasian Tree Sparrow",
        comNameJa: "スズメ",
        comNameZhTw: "麻雀",
      }),
    ];

    function Harness() {
      const [filter, setFilter] = React.useState<AdminSpeciesFilter>("all");
      const [expandedId, setExpandedId] = React.useState<Id<"species"> | null>(
        null,
      );
      return (
        <SpeciesManager
          species={species}
          activeFilter={filter}
          onSelectFilter={setFilter}
          expandedId={expandedId}
          onToggleExpanded={(id) =>
            setExpandedId((curr) => (curr === id ? null : id))
          }
        />
      );
    }

    const container = render(<Harness />);

    // Both rows visible initially; no editor inputs mounted yet.
    expect(container.querySelectorAll("li")).toHaveLength(2);
    expect(container.querySelectorAll("textarea")).toHaveLength(0);

    // Search narrows list to Sparrow.
    const searchInput = container.querySelector(
      'input[aria-label="Search species"]',
    ) as HTMLInputElement;
    act(() => {
      setInputValue(searchInput, "スズメ");
    });
    expect(container.querySelectorAll("li")).toHaveLength(1);
    expect(container.textContent).toContain("Eurasian Tree Sparrow");

    // Expand Sparrow row to mount SpeciesEditor.
    const expandButton = container.querySelector(
      'button[aria-expanded="false"]',
    ) as HTMLButtonElement;
    act(() => {
      expandButton.click();
    });
    expect(container.querySelectorAll("textarea")).toHaveLength(6);

    // Save button starts disabled until changes exist.
    const findSaveBtn = () =>
      [...container.querySelectorAll("button")].find(
        (b) => b.textContent === "Save changes",
      ) as HTMLButtonElement;
    expect(findSaveBtn().disabled).toBe(true);

    // Modify EN name, Description EN, and Winter prevalence.
    const enInput = [...container.querySelectorAll("input")].find(
      (el) => el.value === "Eurasian Tree Sparrow",
    ) as HTMLInputElement;
    expect(enInput).toBeTruthy();
    const descEnTextarea = container.querySelector("textarea") as HTMLTextAreaElement;
    const winterInput = container.querySelector(
      'input[type="number"]',
    ) as HTMLInputElement;

    act(() => {
      setInputValue(enInput, "Tree Sparrow");
      setInputValue(descEnTextarea, "Common park resident.");
      setInputValue(winterInput, "85");
    });

    expect(findSaveBtn().disabled).toBe(false);

    await act(async () => {
      findSaveBtn().click();
    });

    const updateSpeciesSpy = mutationHandlers.get(
      getFunctionName(api.admin.updateSpecies),
    );
    expect(updateSpeciesSpy).toHaveBeenCalledTimes(1);
    expect(updateSpeciesSpy).toHaveBeenCalledWith({
      speciesId: "sp_2",
      comNameEn: "Tree Sparrow",
      descriptionEn: "Common park resident.",
      prevalence: { winter: 85 },
    });
  });
});
