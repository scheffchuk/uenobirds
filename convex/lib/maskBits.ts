const DIM_MAX = 560;
const MASK_MAX = 93;
const ALPHA_ON = 127;

/** Scale cutout so the long side is 560 (collage aspect). */
export function scaleDims(width: number, height: number): number[] {
  const long = Math.max(width, height);
  const scale = long > 0 ? DIM_MAX / long : 1;
  return [Math.round(width * scale), Math.round(height * scale)];
}

/** Target dimensions for a 1-bit silhouette mask (long side <= MASK_MAX). */
export function maskDimensions(
  width: number,
  height: number,
): { w: number; h: number } {
  const scale = Math.min(1, MASK_MAX / Math.max(width, height));
  return {
    w: Math.max(1, Math.round(width * scale)),
    h: Math.max(1, Math.round(height * scale)),
  };
}

/**
 * Pack an already-sized `width × height` alpha grid into a 1-bit MSB-first
 * row-major base64 mask (used after native sharp downsampling).
 */
export function packMaskGrid(
  alpha: Uint8Array,
  width: number,
  height: number,
): { w: number; h: number; bits: string } {
  const bits = new Uint8Array(Math.ceil((width * height) / 8));
  const total = Math.min(alpha.length, width * height);
  for (let i = 0; i < total; i += 1) {
    if ((alpha[i] ?? 0) > ALPHA_ON) {
      bits[i >> 3]! |= 1 << (7 - (i & 7));
    }
  }

  let binary = "";
  for (const byte of bits) binary += String.fromCharCode(byte);
  return { w: width, h: height, bits: btoa(binary) };
}

/**
 * Pack alpha channel into 1-bit MSB-first row-major base64 mask.
 * Downscales so the long side is <= 93.
 */
export function packMaskBits(
  alpha: Uint8Array,
  width: number,
  height: number,
): { w: number; h: number; bits: string } {
  const { w: mw, h: mh } = maskDimensions(width, height);

  // Nearest-neighbor downsample of alpha into mw×mh
  const down = new Uint8Array(mw * mh);
  for (let y = 0; y < mh; y += 1) {
    const sy = Math.min(height - 1, Math.floor((y + 0.5) * (height / mh)));
    for (let x = 0; x < mw; x += 1) {
      const sx = Math.min(width - 1, Math.floor((x + 0.5) * (width / mw)));
      down[y * mw + x] = alpha[sy * width + sx] ?? 0;
    }
  }

  return packMaskGrid(down, mw, mh);
}

export { DIM_MAX, MASK_MAX, ALPHA_ON };
