/**
 * Per-pose post-pipeline: download → fal (or cream-key) mat → sharp mask → verify → stage.
 */
import { FatalError } from "workflow";

export type PoseWorkflowInput = {
  customId: string;
  imageUrl: string;
  sciName: string;
  comNameEn: string;
};

export async function processIllustrationPose(input: PoseWorkflowInput) {
  "use workflow";

  let markedFailed = false;
  try {
    const bytes = await downloadResultImage(input.imageUrl);
    const matted = await matteWithFal(bytes);
    const processed = await cropAndMask(matted);

    const { parseIllustrationCustomId } = await import(
      "../convex/lib/illustrationCustomId"
    );
    const { pose } = parseIllustrationCustomId(input.customId);

    let verified = await verifyWithVision({
      pngBytes: processed.png,
      sciName: input.sciName,
      comNameEn: input.comNameEn,
      pose,
    });
    // Retry verify once before failing the species closed.
    if (!verified.ok) {
      verified = await verifyWithVision({
        pngBytes: processed.png,
        sciName: input.sciName,
        comNameEn: input.comNameEn,
        pose,
      });
    }
    if (!verified.ok) {
      markedFailed = true;
      await failSpecies(input.customId, verified.reason);
      throw new FatalError(verified.reason ?? "verify failed");
    }
    await stagePose({
      customId: input.customId,
      pngBytes: processed.png,
      mask: processed.mask,
      dims: processed.dims,
    });
    return { customId: input.customId, status: "staged" as const };
  } catch (err) {
    if (!markedFailed) {
      const reason =
        err instanceof Error ? err.message : "illustration workflow failed";
      await failSpecies(input.customId, reason);
    }
    throw err;
  }
}

