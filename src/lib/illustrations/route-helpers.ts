import type { ConvexHttpClient } from "convex/browser";
import type { z } from "zod";
import { requireAdminPipelineClient } from "./require-admin";

/**
 * Shared request envelope for admin `/api/illustrations/*` POST routes:
 * JSON parse + Zod validation → Convex admin auth → optional AI Gateway key check → JSON response.
 */
export async function handleAdminIllustrationRoute<
  TSchema extends z.ZodType<{ token: string }>,
>(
  request: Request,
  options: {
    schema: TSchema;
    invalidBodyMessage: string;
    fallbackErrorMessage: string;
    requireAiGateway?: boolean;
  },
  run: (
    body: z.infer<TSchema>,
    client: ConvexHttpClient,
  ) => Promise<unknown>,
): Promise<Response> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return Response.json(
      { error: options.invalidBodyMessage },
      { status: 401 },
    );
  }

  const parsed = options.schema.safeParse(raw);
  if (!parsed.success) {
    return Response.json(
      { error: options.invalidBodyMessage },
      { status: 401 },
    );
  }

  const auth = await requireAdminPipelineClient(parsed.data.token);
  if (!auth.ok) return auth.response;

  if (options.requireAiGateway && !process.env.AI_GATEWAY_API_KEY) {
    return Response.json(
      { error: "AI_GATEWAY_API_KEY required for Gemini image edit" },
      { status: 500 },
    );
  }

  try {
    const result = await run(parsed.data, auth.client);
    return Response.json(result);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : options.fallbackErrorMessage;
    return Response.json({ error: message }, { status: 500 });
  }
}
