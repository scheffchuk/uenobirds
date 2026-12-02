import type { ConvexHttpClient } from "convex/browser";
import type { z } from "zod";
import { requireAdminPipelineClient } from "./require-admin";

/**
 * Shared request envelope for admin `/api/illustrations/*` POST routes:
 * JSON parse + Zod validation → Convex admin auth → JSON response.
 */
export async function handleAdminIllustrationRoute<
  TSchema extends z.ZodType<{ token: string }>,
>(
  request: Request,
  options: {
    schema: TSchema;
    invalidBodyMessage: string;
    fallbackErrorMessage: string;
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

  try {
    const result = await run(parsed.data, auth.client);
    return Response.json(result);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : options.fallbackErrorMessage;
    return Response.json({ error: message }, { status: 500 });
  }
}
