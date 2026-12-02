import { z } from "zod";
import { createIllustrationRejectRegenAdapters } from "@/lib/illustrations/ops-adapters";
import { rejectAndRegenerateIllustrations } from "@/lib/illustrations/ops";
import { handleAdminIllustrationRoute } from "@/lib/illustrations/route-helpers";

export const maxDuration = 300;

const rejectRegenBodySchema = z.object({
  token: z.string().min(1),
  speciesId: z.string().min(1),
  pose: z.enum(["perch", "flight"]).optional(),
});

/**
 * Admin reject-and-regenerate (pair or single pose).
 * Thin adapter over Illustration pipeline ops — same generate family as /generate.
 */
export async function POST(request: Request) {
  return handleAdminIllustrationRoute(
    request,
    {
      schema: rejectRegenBodySchema,
      invalidBodyMessage: "token and speciesId required",
      fallbackErrorMessage: "Reject-and-regenerate failed",
      requireAiGateway: true,
    },
    (body, client) =>
      rejectAndRegenerateIllustrations(
        { speciesId: body.speciesId, pose: body.pose },
        createIllustrationRejectRegenAdapters(body.token, client),
      ),
  );
}
