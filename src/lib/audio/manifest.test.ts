import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import audioManifestData from "../../../data/audio-manifest.json";
import { loadAllGuideSpeciesForAudio } from "./catalog";
import { assertManifestCoverage } from "./generator";
import type { AudioManifest } from "./types";

describe("committed audio manifest", () => {
  it("has one explicit entry for every current wild and Ueno Zoo Guide species", () => {
    const root = resolve(import.meta.dirname, "../../..");
    const guide = loadAllGuideSpeciesForAudio(root);
    const manifest = audioManifestData as AudioManifest;

    expect(guide.length).toBeGreaterThanOrEqual(68);
    expect(() => assertManifestCoverage(manifest, guide)).not.toThrow();
    expect(manifest.species.every((entry) => entry.audio.status)).toBe(true);
  });
});
