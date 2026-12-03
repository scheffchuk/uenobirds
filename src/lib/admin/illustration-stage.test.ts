import { describe, expect, it } from "vitest";
import {
  planFailIllustrationPose,
  planStageIllustrationPose,
  selectPosesToGenerate,
} from "../../../convex/lib/illustration";

describe("planStageIllustrationPose", () => {
  it("keeps generating when only one pose is staged", () => {
    expect(
      planStageIllustrationPose({
        pose: "perch",
        storageId: "perch_id",
        mask: { w: 8, h: 1, bits: "/w==" },
        dims: [560, 400],
        existing: {},
      }),
    ).toEqual({
      illustrationPerch: "perch_id",
      maskPerch: { w: 8, h: 1, bits: "/w==" },
      dimsPerch: [560, 400],
      illustrationStatus: "generating",
    });
  });

  it("preserves failed when sibling pose already failed so species is not stranded in generating", () => {
    expect(
      planStageIllustrationPose({
        pose: "flight",
        storageId: "flight_id",
        mask: { w: 8, h: 1, bits: "/w==" },
        dims: [560, 280],
        existing: {},
        currentStatus: "failed",
      }),
    ).toEqual({
      illustrationFlight: "flight_id",
      maskFlight: { w: 8, h: 1, bits: "/w==" },
      dimsFlight: [560, 280],
      illustrationStatus: "failed",
    });
  });

  it("reaches pendingReview when both poses are present even from failed", () => {
    expect(
      planStageIllustrationPose({
        pose: "flight",
        storageId: "flight_id",
        mask: { w: 8, h: 1, bits: "/w==" },
        dims: [560, 280],
        currentStatus: "failed",
        existing: {
          illustrationPerch: "perch_id",
          maskPerch: { w: 8, h: 1, bits: "/w==" },
          dimsPerch: [560, 400],
        },
      }),
    ).toEqual({
      illustrationFlight: "flight_id",
      maskFlight: { w: 8, h: 1, bits: "/w==" },
      dimsFlight: [560, 280],
      illustrationStatus: "pendingReview",
    });
  });

  it("reaches pendingReview on perch alone for flightless species", () => {
    expect(
      planStageIllustrationPose({
        pose: "perch",
        storageId: "perch_id",
        mask: { w: 8, h: 1, bits: "/w==" },
        dims: [560, 400],
        existing: {},
        flightless: true,
      }),
    ).toEqual({
      illustrationPerch: "perch_id",
      maskPerch: { w: 8, h: 1, bits: "/w==" },
      dimsPerch: [560, 400],
      illustrationStatus: "pendingReview",
    });
  });
});

describe("selectPosesToGenerate", () => {
  it("generates only perch for flightless species", () => {
    expect(selectPosesToGenerate({ flightless: true })).toEqual(["perch"]);
    expect(
      selectPosesToGenerate(
        { illustrationPerch: "p", flightless: true },
        ["perch", "flight"],
      ),
    ).toEqual(["perch"]);
  });
  it("generates only the missing pose when one cutout is already staged", () => {
    expect(
      selectPosesToGenerate({ illustrationFlight: "flight_id" }),
    ).toEqual(["perch"]);
    expect(
      selectPosesToGenerate({ illustrationPerch: "perch_id" }),
    ).toEqual(["flight"]);
  });

  it("generates both poses when neither or both are present without explicit poses", () => {
    expect(selectPosesToGenerate({})).toEqual(["perch", "flight"]);
    expect(
      selectPosesToGenerate({
        illustrationPerch: "p",
        illustrationFlight: "f",
      }),
    ).toEqual(["perch", "flight"]);
  });

  it("honors explicit poses even when a cutout already exists", () => {
    expect(
      selectPosesToGenerate(
        { illustrationPerch: "p", illustrationFlight: "f" },
        ["flight"],
      ),
    ).toEqual(["flight"]);
  });
});

describe("planFailIllustrationPose", () => {
  it("fails the species closed after a pose failure", () => {
    expect(planFailIllustrationPose()).toEqual({
      illustrationStatus: "failed",
    });
  });
});
