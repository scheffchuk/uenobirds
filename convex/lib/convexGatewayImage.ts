/** Default Convex AI Gateway model for bulk illustration generation. */
export const GEMINI_ILLUSTRATION_MODEL = "google/gemini-3.1-flash-image";
/** Higher-tier Convex AI Gateway model for admin reject-and-regenerate. */
export const GEMINI_ILLUSTRATION_PRO_MODEL = "google/gemini-3-pro-image";

export type DecodedGatewayImage = {
  bytes: Uint8Array;
  contentType: string;
};

const DATA_URL_RE = /^data:(image\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=\s]+)$/;
const EMBEDDED_DATA_URL_RE =
  /data:(image\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=]+)/;

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : null;
}

function readImageUrlString(item: unknown): string | null {
  if (typeof item === "string") return item;
  const obj = asRecord(item);
  if (!obj) return null;
  const imageUrl = obj.image_url ?? obj.imageUrl;
  if (typeof imageUrl === "string") return imageUrl;
  const nested = asRecord(imageUrl);
  if (nested && typeof nested.url === "string") return nested.url;
  if (typeof obj.url === "string") return obj.url;
  return null;
}

/**
 * Extract an image data URL or HTTPS image URL from a Convex AI Gateway
 * (OpenAI/OpenRouter-compatible) `/v1/chat/completions` JSON response.
 */
export function extractGatewayImageUrl(payload: unknown): string | null {
  const root = asRecord(payload);
  if (!root) return null;
  const choices = Array.isArray(root.choices) ? root.choices : [];
  const firstChoice = asRecord(choices[0]);
  const message = asRecord(firstChoice?.message);
  if (!message) return null;

  // OpenRouter / Gemini chat-completions image output: message.images[]
  if (Array.isArray(message.images)) {
    for (const img of message.images) {
      const url = readImageUrlString(img);
      if (url) return url;
    }
  }

  // Multimodal array content fallback
  if (Array.isArray(message.content)) {
    for (const part of message.content) {
      const url = readImageUrlString(part);
      if (url) return url;
      const obj = asRecord(part);
      if (
        obj &&
        typeof obj.b64_json === "string" &&
        obj.b64_json.length > 0
      ) {
        return `data:image/png;base64,${obj.b64_json}`;
      }
    }
  }

  // Inline data URI inside string content fallback
  if (typeof message.content === "string") {
    const match = message.content.match(EMBEDDED_DATA_URL_RE);
    if (match) {
      return `data:${match[1]};base64,${match[2]}`;
    }
  }

  return null;
}

/** Decode a `data:image/...;base64,...` URI into raw bytes and MIME type. */
export function decodeImageDataUrl(dataUrl: string): DecodedGatewayImage | null {
  const match = dataUrl.trim().match(DATA_URL_RE);
  if (!match) return null;
  const contentType = match[1]!;
  const base64 = match[2]!.replace(/\s+/g, "");
  return {
    bytes: new Uint8Array(Buffer.from(base64, "base64")),
    contentType,
  };
}
