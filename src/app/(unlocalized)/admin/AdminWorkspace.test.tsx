// @vitest-environment jsdom
import * as React from "react";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AdminSpecies } from "../../../../convex/admin";
import type { Id } from "../../../../convex/_generated/dataModel";

import { getFunctionName, type FunctionReference } from "convex/server";

const mutationHandlers = new Map<string, ReturnType<typeof vi.fn>>();
const actionHandlers = new Map<string, ReturnType<typeof vi.fn>>();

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
  useAction: (ref: FunctionReference<"action">) => {
    const key = getFunctionName(ref);
    let fn = actionHandlers.get(key);
    if (!fn) {
      fn = vi.fn().mockResolvedValue(null);
      actionHandlers.set(key, fn);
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
  actionHandlers.clear();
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
        illustrationPerch: "p1" as Id<"_storage">,
        illustrationFlight: "f1" as Id<"_storage">,
        perchUrl: "https://example.com/perch.png",
        flightUrl: "https://example.com/flight.png",
      }),
      makeSpecies({
        _id: "sp_queued" as Id<"species">,
        slug: "suzume",
        comNameEn: "Eurasian Tree Sparrow",
        illustrationStatus: "queued",
        anatomyRef: "a3" as Id<"_storage">,
        anatomyRefFlight: "a4" as Id<"_storage">,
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
    expect(container.textContent).toContain("Seed anatomy (0)");
    expect(container.textContent).toContain("Seed flight anatomy (0)");

    const buttons = [...container.querySelectorAll("button")];
    const approveBtn = buttons.find((b) => b.textContent === "Approve");
    const regenFlightBtn = buttons.find((b) => b.textContent === "Regen flight");
    const generateBtn = buttons.find(
      (b) => b.textContent === "Generate missing (1)",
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
        body: JSON.stringify({ token: "test-jwt", limit: 1 }),
      }),
    );
  });

  it.each([0, 1, 25])(
    "shows an accurate generation batch for %i eligible species",
    async (count) => {
      const readySpecies = makeSpecies({
        anatomyRef: "a1" as Id<"_storage">,
        anatomyRefFlight: "a2" as Id<"_storage">,
      });
      const completedSpecies = makeSpecies({
        ...readySpecies,
        illustrationStatus: "approved",
        illustrationPerch: "p1" as Id<"_storage">,
        illustrationFlight: "f1" as Id<"_storage">,
      });
      const completedFlightless = makeSpecies({
        slug: "completed-flightless",
        flightless: true,
        anatomyRef: "a1" as Id<"_storage">,
        illustrationStatus: "approved",
        illustrationPerch: "p1" as Id<"_storage">,
      });
      const species = [
        completedSpecies,
        completedFlightless,
        makeSpecies({ ...completedSpecies, anatomyRefFlight: undefined }),
        makeSpecies({ ...readySpecies, anatomyRef: undefined }),
        makeSpecies({ ...readySpecies, anatomyRefFlight: undefined }),
        makeSpecies({ ...completedSpecies, illustrationStatus: "pendingReview" }),
        ...Array.from({ length: count }, (_, i) =>
          makeSpecies({ ...readySpecies, slug: `ready-${i}` }),
        ),
      ];
      const container = render(
        <IllustrationPipelinePanel
          species={species}
          activeFilter="all"
          onSelectFilter={vi.fn()}
          onJumpToSpecies={vi.fn()}
        />,
      );
      const batchCount = Math.min(count, 20);
      const label = count > 20 ? `20 of ${count}` : `${count}`;
      const generateBtn = [...container.querySelectorAll("button")].find(
        (button) => button.textContent === `Generate missing (${label})`,
      );

      expect(generateBtn).toBeDefined();
      expect(generateBtn?.disabled).toBe(count === 0);
      await act(async () => generateBtn?.click());
      if (count === 0) {
        expect(fetch).not.toHaveBeenCalled();
      } else {
        expect(fetch).toHaveBeenCalledWith(
          "/api/illustrations/generate",
          expect.objectContaining({
            body: JSON.stringify({ token: "test-jwt", limit: batchCount }),
          }),
        );
      }
    },
  );

  it("counts unlisted and perch-only flightless species as eligible", () => {
    const species = [
      makeSpecies({
        slug: "unlisted-flying",
        listed: false,
        anatomyRef: "a1" as Id<"_storage">,
        anatomyRefFlight: "a2" as Id<"_storage">,
      }),
      makeSpecies({
        slug: "flightless-zoo",
        flightless: true,
        anatomyRef: "a3" as Id<"_storage">,
      }),
      makeSpecies({
        slug: "flightless-done",
        flightless: true,
        anatomyRef: "a4" as Id<"_storage">,
        illustrationStatus: "approved",
        illustrationPerch: "p4" as Id<"_storage">,
      }),
    ];
    const container = render(
      <IllustrationPipelinePanel
        species={species}
        activeFilter="all"
        onSelectFilter={vi.fn()}
        onJumpToSpecies={vi.fn()}
      />,
    );
    const generateBtn = [...container.querySelectorAll("button")].find(
      (button) => button.textContent === "Generate missing (2)",
    );
    expect(generateBtn).toBeDefined();
    expect(generateBtn?.disabled).toBe(false);
  });

  it("chunks flight anatomy seeding past earlier failures and reaches all missing species", async () => {
    const species = Array.from({ length: 7 }, (_, i) =>
      makeSpecies({
        _id: `sp_${i}` as Id<"species">,
        slug: `zoo-bird-${i}`,
        comNameEn: `Zoo Bird ${i}`,
        listed: false,
        anatomyRef: `a_${i}` as Id<"_storage">,
      }),
    );

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            ok: 0,
            failed: 5,
            failures: [
              "zoo-bird-0: no photo",
              "zoo-bird-1: no photo",
              "zoo-bird-2: no photo",
              "zoo-bird-3: no photo",
              "zoo-bird-4: no photo",
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ ok: 2, failed: 0, failures: [] }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      );
    vi.stubGlobal("fetch", fetchMock);

    const container = render(
      <IllustrationPipelinePanel
        species={species}
        activeFilter="all"
        onSelectFilter={vi.fn()}
        onJumpToSpecies={vi.fn()}
      />,
    );

    expect(container.textContent).toContain(
      "Generate is waiting on missing anatomy refs (7 flight).",
    );

    const seedFlightBtn = [...container.querySelectorAll("button")].find(
      (b) => b.textContent === "Seed flight anatomy (7)",
    );
    expect(seedFlightBtn).toBeDefined();

    await act(async () => {
      seedFlightBtn!.click();
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    const firstBody = JSON.parse(
      String(fetchMock.mock.calls[0]?.[1]?.body ?? "{}"),
    );
    const secondBody = JSON.parse(
      String(fetchMock.mock.calls[1]?.[1]?.body ?? "{}"),
    );
    expect(firstBody.species).toHaveLength(5);
    expect(secondBody.species.map((s: { slug: string }) => s.slug)).toEqual([
      "zoo-bird-5",
      "zoo-bird-6",
    ]);
    expect(container.textContent).toContain(
      "Flight anatomy seeded: 2 ok, 5 failed.",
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
