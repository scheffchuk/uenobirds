import type { Id } from "../../../../convex/_generated/dataModel";
import type { IllustrationPose } from "../../../../convex/lib/illustrationCustomId";
import { scaleDims } from "../../../../convex/lib/maskBits";

async function postIllustrationJson<TResponse>(
  path: string,
  payload: Record<string, unknown>,
): Promise<TResponse> {
  const res = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const json = (await res.json()) as TResponse & { error?: string };
  if (!res.ok) {
    throw new Error(json.error ?? `HTTP ${res.status}`);
  }
  return json;
}

export type GenerateApiResult = {
  requestCount?: number;
  started?: number;
  failed?: number;
  failures?: string[];
  skipped?: string[];
  message?: string;
  model?: string;
};

export function callGenerateIllustrations(
  token: string,
  limit = 20,
): Promise<GenerateApiResult> {
  return postIllustrationJson<GenerateApiResult>(
    "/api/illustrations/generate",
    { token, limit },
  );
}

export type SeedAnatomyApiResult = {
  ok?: number;
  failed?: number;
  failures?: string[];
};

export function callSeedAnatomy(
  token: string,
  pose: IllustrationPose,
  species: Array<{ slug: string; sciName: string; comNameEn: string }>,
): Promise<SeedAnatomyApiResult> {
  return postIllustrationJson<SeedAnatomyApiResult>(
    "/api/illustrations/seed-anatomy",
    { token, pose, species },
  );
}

export type ShrinkAnatomyApiResult = {
  checked?: number;
  shrunk?: number;
  skipped?: number;
  errors?: string[];
};

export function callShrinkAnatomy(
  token: string,
  limit = 80,
): Promise<ShrinkAnatomyApiResult> {
  return postIllustrationJson<ShrinkAnatomyApiResult>(
    "/api/illustrations/shrink-anatomy",
    { token, limit },
  );
}

export function callRejectAndRegenerate(
  token: string,
  speciesId: Id<"species">,
  pose?: IllustrationPose,
): Promise<GenerateApiResult> {
  return postIllustrationJson<GenerateApiResult>(
    "/api/illustrations/reject-and-regenerate",
    { token, speciesId, pose },
  );
}

/** Upload a browser File to Convex Storage using a freshly generated upload URL. */
export async function uploadFileToConvex(
  generateUploadUrl: (args: Record<string, never>) => Promise<string>,
  file: File,
): Promise<Id<"_storage">> {
  const uploadUrl = await generateUploadUrl({});
  const result = await fetch(uploadUrl, {
    method: "POST",
    headers: { "Content-Type": file.type || "application/octet-stream" },
    body: file,
  });
  if (!result.ok) {
    throw new Error(`Upload failed (${result.status})`);
  }
  const json = (await result.json()) as { storageId: Id<"_storage"> };
  return json.storageId;
}

/** Measure a browser image File and normalize to the collage 560px long-edge scale. */
export function readScaledImageDims(file: File): Promise<number[]> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new window.Image();
    img.onload = () => {
      const dims = scaleDims(img.naturalWidth, img.naturalHeight);
      URL.revokeObjectURL(url);
      resolve(dims);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not read image dimensions"));
    };
    img.src = url;
  });
}
