import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

const requireAdminPipelineClient = vi.fn();

vi.mock("./require-admin", () => ({
  requireAdminPipelineClient: (...args: unknown[]) =>
    requireAdminPipelineClient(...args),
}));

import { handleAdminIllustrationRoute } from "./route-helpers";

const schema = z.object({
  token: z.string().min(1),
  limit: z.number().optional(),
});

function jsonRequest(body: string) {
  return new Request("http://localhost/api/illustrations/test", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
  });
}

describe("handleAdminIllustrationRoute", () => {
  beforeEach(() => {
    requireAdminPipelineClient.mockReset();
    vi.stubEnv("AI_GATEWAY_API_KEY", "test-gateway-key");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("returns 401 when JSON is malformed or fails schema validation", async () => {
    const res1 = await handleAdminIllustrationRoute(
      jsonRequest("not-json"),
      {
        schema,
        invalidBodyMessage: "token required",
        fallbackErrorMessage: "boom",
      },
      async () => ({ ok: true }),
    );
    expect(res1.status).toBe(401);
    await expect(res1.json()).resolves.toEqual({ error: "token required" });

    const res2 = await handleAdminIllustrationRoute(
      jsonRequest(JSON.stringify({ limit: 5 })),
      {
        schema,
        invalidBodyMessage: "token required",
        fallbackErrorMessage: "boom",
      },
      async () => ({ ok: true }),
    );
    expect(res2.status).toBe(401);
    await expect(res2.json()).resolves.toEqual({ error: "token required" });
    expect(requireAdminPipelineClient).not.toHaveBeenCalled();
  });

  it("returns auth failure response when viewer is not an admin", async () => {
    requireAdminPipelineClient.mockResolvedValue({
      ok: false,
      response: Response.json({ error: "Unauthorized" }, { status: 403 }),
    });

    const res = await handleAdminIllustrationRoute(
      jsonRequest(JSON.stringify({ token: "jwt" })),
      {
        schema,
        invalidBodyMessage: "token required",
        fallbackErrorMessage: "boom",
      },
      async () => ({ ok: true }),
    );

    expect(res.status).toBe(403);
    await expect(res.json()).resolves.toEqual({ error: "Unauthorized" });
  });

  it("returns 500 when AI_GATEWAY_API_KEY is missing and required", async () => {
    vi.stubEnv("AI_GATEWAY_API_KEY", "");
    requireAdminPipelineClient.mockResolvedValue({ ok: true, client: {} });

    const res = await handleAdminIllustrationRoute(
      jsonRequest(JSON.stringify({ token: "jwt" })),
      {
        schema,
        invalidBodyMessage: "token required",
        fallbackErrorMessage: "boom",
        requireAiGateway: true,
      },
      async () => ({ ok: true }),
    );

    expect(res.status).toBe(500);
    await expect(res.json()).resolves.toEqual({
      error: "AI_GATEWAY_API_KEY required for Gemini image edit",
    });
  });

  it("passes parsed body and authenticated client to the handler", async () => {
    const fakeClient = { tag: "convex-client" };
    requireAdminPipelineClient.mockResolvedValue({
      ok: true,
      client: fakeClient,
    });

    const run = vi.fn(async (body, client) => ({ body, client }));
    const res = await handleAdminIllustrationRoute(
      jsonRequest(JSON.stringify({ token: "jwt", limit: 10 })),
      {
        schema,
        invalidBodyMessage: "token required",
        fallbackErrorMessage: "boom",
        requireAiGateway: true,
      },
      run,
    );

    expect(res.status).toBe(200);
    expect(run).toHaveBeenCalledWith({ token: "jwt", limit: 10 }, fakeClient);
    await expect(res.json()).resolves.toEqual({
      body: { token: "jwt", limit: 10 },
      client: fakeClient,
    });
  });

  it("catches handler errors and returns 500 JSON", async () => {
    requireAdminPipelineClient.mockResolvedValue({ ok: true, client: {} });

    const res = await handleAdminIllustrationRoute(
      jsonRequest(JSON.stringify({ token: "jwt" })),
      {
        schema,
        invalidBodyMessage: "token required",
        fallbackErrorMessage: "fallback msg",
      },
      async () => {
        throw new Error("downstream exploded");
      },
    );

    expect(res.status).toBe(500);
    await expect(res.json()).resolves.toEqual({
      error: "downstream exploded",
    });
  });
});
