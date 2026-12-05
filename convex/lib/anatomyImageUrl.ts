/**
 * Keep anatomy refs well under Convex HTTP action response limits (~20MB)
 * and cheap for image-model fetch.
 */
export const ANATOMY_MAX_EDGE = 1600;
export const ANATOMY_MAX_BYTES = 2_500_000;

/**
 * Standard thumbnail widths served by Wikimedia Commons / Thumbor.
 * Non-standard widths (such as 1600px) return HTTP 400.
 */
export const WIKIMEDIA_THUMB_STEPS = [
  20, 40, 60, 120, 250, 330, 500, 960, 1280, 1920, 3840,
] as const;

/** Largest Wikimedia standard thumbnail step <= maxWidth. */
export function snapWikimediaThumbWidth(maxWidth: number): number {
  let chosen: number = WIKIMEDIA_THUMB_STEPS[0];
  for (const step of WIKIMEDIA_THUMB_STEPS) {
    if (step <= maxWidth) chosen = step;
    else break;
  }
  return chosen;
}

/** Standard Wikimedia thumbnail width bounded by ANATOMY_MAX_EDGE (1280px). */
export const WIKIMEDIA_ANATOMY_WIDTH =
  snapWikimediaThumbWidth(ANATOMY_MAX_EDGE);

/** Prefer a width-bounded Wikimedia URL when we can rewrite it. */
export function boundAnatomyImageUrl(
  imageUrl: string,
  maxWidth = ANATOMY_MAX_EDGE,
): string {
  try {
    const u = new URL(imageUrl);
    const wikimediaWidth = snapWikimediaThumbWidth(maxWidth);

    if (
      u.hostname.endsWith("wikimedia.org") &&
      u.pathname.includes("Special:FilePath")
    ) {
      u.searchParams.set("width", String(wikimediaWidth));
      return u.toString();
    }

    if (u.hostname === "upload.wikimedia.org") {
      // Commons API returns the unscaled original URL when the source is already narrower than iiurlwidth.
      if (u.searchParams.get("utm_content") === "thumbnail_unscaled") {
        return imageUrl;
      }

      const direct = u.pathname.match(
        /^\/wikipedia\/([^/]+)\/([0-9a-f])\/([0-9a-f]{2})\/([^/]+)$/i,
      );
      if (direct) {
        const [, project, a, ab, file] = direct;
        return `https://upload.wikimedia.org/wikipedia/${project}/thumb/${a}/${ab}/${file}/${wikimediaWidth}px-${file}`;
      }

      const thumb = u.pathname.match(
        /^\/wikipedia\/([^/]+)\/thumb\/([0-9a-f])\/([0-9a-f]{2})\/([^/]+)\/\d+px-(.+)$/i,
      );
      if (thumb) {
        const [, project, a, ab, file, tail] = thumb;
        return `https://upload.wikimedia.org/wikipedia/${project}/thumb/${a}/${ab}/${file}/${wikimediaWidth}px-${tail}`;
      }
    }

    return imageUrl;
  } catch {
    return imageUrl;
  }
}
