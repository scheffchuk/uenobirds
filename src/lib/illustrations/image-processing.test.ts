import sharp from "sharp";
import { describe, expect, it } from "vitest";
import {
  compressReferenceJpeg,
  CUTOUT_MAX_EDGE,
  ensureVisionPng,
  processCutoutImage,
} from "../../../convex/lib/imageProcessing";
import { MASK_MAX } from "../../../convex/lib/maskBits";

function hitTestMask(
  mask: { w: number; h: number; bits: string },
  nx: number,
  ny: number,
): boolean {
  const bytes = Buffer.from(mask.bits, "base64");
  const mx = Math.min(mask.w - 1, Math.floor(nx * mask.w));
  const my = Math.min(mask.h - 1, Math.floor(ny * mask.h));
  const i = my * mask.w + mx;
  return ((bytes[i >> 3] ?? 0) & (1 << (7 - (i & 7)))) !== 0;
}

async function makeRgbaPng(
  width: number,
  height: number,
  paint: (rgba: Buffer, w: number, h: number) => void,
): Promise<Buffer> {
  const rgba = Buffer.alloc(width * height * 4, 0);
  paint(rgba, width, height);
  return sharp(rgba, { raw: { width, height, channels: 4 } }).png().toBuffer();
}

describe("processCutoutImage", () => {
  it("trims transparent margins with 2% padding, ignores alpha <= 127 halo, and builds an accurate hit-test mask", async () => {
    // 200x200 canvas with an L-shaped silhouette inside x=[50..149], y=[60..139] (100x80)
    // plus a faint halo pixel (alpha=80) at (5, 5) that must be ignored.
    const png = await makeRgbaPng(200, 200, (rgba, w) => {
      const halo = (5 * w + 5) * 4;
      rgba[halo] = 255;
      rgba[halo + 1] = 255;
      rgba[halo + 2] = 255;
      rgba[halo + 3] = 80;

      // Vertical bar of L: x=[50..89], y=[60..139]
      for (let y = 60; y < 140; y += 1) {
        for (let x = 50; x < 90; x += 1) {
          const i = (y * w + x) * 4;
          rgba[i] = 40;
          rgba[i + 1] = 80;
          rgba[i + 2] = 120;
          rgba[i + 3] = 255;
        }
      }
      // Horizontal bar of L: x=[50..149], y=[100..139]
      for (let y = 100; y < 140; y += 1) {
        for (let x = 50; x < 150; x += 1) {
          const i = (y * w + x) * 4;
          rgba[i] = 40;
          rgba[i + 1] = 80;
          rgba[i + 2] = 120;
          rgba[i + 3] = 255;
        }
      }
    });

    const out = await processCutoutImage(png);
    const meta = await sharp(out.png).metadata();

    // boxW=100, boxH=80 -> pad = round(0.02 * 100) = 2 -> 104x84
    expect(meta.format).toBe("png");
    expect(meta.width).toBe(104);
    expect(meta.height).toBe(84);

    // dims scaled to long side 560: [560, round(84 * 560 / 104)] = [560, 452]
    expect(out.dims).toEqual([560, 452]);

    // Mask fits within MASK_MAX (93)
    expect(Math.max(out.mask.w, out.mask.h)).toBe(MASK_MAX);
    // Bottom-left is inside the L -> hit
    expect(hitTestMask(out.mask, 0.2, 0.8)).toBe(true);
    // Top-right notch of the L is transparent -> miss
    expect(hitTestMask(out.mask, 0.8, 0.2)).toBe(false);
  });

  it("caps oversized cutouts to CUTOUT_MAX_EDGE while preserving aspect ratio", async () => {
    const png = await makeRgbaPng(1600, 800, (rgba) => {
      rgba.fill(255);
    });

    const out = await processCutoutImage(png);
    const meta = await sharp(out.png).metadata();

    expect(meta.width).toBe(CUTOUT_MAX_EDGE);
    expect(meta.height).toBe(CUTOUT_MAX_EDGE / 2);
    expect(out.dims).toEqual([560, 280]);
  });

  it("accepts WebP cutout uploads and outputs PNG with silhouette mask", async () => {
    const rgba = Buffer.alloc(60 * 40 * 4, 0);
    for (let y = 10; y < 30; y += 1) {
      for (let x = 10; x < 50; x += 1) {
        const i = (y * 60 + x) * 4;
        rgba[i] = 200;
        rgba[i + 1] = 150;
        rgba[i + 2] = 100;
        rgba[i + 3] = 255;
      }
    }
    const webp = await sharp(rgba, {
      raw: { width: 60, height: 40, channels: 4 },
    })
      .webp({ lossless: true })
      .toBuffer();

    const out = await processCutoutImage(webp);
    const meta = await sharp(out.png).metadata();

    expect(meta.format).toBe("png");
    expect(meta.width).toBe(42);
    expect(meta.height).toBe(22);
    expect(out.mask.w).toBe(42);
    expect(out.mask.h).toBe(22);
    expect(hitTestMask(out.mask, 0.5, 0.5)).toBe(true);
  });

  it("throws when matting produces an empty silhouette", async () => {
    const empty = await makeRgbaPng(32, 32, () => {});
    await expect(processCutoutImage(empty)).rejects.toThrow(
      "Matting produced empty silhouette",
    );
  });
});

describe("compressReferenceJpeg", () => {
  it("downscales oversized images and encodes JPEG", async () => {
    const bigPng = await sharp({
      create: {
        width: 2400,
        height: 1200,
        channels: 3,
        background: { r: 120, g: 160, b: 200 },
      },
    })
      .png()
      .toBuffer();

    const out = await compressReferenceJpeg(bigPng);
    const meta = await sharp(out.bytes).metadata();

    expect(out.contentType).toBe("image/jpeg");
    expect(meta.format).toBe("jpeg");
    expect(meta.width).toBe(1600);
    expect(meta.height).toBe(800);
  });

  it("does not enlarge images already within bounds", async () => {
    const smallPng = await sharp({
      create: {
        width: 640,
        height: 800,
        channels: 3,
        background: { r: 240, g: 235, b: 220 },
      },
    })
      .png()
      .toBuffer();

    const out = await compressReferenceJpeg(smallPng);
    const meta = await sharp(out.bytes).metadata();

    expect(meta.format).toBe("jpeg");
    expect(meta.width).toBe(640);
    expect(meta.height).toBe(800);
  });
});

describe("ensureVisionPng", () => {
  it("returns the original buffer without re-encoding when already within bounds", async () => {
    const small = await makeRgbaPng(400, 300, (rgba) => {
      rgba.fill(255);
    });
    const out = await ensureVisionPng(small);
    expect(out).toBe(small);
  });

  it("resizes oversized PNGs down to maxEdge", async () => {
    const large = await makeRgbaPng(1600, 800, (rgba) => {
      rgba.fill(255);
    });
    const out = await ensureVisionPng(large, 640);
    const meta = await sharp(out).metadata();
    expect(meta.width).toBe(640);
    expect(meta.height).toBe(320);
  });
});
