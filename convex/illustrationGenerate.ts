"use node";

import { v } from "convex/values";
import { getServiceToken } from "convex/server";
import { action } from "./_generated/server";
import { api, internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import {
  decodeImageDataUrl,
  extractGatewayImageUrl,
  GEMINI_ILLUSTRATION_MODEL,
} from "./lib/convexGatewayImage";

export const DEFAULT_CONVEX_GATEWAY_IMAGE_MODEL = GEMINI_ILLUSTRATION_MODEL;

const PRODUCTION_GATEWAY_HOST = "https://ai-gateway.convex.dev";
/** Match AvianVisitors: shrink anatomy/style refs so photo style doesn't dominate. */
const REF_MAX_EDGE = 384;

const poseValidator = v.union(v.literal("perch"), v.literal("flight"));

function gatewayChatCompletionsUrl(): string {
  const host =
    process.env.CONVEX_INTERNAL_AI_GATEWAY_HOST || PRODUCTION_GATEWAY_HOST;
  return `${host.replace(/\/$/, "")}/v1/chat/completions`;
}

async function downscaleBlobToPngBase64(blob: Blob): Promise<string> {
  const sharp = (await import("sharp")).default;
  const raw = Buffer.from(await blob.arrayBuffer());
  const png = await sharp(raw)
    .rotate()
    .resize({
      width: REF_MAX_EDGE,
      height: REF_MAX_EDGE,
      fit: "inside",
      withoutEnlargement: true,
    })
    .png()
    .toBuffer();
  return png.toString("base64");
}

function formatGatewayError(status: number, bodyText: string): string {
  try {
    const parsed = JSON.parse(bodyText) as {
      error?: { message?: string } | string;
      message?: string;
    };
    const msg =
      typeof parsed.error === "string"
        ? parsed.error
        : parsed.error?.message ?? parsed.message;
    if (msg) return `Convex AI Gateway ${status}: ${msg}`;
  } catch {
    // plain text body
  }
  const snippet = bodyText.trim().slice(0, 300);
  return `Convex AI Gateway ${status}${snippet ? `: ${snippet}` : ""}`;
}

/**
 * Generate a single illustration pose via Convex AI Gateway (defaults to Gemini
 * 3.1 Flash Image; callers may pass Gemini 3 Pro Image for regeneration)
 * using the species' stored anatomy ref + style print, store the raw image in
 * Convex Storage, and return its signed URL for the Workflow post-pipeline.
 */
export const generateIllustrationPoseImage = action({
  args: {
    slug: v.string(),
    pose: poseValidator,
    prompt: v.string(),
    model: v.optional(v.string()),
    secret: v.optional(v.string()),
  },
  returns: v.object({
    storageId: v.id("_storage"),
    imageUrl: v.string(),
    model: v.string(),
  }),
  handler: async (
    ctx,
    args,
  ): Promise<{
    storageId: Id<"_storage">;
    imageUrl: string;
    model: string;
  }> => {
    const expectedSecret = process.env.ILLUSTRATION_PIPELINE_SECRET;
    const hasValidSecret = Boolean(
      args.secret && expectedSecret && args.secret === expectedSecret,
    );
    if (!hasValidSecret) {
      const isAdmin = await ctx.runQuery(api.admin.viewerIsAdmin, {});
      if (!isAdmin) {
        throw new Error("Unauthorized");
      }
    }

    const [anatomyId, styleId]: [Id<"_storage"> | null, Id<"_storage"> | null] =
      await Promise.all([
        ctx.runQuery(internal.illustrationPipeline.resolveAnatomyStorage, {
          slug: args.slug,
          pose: args.pose,
        }),
        ctx.runQuery(internal.illustrationPipeline.resolveStyleStorage, {
          key: args.pose,
        }),
      ]);

    if (!anatomyId) {
      throw new Error(`Missing ${args.pose} anatomy ref for ${args.slug}`);
    }
    if (!styleId) {
      throw new Error(`Missing ${args.pose} style print ref`);
    }

    const [anatomyBlob, styleBlob] = await Promise.all([
      ctx.storage.get(anatomyId),
      ctx.storage.get(styleId),
    ]);
    if (!anatomyBlob) {
      throw new Error(`Anatomy blob missing for ${args.slug}/${args.pose}`);
    }
    if (!styleBlob) {
      throw new Error(`Style blob missing for ${args.pose}`);
    }

    const [anatomyB64, styleB64] = await Promise.all([
      downscaleBlobToPngBase64(anatomyBlob),
      downscaleBlobToPngBase64(styleBlob),
    ]);

    const modelId = args.model ?? DEFAULT_CONVEX_GATEWAY_IMAGE_MODEL;
    const token = await getServiceToken("ai-gateway");
    const response = await fetch(gatewayChatCompletionsUrl(), {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: modelId,
        modalities: ["image", "text"],
        messages: [
          {
            role: "user",
            content: [
              { type: "text", text: args.prompt },
              { type: "text", text: "IMAGE 1 (positive, anatomy):" },
              {
                type: "image_url",
                image_url: { url: `data:image/png;base64,${anatomyB64}` },
              },
              { type: "text", text: "IMAGE 2 (positive, style):" },
              {
                type: "image_url",
                image_url: { url: `data:image/png;base64,${styleB64}` },
              },
            ],
          },
        ],
      }),
    });

    const bodyText = await response.text();
    if (!response.ok) {
      throw new Error(formatGatewayError(response.status, bodyText));
    }

    let payload: unknown;
    try {
      payload = JSON.parse(bodyText);
    } catch {
      throw new Error("Convex AI Gateway returned non-JSON response");
    }

    const imageRef = extractGatewayImageUrl(payload);
    if (!imageRef) {
      throw new Error(
        `Convex AI Gateway (${modelId}) returned no image in response`,
      );
    }

    let outBytes: Uint8Array;
    let contentType = "image/png";
    const decoded = decodeImageDataUrl(imageRef);
    if (decoded) {
      outBytes = decoded.bytes;
      contentType = decoded.contentType;
    } else if (/^https?:\/\//i.test(imageRef)) {
      const imgRes = await fetch(imageRef);
      if (!imgRes.ok) {
        throw new Error(
          `Failed to download gateway image: ${imgRes.status}`,
        );
      }
      contentType = imgRes.headers.get("content-type") || "image/png";
      outBytes = new Uint8Array(await imgRes.arrayBuffer());
    } else {
      throw new Error("Unsupported image format returned by Convex AI Gateway");
    }

    const blob = new Blob([new Uint8Array(outBytes)], { type: contentType });
    const storageId = await ctx.storage.store(blob);
    const imageUrl = await ctx.storage.getUrl(storageId);
    if (!imageUrl) {
      throw new Error("Convex storage URL missing after upload");
    }

    return { storageId, imageUrl, model: modelId };
  },
});
