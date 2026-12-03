"use node";

import { ANATOMY_MAX_EDGE } from "./anatomyImageUrl";
import type { MaskBits } from "./illustration";
import {
  ALPHA_ON,
  maskDimensions,
  packMaskGrid,
  scaleDims,
} from "./maskBits";

/** Maximum pixel edge for stored cutout PNGs (crisp at 2x/3x Retina; matches vision cap). */
export const CUTOUT_MAX_EDGE = 1280;
/** Padding around the opaque silhouette bounding box as a fraction of its long side. */
export const CUTOUT_PAD_RATIO = 0.02;

export type CompressedReferenceImage = {
  bytes: Buffer;
  contentType: "image/jpeg";
};

export type ProcessedCutoutImage = {
  png: Buffer;
  mask: MaskBits;
  dims: number[];
};

function toNodeBuffer(bytes: ArrayBuffer | Uint8Array): Buffer {
  if (Buffer.isBuffer(bytes)) return bytes;
  if (bytes instanceof ArrayBuffer) return Buffer.from(new Uint8Array(bytes));
  return Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
}

/**
 * Normalize an anatomy or style reference photo with sharp:
 * EXIF auto-orient, bound max edge, and encode with mozjpeg.
 */
export async function compressReferenceJpeg(
  bytes: ArrayBuffer | Uint8Array,
  maxEdge: number = ANATOMY_MAX_EDGE,
): Promise<CompressedReferenceImage> {
  const sharp = (await import("sharp")).default;
  const out = await sharp(toNodeBuffer(bytes))
    .rotate()
    .resize({
      width: maxEdge,
      height: maxEdge,
      fit: "inside",
      withoutEnlargement: true,
    })
    .jpeg({ quality: 85, mozjpeg: true })
    .toBuffer();
  return { bytes: out, contentType: "image/jpeg" };
}

/**
 * Process a matted cutout image in a single decode pass:
 * 1. Auto-orient + ensure alpha once into raw RGBA.
 * 2. Compute tight bounding box of opaque pixels (alpha > 127) + 2% padding.
 * 3. In parallel via libvips on the decoded RGBA buffer:
 *    - Extract, cap max edge to `maxEdge`, and write level-9 compressed PNG.
 *    - Extract alpha channel and nearest-neighbor downsample to `<= 93px` for the 1-bit hit-test mask.
 */
export async function processCutoutImage(
  bytes: ArrayBuffer | Uint8Array,
  opts?: {
    maxEdge?: number;
    padRatio?: number;
  },
): Promise<ProcessedCutoutImage> {
  const sharp = (await import("sharp")).default;
  const maxEdge = opts?.maxEdge ?? CUTOUT_MAX_EDGE;
  const padRatio = opts?.padRatio ?? CUTOUT_PAD_RATIO;

  const { data, info } = await sharp(toNodeBuffer(bytes))
    .rotate()
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const { width, height } = info;
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y += 1) {
    const rowOffset = y * width * 4;
    for (let x = 0; x < width; x += 1) {
      if ((data[rowOffset + x * 4 + 3] ?? 0) > ALPHA_ON) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) {
    throw new Error("Matting produced empty silhouette");
  }

  const boxW = maxX - minX + 1;
  const boxH = maxY - minY + 1;
  const pad = Math.round(padRatio * Math.max(boxW, boxH));
  const left = Math.max(0, minX - pad);
  const top = Math.max(0, minY - pad);
  const right = Math.min(width, maxX + 1 + pad);
  const bottom = Math.min(height, maxY + 1 + pad);
  const cw = right - left;
  const ch = bottom - top;

  const rawInput = { raw: { width, height, channels: 4 as const } };
  const crop = { left, top, width: cw, height: ch };
  const { w: mw, h: mh } = maskDimensions(cw, ch);

  const [png, maskAlpha] = await Promise.all([
    sharp(data, rawInput)
      .extract(crop)
      .resize({
        width: maxEdge,
        height: maxEdge,
        fit: "inside",
        withoutEnlargement: true,
      })
      .png({ compressionLevel: 9 })
      .toBuffer(),
    sharp(data, rawInput)
      .extract(crop)
      .extractChannel(3)
      .resize(mw, mh, { fit: "fill", kernel: "nearest" })
      .raw()
      .toBuffer(),
  ]);

  return {
    png,
    mask: packMaskGrid(maskAlpha, mw, mh),
    dims: scaleDims(cw, ch),
  };
}

/**
 * Ensure a PNG buffer fits within `maxEdge` for vision verification.
 * Skips re-encoding when the input is already a PNG within bounds.
 */
export async function ensureVisionPng(
  pngBytes: Buffer,
  maxEdge: number = CUTOUT_MAX_EDGE,
): Promise<Buffer> {
  const sharp = (await import("sharp")).default;
  const meta = await sharp(pngBytes).metadata();
  if (
    meta.format === "png" &&
    meta.width !== undefined &&
    meta.height !== undefined &&
    meta.width <= maxEdge &&
    meta.height <= maxEdge
  ) {
    return pngBytes;
  }
  return sharp(pngBytes)
    .resize({
      width: maxEdge,
      height: maxEdge,
      fit: "inside",
      withoutEnlargement: true,
    })
    .png({ compressionLevel: 9 })
    .toBuffer();
}
