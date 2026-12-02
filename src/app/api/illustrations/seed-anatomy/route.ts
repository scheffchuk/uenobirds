import { z } from "zod";
import { createIllustrationAnatomySeedAdapters } from "@/lib/illustrations/ops-adapters";
import { seedAnatomyReferences } from "@/lib/illustrations/ops";
import { handleAdminIllustrationRoute } from "@/lib/illustrations/route-helpers";

export const maxDuration = 300;

const seedAnatomyBodySchema = z.object({
  token: z.string().min(1),
  pose: z.enum(["perch", "flight"]),
  species: z.array(
    z.object({
      slug: z.string().min(1),
      sciName: z.string().min(1),
      comNameEn: z.string().min(1),
    }),
  ),
});

/**
 * Admin Anatomy reference seed for a Guide species slice (perch or flight).
 * Thin adapter over Illustration pipeline ops.
 */
export async function POST(request: Request) {
  return handleAdminIllustrationRoute(
    request,
    {
      schema: seedAnatomyBodySchema,
      invalidBodyMessage: "token, pose, and species required",
      fallbackErrorMessage: "Anatomy seed failed",
    },
    (body, client) =>
      seedAnatomyReferences(
        { pose: body.pose, species: body.species },
        createIllustrationAnatomySeedAdapters(body.token, client),
      ),
  );
}
