import { z } from "zod";
import { api } from "@/lib/illustrations/pipeline-client";
import { handleAdminIllustrationRoute } from "@/lib/illustrations/route-helpers";

export const maxDuration = 300;

const shrinkAnatomyBodySchema = z.object({
  token: z.string().min(1),
  limit: z.number().optional(),
});

/**
 * Admin re-encode of oversized Anatomy references.
 * Auth here; shrink logic stays in the Convex action.
 */
export async function POST(request: Request) {
  return handleAdminIllustrationRoute(
    request,
    {
      schema: shrinkAnatomyBodySchema,
      invalidBodyMessage: "token required",
      fallbackErrorMessage: "Anatomy shrink failed",
    },
    (body, client) =>
      client.action(api.illustrationAnatomy.shrinkOversizedAnatomyRefs, {
        limit: body.limit,
      }),
  );
}
