import { describe, expect, it } from "vitest";
import type { AdminSpecies } from "../../../convex/admin";
import type { Id } from "../../../convex/_generated/dataModel";
import {
  buildSpeciesUpdatePatch,
  createSpeciesDraft,
  filterAdminSpecies,
  summarizeIllustrationPipeline,
} from "./workflow";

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

describe("summarizeIllustrationPipeline", () => {
  it("counts statuses and missing anatomy across listed and unlisted species, skipping flight anatomy for flightless birds", () => {
    const species: AdminSpecies[] = [
      makeSpecies({
        _id: "sp_1" as Id<"species">,
        slug: "a",
        comNameEn: "A",
        illustrationStatus: "pendingReview",
        anatomyRef: "s1" as Id<"_storage">,
        anatomyRefFlight: "s2" as Id<"_storage">,
      }),
      makeSpecies({
        _id: "sp_2" as Id<"species">,
        slug: "b",
        comNameEn: "B",
        illustrationStatus: "queued",
        anatomyRef: "s3" as Id<"_storage">,
      }),
      makeSpecies({
        _id: "sp_3" as Id<"species">,
        slug: "c",
        comNameEn: "C",
        listed: false,
        habitat: "zoo",
        flightless: true,
        illustrationStatus: "pendingReview",
        anatomyRef: "s6" as Id<"_storage">,
      }),
      makeSpecies({
        _id: "sp_4" as Id<"species">,
        slug: "d",
        comNameEn: "D",
        illustrationStatus: "approved",
        anatomyRef: "s4" as Id<"_storage">,
        anatomyRefFlight: "s5" as Id<"_storage">,
      }),
    ];

    const result = summarizeIllustrationPipeline(species);
    expect(result.summary).toEqual({
      queued: 1,
      generating: 0,
      pendingReview: 2,
      approved: 1,
      failed: 0,
      missingAnatomy: 0,
      missingFlightAnatomy: 1,
    });
    expect(result.pendingReview.map((s) => s.slug)).toEqual(["a", "c"]);
    expect(result.missingAnatomy).toEqual([]);
    expect(result.missingFlightAnatomy.map((s) => s.slug)).toEqual(["b"]);
  });

  it("keeps all species needing art in seed queues, excludes truly-approved species, and prioritizes listed first", () => {
    const species = [
      makeSpecies({
        _id: "sp_approved" as Id<"species">,
        slug: "approved-without-flight-ref",
        comNameEn: "A Approved Bird",
        listed: true,
        illustrationStatus: "approved",
        anatomyRef: "s1" as Id<"_storage">,
        illustrationPerch: "p1" as Id<"_storage">,
        illustrationFlight: "f1" as Id<"_storage">,
      }),
      ...Array.from({ length: 24 }, (_, i) =>
        makeSpecies({
          _id: `sp_unlisted_${i}` as Id<"species">,
          slug: `unlisted-${i}`,
          comNameEn: `B Bird ${i}`,
          listed: false,
        }),
      ),
      makeSpecies({
        _id: "sp_listed" as Id<"species">,
        slug: "listed-queued",
        comNameEn: "Z Listed Bird",
        listed: true,
      }),
    ];

    const result = summarizeIllustrationPipeline(species);
    expect(result.summary.missingAnatomy).toBe(25);
    expect(result.summary.missingFlightAnatomy).toBe(26);
    expect(result.missingAnatomy).toHaveLength(25);
    expect(result.missingFlightAnatomy).toHaveLength(25);
    expect(result.missingFlightAnatomy[0]?.slug).toBe("listed-queued");
    expect(
      result.missingFlightAnatomy.map((s) => s.slug),
    ).not.toContain("approved-without-flight-ref");
  });
});

describe("filterAdminSpecies", () => {
  const list = [
    makeSpecies({
      _id: "sp_1" as Id<"species">,
      slug: "zosterops-japonicus",
      comNameEn: "Warbling White-eye",
      comNameJa: "メジロ",
      illustrationStatus: "approved",
      anatomyRef: "s1" as Id<"_storage">,
      anatomyRefFlight: "s2" as Id<"_storage">,
    }),
    makeSpecies({
      _id: "sp_2" as Id<"species">,
      slug: "passer-montanus",
      sciName: "Passer montanus",
      comNameEn: "Eurasian Tree Sparrow",
      comNameJa: "スズメ",
      comNameZhTw: "麻雀",
      illustrationStatus: "pendingReview",
    }),
    makeSpecies({
      _id: "sp_3" as Id<"species">,
      slug: "columba-livia",
      sciName: "Columba livia",
      comNameEn: "Rock Pigeon",
      comNameJa: "ドバト",
      comNameZhTw: "原鴿",
      listed: false,
      illustrationStatus: "queued",
    }),
  ];

  it("matches search across EN, JA, ZH-TW, sciName, and slug", () => {
    expect(
      filterAdminSpecies(list, { query: "メジロ", filter: "all" }).map(
        (s) => s.slug,
      ),
    ).toEqual(["zosterops-japonicus"]);
    expect(
      filterAdminSpecies(list, { query: "麻雀", filter: "all" }).map(
        (s) => s.slug,
      ),
    ).toEqual(["passer-montanus"]);
    expect(
      filterAdminSpecies(list, { query: "columba", filter: "all" }).map(
        (s) => s.slug,
      ),
    ).toEqual(["columba-livia"]);
  });

  it("filters by status, anatomy readiness (including unlisted), and unlisted", () => {
    expect(
      filterAdminSpecies(list, { query: "", filter: "pendingReview" }).map(
        (s) => s.slug,
      ),
    ).toEqual(["passer-montanus"]);
    expect(
      filterAdminSpecies(list, { query: "", filter: "missingAnatomy" }).map(
        (s) => s.slug,
      ),
    ).toEqual(["passer-montanus", "columba-livia"]);
    expect(
      filterAdminSpecies(list, { query: "", filter: "unlisted" }).map(
        (s) => s.slug,
      ),
    ).toEqual(["columba-livia"]);
  });
});

describe("buildSpeciesUpdatePatch", () => {
  it("reports no changes when draft matches species (including undefined copy)", () => {
    const sp = makeSpecies({ descriptionEn: undefined, spottingTipsJa: undefined });
    const draft = createSpeciesDraft(sp);
    expect(buildSpeciesUpdatePatch(sp, draft)).toEqual({
      patch: {},
      hasChanges: false,
    });
  });

  it("emits only modified fields across names, copy, and prevalence", () => {
    const sp = makeSpecies({ descriptionEn: "Old", descriptionJa: undefined });
    const draft = createSpeciesDraft(sp);
    draft.comNameEn = "Japanese White-eye";
    draft.descriptionJa = "新しい説明";
    draft.prevalence.winter = 75;

    expect(buildSpeciesUpdatePatch(sp, draft)).toEqual({
      patch: {
        comNameEn: "Japanese White-eye",
        descriptionJa: "新しい説明",
        prevalence: { winter: 75 },
      },
      hasChanges: true,
    });
  });

  it("emits habitat, zoo metadata, and flightless changes cleanly", () => {
    const sp = makeSpecies({
      habitat: "zoo",
      zooGarden: "east",
      zooAreaEn: "Bird House",
      flightless: false,
    });
    const draft = createSpeciesDraft(sp);
    draft.zooGarden = "";
    draft.zooAreaJa = "バードハウス";
    draft.flightless = true;

    expect(buildSpeciesUpdatePatch(sp, draft)).toEqual({
      patch: {
        zooGarden: null,
        zooAreaJa: "バードハウス",
        flightless: true,
      },
      hasChanges: true,
    });
  });
});
