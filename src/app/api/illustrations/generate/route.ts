import { z } from "zod";
import { createIllustrationGenerateAdapters } from "@/lib/illustrations/ops-adapters";
import { generateIllustrations } from "@/lib/illustrations/ops";
import { handleAdminIllustrationRoute } from "@/lib/illustrations/route-helpers";

export const maxDuration = 300;

const poseSchema = z.enum(["perch", "flight"]);

const generateBodySchema = z.object({
  token: z.string().min(1),
  limit: z.number().optional(),
  slugs: z.array(z.string()).optional(),
  poses: z.array(poseSchema).optional(),
});

/**
 * Admin-triggered Gemini Flash Image generates for missing poses (default 20).
 * Thin adapter over Illustration pipeline ops.
 */
export async function POST(request: Request) {
  return handleAdminIllustrationRoute(
    request,
    {
      schema: generateBodySchema,
      invalidBodyMessage: "token required",
      fallbackErrorMessage: "Generate failed",
      requireAiGateway: true,
    },
    (body, client) =>
      generateIllustrations(
        {
          limit: body.limit,
          slugs: body.slugs,
          poses: body.poses,
        },
        createIllustrationGenerateAdapters(body.token, client),
      ),
  );
}
