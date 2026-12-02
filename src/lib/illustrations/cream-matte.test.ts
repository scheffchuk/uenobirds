import { describe, expect, it } from "vitest";
import {
  creamKeyAlpha,
  restoreEnclosedMatteHolesRgba,
} from "./cream-matte";

describe("creamKeyAlpha", () => {
  it("clears cream corners and keeps contrasting center", () => {
    const w = 5;
    const h = 5;
    const data = new Uint8Array(w * h * 4);
    for (let i = 0; i < w * h; i += 1) {
      const o = i * 4;
      // cream
      data[o] = 245;
      data[o + 1] = 240;
      data[o + 2] = 225;
      data[o + 3] = 255;
    }
    // dark bird pixel in center
    const c = (2 * w + 2) * 4;
    data[c] = 30;
    data[c + 1] = 40;
    data[c + 2] = 50;
    data[c + 3] = 255;

    const alpha = creamKeyAlpha(data, w, h, 4, { threshold: 40, soft: 20 });
    expect(alpha[0]).toBe(0);
    expect(alpha[2 * w + 2]).toBe(255);
  });
});

describe("restoreEnclosedMatteHolesRgba", () => {
  it("restores enclosed white cheek holes while keeping exterior and cream gaps transparent", () => {
    const w = 5;
    const h = 5;
    const raw = new Uint8Array(w * h * 4);
    const matted = new Uint8Array(w * h * 4);

    // Fill warm cream background on raw, transparent on matted.
    for (let i = 0; i < w * h; i += 1) {
      const o = i * 4;
      raw[o] = 237;
      raw[o + 1] = 215;
      raw[o + 2] = 181;
      raw[o + 3] = 255;
      matted[o + 3] = 0;
    }

    // Draw an opaque 3x3 ring of dark head feathers around (2, 2).
    for (let y = 1; y <= 3; y += 1) {
      for (let x = 1; x <= 3; x += 1) {
        const o = (y * w + x) * 4;
        raw[o] = 20;
        raw[o + 1] = 40;
        raw[o + 2] = 30;
        raw[o + 3] = 255;
        matted[o] = 20;
        matted[o + 1] = 40;
        matted[o + 2] = 30;
        matted[o + 3] = 255;
      }
    }

    // Center (2,2) is a bright white cheek spot mistakenly cleared by BiRefNet.
    const center = (2 * w + 2) * 4;
    raw[center] = 252;
    raw[center + 1] = 252;
    raw[center + 2] = 252;
    matted[center + 3] = 0;

    const repaired = restoreEnclosedMatteHolesRgba(raw, matted, w, h);
    expect(repaired[3]).toBe(0); // exterior stays transparent
    expect(repaired[center]).toBe(252);
    expect(repaired[center + 1]).toBe(252);
    expect(repaired[center + 2]).toBe(252);
    expect(repaired[center + 3]).toBe(255); // enclosed white patch restored
  });
});