async function downloadResultImage(url: string): Promise<ArrayBuffer> {
  "use step";
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Download failed: ${res.status}`);
  }
  return await res.arrayBuffer();
}

async function matteWithFal(bytes: ArrayBuffer): Promise<ArrayBuffer> {
  "use step";
  try {
    const matted = await matteViaFal(bytes);
    return await repairMatteHoles(bytes, matted);
  } catch (err) {
    const detail = falErrorDetail(err);
    console.warn("fal matting failed; falling back to cream-key", detail);
    return await matteViaCreamKey(bytes);
  }
}

async function repairMatteHoles(
  rawBytes: ArrayBuffer,
  mattedBytes: ArrayBuffer,
): Promise<ArrayBuffer> {
  const [{ default: sharp }, { restoreEnclosedMatteHolesRgba }] =
    await Promise.all([
      import("sharp"),
      import("../src/lib/illustrations/cream-matte"),
    ]);

  const { data: mattedData, info } = await sharp(Buffer.from(mattedBytes))
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { data: rawData } = await sharp(Buffer.from(rawBytes))
    .resize(info.width, info.height, { fit: "fill" })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const repaired = restoreEnclosedMatteHolesRgba(
    new Uint8Array(rawData),
    new Uint8Array(mattedData),
    info.width,
    info.height,
  );
  const png = await sharp(Buffer.from(repaired), {
    raw: { width: info.width, height: info.height, channels: 4 },
  })
    .png()
    .toBuffer();
  return png.buffer.slice(
    png.byteOffset,
    png.byteOffset + png.byteLength,
  ) as ArrayBuffer;
}

function falErrorDetail(err: unknown): string {
  if (err && typeof err === "object") {
    const body = "body" in err ? err.body : undefined;
    if (body && typeof body === "object" && body !== null && "detail" in body) {
      return String(body.detail);
    }
    if ("message" in err && typeof err.message === "string") {
      return err.message;
    }
  }
  return String(err);
}

async function matteViaFal(bytes: ArrayBuffer): Promise<ArrayBuffer> {
  const { fal } = await import("@fal-ai/client");
  const key = process.env.FAL_KEY;
  if (!key) {
    throw new Error("FAL_KEY not set");
  }
  fal.config({ credentials: key });

  const dataUrl = `data:image/png;base64,${Buffer.from(bytes).toString("base64")}`;
  const result = await fal.subscribe("fal-ai/birefnet/v2", {
    input: {
      image_url: dataUrl,
      model: "Matting",
      output_format: "png",
    },
  });
  const outUrl = (result.data as { image?: { url?: string } })?.image?.url;
  if (!outUrl) throw new Error("fal BiRefNet returned no image URL");
  const res = await fetch(outUrl);
  if (!res.ok) throw new Error(`fal download failed: ${res.status}`);
  return await res.arrayBuffer();
}

async function matteViaCreamKey(bytes: ArrayBuffer): Promise<ArrayBuffer> {
  const sharp = (await import("sharp")).default;
  const { applyCreamKeyRgba } = await import(
    "../src/lib/illustrations/cream-matte"
  );

  const image = sharp(Buffer.from(bytes)).ensureAlpha();
  const { data, info } = await image
    .raw()
    .toBuffer({ resolveWithObject: true });
  const rgba = applyCreamKeyRgba(
    new Uint8Array(data),
    info.width,
    info.height,
  );
  const png = await sharp(Buffer.from(rgba), {
    raw: { width: info.width, height: info.height, channels: 4 },
  })
    .png()
    .toBuffer();
  return png.buffer.slice(
    png.byteOffset,
    png.byteOffset + png.byteLength,
  ) as ArrayBuffer;
}

async function cropAndMask(matted: ArrayBuffer): Promise<{
  png: Buffer;
  mask: { w: number; h: number; bits: string };
  dims: number[];
}> {
  "use step";
  const { processCutoutImage } = await import("../convex/lib/imageProcessing");
  return processCutoutImage(matted);
}

async function verifyWithVision(input: {
  pngBytes: Buffer;
  sciName: string;
  comNameEn: string;
  pose: "perch" | "flight";
}): Promise<{ ok: boolean; reason?: string }> {
  "use step";
  const [
    { generateObject },
    { createXai },
    { default: sharp },
    { verifyResultSchema, passesIllustrationVerify },
  ] = await Promise.all([
    import("ai"),
    import("@ai-sdk/xai"),
    import("sharp"),
    import("../src/lib/admin/illustration-verify"),
  ]);

  const apiKey = process.env.XAI_API_KEY;
  if (!apiKey) {
    return { ok: false, reason: "XAI_API_KEY required for vision verify" };
  }

  // Composite transparent cutouts onto warm paper cream so vision models
  // do not render transparent regions as black, and keep payload compact.
  const visionPng = await sharp(input.pngBytes)
    .flatten({ background: { r: 246, g: 241, b: 230 } })
    .resize({ width: 1280, height: 1280, fit: "inside", withoutEnlargement: true })
    .png()
    .toBuffer();

  const poseNote =
    input.pose === "flight"
      ? "This is a FLIGHT pose: both wings should be visible/extended. Legs may be tucked (count 0–2)."
      : "This is a PERCHED side/profile pose: often only ONE wing and ONE leg are visible — that is OK.";

  const xai = createXai({ apiKey });
  try {
    const { object } = await generateObject({
      // Direct xAI — Gateway routes grok-4.1-fast* vision via Vertex and 400s.
      model: xai("grok-4-fast"),
      schema: verifyResultSchema,
      messages: [
        {
          role: "user",
          content: [
            {
              type: "text",
              text: `You are a rigorous ornithologist examining a stylized kachō-e woodblock-style bird illustration. The bird is intended to be a ${input.comNameEn} (${input.sciName}).

${poseNote}

Respond with JSON fields only. Be honest: if the species looks wrong, set matchesTarget false. Only set hasStickOrPerch true if a visible drawn stick, twig, branch, or perch is actually rendered in the image (curled toes grasping empty air is expected and is NOT a stick/perch). Count only body parts that are clearly visible.
If there are no anatomy problems, set anatomyIssues to an empty string (not the word "none").`,
            },
            { type: "file", data: visionPng, mediaType: "image/png" },
          ],
        },
      ],
    });

    if (!passesIllustrationVerify(object, input.pose)) {
      return {
        ok: false,
        reason: `verify rejected: matches=${object.matchesTarget} wings=${object.wingCount} legs=${object.legCount} perch=${object.hasStickOrPerch} issues=${object.anatomyIssues}`,
      };
    }
    return { ok: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { ok: false, reason: `verify API error: ${message}` };
  }
}

async function pipelineStorage() {
  const [{ pipelineClient, pipelineSecret }, { createPipelineStorage }] =
    await Promise.all([
      import("../src/lib/illustrations/pipeline-client"),
      import("../src/lib/illustrations/pipeline-storage"),
    ]);
  return createPipelineStorage({
    client: pipelineClient(),
    secret: pipelineSecret(),
  });
}

async function stagePose(input: {
  customId: string;
  pngBytes: Buffer;
  mask: { w: number; h: number; bits: string };
  dims: number[];
}): Promise<void> {
  "use step";
  const { parseIllustrationCustomId } = await import(
    "../convex/lib/illustrationCustomId"
  );

  const { slug, pose } = parseIllustrationCustomId(input.customId);
  const storage = await pipelineStorage();
  await storage.stagePose({
    slug,
    pose,
    pngBytes: input.pngBytes,
    mask: input.mask,
    dims: input.dims,
  });
}

async function failSpecies(customId: string, reason?: string): Promise<void> {
  "use step";
  if (
    !process.env.ILLUSTRATION_PIPELINE_SECRET ||
    !process.env.NEXT_PUBLIC_CONVEX_URL
  ) {
    return;
  }

  const { parseIllustrationCustomId } = await import(
    "../convex/lib/illustrationCustomId"
  );
  const { slug } = parseIllustrationCustomId(customId);
  const storage = await pipelineStorage();
  await storage.failPose({ slug, reason });
}
