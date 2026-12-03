import { describe, it, expect } from "vitest";
import { chunkCopyEntries, mergeCopyEntries } from "./copy-batch";

describe("mergeCopyEntries", () => {
  it("preserves untouched species while updating matching slugs and sorting", () => {
    const existing = [
      { slug: "corvus-corone", text: "old crow" },
      { slug: "anas-platyrhynchos", text: "mallard" },
    ];
    const incoming = [
      { slug: "corvus-corone", text: "new crow" },
      { slug: "balaeniceps-rex", text: "shoebill" },
    ];

    expect(mergeCopyEntries(existing, incoming)).toEqual([
      { slug: "anas-platyrhynchos", text: "mallard" },
      { slug: "balaeniceps-rex", text: "shoebill" },
      { slug: "corvus-corone", text: "new crow" },
    ]);
  });
});

describe("chunkCopyEntries", () => {
  it("returns empty array for empty input", () => {
    expect(chunkCopyEntries([])).toEqual([]);
  });

  it("splits entries so every batch stays under the UTF-8 byte budget", () => {
    const entries = Array.from({ length: 10 }, (_, i) => ({
      slug: `bird-${i}`,
      text: "あ".repeat(100), // 300 UTF-8 bytes each
    }));

    const batches = chunkCopyEntries(entries, 1000);
    expect(batches.length).toBeGreaterThan(1);
    expect(batches.flat()).toEqual(entries);

    for (const batch of batches) {
      const size = Buffer.byteLength(JSON.stringify({ copies: batch }), "utf8");
      expect(size).toBeLessThanOrEqual(1000);
    }
  });

  it("still emits a single-item batch when one entry exceeds maxBytes", () => {
    const huge = { slug: "huge", text: "x".repeat(500) };
    expect(chunkCopyEntries([huge], 100)).toEqual([[huge]]);
  });
});
