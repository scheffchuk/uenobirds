import { describe, expect, it, vi } from "vitest";
import {
  GEMINI_ILLUSTRATION_MODEL,
  GEMINI_ILLUSTRATION_PRO_MODEL,
  generateIllustrations,
  rejectAndRegenerateIllustrations,
  seedAnatomyReferences,
  type IllustrationGenerateAdapters,
  type IllustrationPose,
  type IllustrationRejectRegenAdapters,
  type IllustrationAnatomySeedAdapters,
  type PreparedGenerateRequest,
} from "./ops";

const sampleRequest = (
  overrides: Partial<PreparedGenerateRequest> = {},
): PreparedGenerateRequest => ({
  customId: "mejiro:perch",
  prompt: "draw mejiro perch",
  images: [
    { imageUrl: "https://example.com/anatomy/perch/mejiro" },
    { imageUrl: "https://example.com/style/perch" },
  ],
  slug: "mejiro",
  pose: "perch",
  sciName: "Zosterops japonicus",
  comNameEn: "Japanese White-eye",
  ...overrides,
});

function stubAdapters(
  overrides: Partial<IllustrationGenerateAdapters> = {},
): IllustrationGenerateAdapters & {
  generatedModels: string[];
  failPoseCalls: Array<{ slug: string; reason: string }>;
  startedWorkflows: string[];
  revalidatedTags: string[];
} {
  const generatedModels: string[] = [];
  const failPoseCalls: Array<{ slug: string; reason: string }> = [];
  const startedWorkflows: string[] = [];
  const revalidatedTags: string[] = [];
  return {
    generatedModels,
    failPoseCalls,
    startedWorkflows,
    revalidatedTags,
    prepare: vi.fn(async () => ({
      requests: [sampleRequest()],
      skipped: [] as string[],
    })),
    generateImage: vi.fn(async ({ model }) => {
      generatedModels.push(model);
      return {
        imageUrl: "https://storage.example/interim.png",
      };
    }),
    startWorkflow: vi.fn(async (input) => {
      startedWorkflows.push(input.customId);
    }),
    failPose: vi.fn(async (input) => {
      failPoseCalls.push(input);
    }),
    revalidateTags: vi.fn(async (tags) => {
      revalidatedTags.push(...tags);
    }),
    ...overrides,
  };
}

describe("generateIllustrations", () => {
  it("reports empty slice when prepare yields no requests", async () => {
    const adapters = stubAdapters({
      prepare: async () => ({
        requests: [],
        skipped: ["uguisu"],
        emptyReason: "No Guide species with pose-matched Anatomy references",
      }),
    });

    const result = await generateIllustrations({ limit: 20 }, adapters);

    expect(result).toEqual({
      ok: true,
      mode: "gemini",
      model: GEMINI_ILLUSTRATION_MODEL,
      requestCount: 0,
      started: 0,
      failed: 0,
      failures: [],
      skipped: ["uguisu"],
      message: "No Guide species with pose-matched Anatomy references",
    });
    expect(adapters.generateImage).not.toHaveBeenCalled();
    expect(adapters.revalidatedTags).toEqual([]);
  });

  it("starts Workflow for each successful Gemini edit on the default Flash tier", async () => {
    const adapters = stubAdapters({
      prepare: async () => ({
        requests: [
          sampleRequest({ customId: "mejiro:perch", pose: "perch" }),
          sampleRequest({
            customId: "mejiro:flight",
            pose: "flight",
            images: [
              { imageUrl: "https://example.com/anatomy/flight/mejiro" },
              { imageUrl: "https://example.com/style/flight" },
            ],
          }),
        ],
        skipped: [],
      }),
    });

    const result = await generateIllustrations(
      { slugs: ["mejiro"], poses: ["perch", "flight"] },
      adapters,
    );

    expect(result.started).toBe(2);
    expect(result.failed).toBe(0);
    expect(result.requestCount).toBe(2);
    expect(result.mode).toBe("gemini");
    expect(result.model).toBe("google/gemini-3.1-flash-image");
    expect(adapters.generatedModels).toEqual([
      GEMINI_ILLUSTRATION_MODEL,
      GEMINI_ILLUSTRATION_MODEL,
    ]);
    expect(adapters.startedWorkflows.sort()).toEqual([
      "mejiro:flight",
      "mejiro:perch",
    ]);
    expect(adapters.revalidatedTags).toEqual([
      "guide-species",
      "species:mejiro",
    ]);
  });

  it("passes an explicit model override through to generateImage and result", async () => {
    const adapters = stubAdapters();

    const result = await generateIllustrations(
      { slugs: ["mejiro"], model: GEMINI_ILLUSTRATION_PRO_MODEL },
      adapters,
    );

    expect(result.model).toBe(GEMINI_ILLUSTRATION_PRO_MODEL);
    expect(adapters.generatedModels).toEqual([GEMINI_ILLUSTRATION_PRO_MODEL]);
  });

  it("marks failed closed when Gemini edit throws", async () => {
    const adapters = stubAdapters({
      generateImage: async () => {
        throw new Error("gateway timeout");
      },
    });

    const result = await generateIllustrations({ slugs: ["mejiro"] }, adapters);

    expect(result.started).toBe(0);
    expect(result.failed).toBe(1);
    expect(result.failures).toEqual(["mejiro:perch: gateway timeout"]);
    expect(adapters.failPoseCalls).toEqual([
      { slug: "mejiro", reason: "gateway timeout" },
    ]);
    expect(adapters.startedWorkflows).toEqual([]);
    expect(adapters.revalidatedTags).toEqual([]);
  });

  it("counts mixed started and failed across a slice", async () => {
    const adapters = stubAdapters({
      prepare: async () => ({
        requests: [
          sampleRequest({
            customId: "mejiro:perch",
            slug: "mejiro",
            prompt: "draw mejiro perch",
          }),
          sampleRequest({
            customId: "suzume:perch",
            slug: "suzume",
            prompt: "draw suzume perch",
            sciName: "Passer montanus",
            comNameEn: "Eurasian Tree Sparrow",
          }),
        ],
        skipped: ["kawasemi"],
      }),
      generateImage: async ({ prompt }) => {
        if (prompt.includes("mejiro")) {
          throw new Error("bad anatomy");
        }
        return { imageUrl: "https://storage.example/ok.png" };
      },
    });

    const result = await generateIllustrations({ limit: 2 }, adapters);

    expect(result).toMatchObject({
      requestCount: 2,
      started: 1,
      failed: 1,
      skipped: ["kawasemi"],
    });
    expect(adapters.failPoseCalls.map((c) => c.slug)).toEqual(["mejiro"]);
    expect(adapters.startedWorkflows).toEqual(["suzume:perch"]);
    expect(adapters.revalidatedTags).toEqual([
      "guide-species",
      "species:suzume",
    ]);
  });

  it("busts each successful Slug once when a slice spans multiple species", async () => {
    const adapters = stubAdapters({
      prepare: async () => ({
        requests: [
          sampleRequest({
            customId: "mejiro:perch",
            slug: "mejiro",
            pose: "perch",
          }),
          sampleRequest({
            customId: "mejiro:flight",
            slug: "mejiro",
            pose: "flight",
          }),
          sampleRequest({
            customId: "suzume:perch",
            slug: "suzume",
            pose: "perch",
            sciName: "Passer montanus",
            comNameEn: "Eurasian Tree Sparrow",
          }),
        ],
        skipped: [],
      }),
    });

    await generateIllustrations({ limit: 3 }, adapters);

    expect(adapters.revalidatedTags.sort()).toEqual([
      "guide-species",
      "species:mejiro",
      "species:suzume",
    ]);
  });
});

function stubRejectRegenAdapters(
  overrides: Partial<IllustrationRejectRegenAdapters> = {},
): IllustrationRejectRegenAdapters & {
  rejectCalls: Array<{ speciesId: string; pose?: "perch" | "flight" }>;
  prepareInputs: Array<{
    slugs?: string[];
    poses?: Array<"perch" | "flight">;
    limit?: number;
    model?: string;
  }>;
  generatedModels: string[];
  startedWorkflows: string[];
  revalidatedTags: string[];
} {
  const rejectCalls: Array<{
    speciesId: string;
    pose?: "perch" | "flight";
  }> = [];
  const prepareInputs: Array<{
    slugs?: string[];
    poses?: Array<"perch" | "flight">;
    limit?: number;
    model?: string;
  }> = [];
  const generatedModels: string[] = [];
  const startedWorkflows: string[] = [];
  const revalidatedTags: string[] = [];
  return {
    rejectCalls,
    prepareInputs,
    generatedModels,
    startedWorkflows,
    revalidatedTags,
    reject: vi.fn(async (input) => {
      rejectCalls.push(input);
      const poses: IllustrationPose[] = input.pose
        ? [input.pose]
        : ["perch", "flight"];
      return { slug: "mejiro", poses };
    }),
    prepare: vi.fn(async (input) => {
      prepareInputs.push(input);
      const poses: IllustrationPose[] = input.poses ?? ["perch", "flight"];
      return {
        requests: poses.map((pose) =>
          sampleRequest({
            customId: `mejiro:${pose}`,
            pose,
            slug: "mejiro",
          }),
        ),
        skipped: [],
      };
    }),
    generateImage: vi.fn(async ({ model }) => {
      generatedModels.push(model);
      return {
        imageUrl: "https://storage.example/interim.png",
      };
    }),
    startWorkflow: vi.fn(async (input) => {
      startedWorkflows.push(input.customId);
    }),
    failPose: vi.fn(async () => {}),
    revalidateTags: vi.fn(async (tags) => {
      revalidatedTags.push(...tags);
    }),
    ...overrides,
  };
}

describe("rejectAndRegenerateIllustrations", () => {
  it("rejects the pair then regenerates both poses on the Pro tier", async () => {
    const adapters = stubRejectRegenAdapters();

    const result = await rejectAndRegenerateIllustrations(
      { speciesId: "species-mejiro" },
      adapters,
    );

    expect(adapters.rejectCalls).toEqual([{ speciesId: "species-mejiro" }]);
    expect(adapters.prepareInputs).toEqual([
      {
        slugs: ["mejiro"],
        poses: ["perch", "flight"],
        limit: 1,
        model: GEMINI_ILLUSTRATION_PRO_MODEL,
      },
    ]);
    expect(result).toMatchObject({
      ok: true,
      mode: "gemini",
      model: "google/gemini-3-pro-image",
      started: 2,
      failed: 0,
      requestCount: 2,
    });
    expect(adapters.generatedModels).toEqual([
      GEMINI_ILLUSTRATION_PRO_MODEL,
      GEMINI_ILLUSTRATION_PRO_MODEL,
    ]);
    expect(adapters.startedWorkflows.sort()).toEqual([
      "mejiro:flight",
      "mejiro:perch",
    ]);
    expect(adapters.revalidatedTags).toEqual([
      "guide-species",
      "species:mejiro",
    ]);
  });

  it("rejects a single pose then regenerates only that pose on the Pro tier", async () => {
    const adapters = stubRejectRegenAdapters();

    const result = await rejectAndRegenerateIllustrations(
      { speciesId: "species-mejiro", pose: "flight" },
      adapters,
    );

    expect(adapters.rejectCalls).toEqual([
      { speciesId: "species-mejiro", pose: "flight" },
    ]);
    expect(adapters.prepareInputs).toEqual([
      {
        slugs: ["mejiro"],
        poses: ["flight"],
        limit: 1,
        model: GEMINI_ILLUSTRATION_PRO_MODEL,
      },
    ]);
    expect(result).toMatchObject({
      model: GEMINI_ILLUSTRATION_PRO_MODEL,
      started: 1,
      failed: 0,
      requestCount: 1,
    });
    expect(adapters.generatedModels).toEqual([GEMINI_ILLUSTRATION_PRO_MODEL]);
    expect(adapters.startedWorkflows).toEqual(["mejiro:flight"]);
    expect(adapters.revalidatedTags).toEqual([
      "guide-species",
      "species:mejiro",
    ]);
  });

  it("does not generate when reject fails", async () => {
    const adapters = stubRejectRegenAdapters({
      reject: async () => {
        throw new Error("Species not found");
      },
    });

    await expect(
      rejectAndRegenerateIllustrations(
        { speciesId: "missing" },
        adapters,
      ),
    ).rejects.toThrow("Species not found");

    expect(adapters.prepareInputs).toEqual([]);
    expect(adapters.startedWorkflows).toEqual([]);
    expect(adapters.revalidatedTags).toEqual([]);
  });

  it("does not bust Atlas tags when regenerate slice fails entirely", async () => {
    const adapters = stubRejectRegenAdapters({
      generateImage: async () => {
        throw new Error("gateway timeout");
      },
    });

    const result = await rejectAndRegenerateIllustrations(
      { speciesId: "species-mejiro", pose: "flight" },
      adapters,
    );

    expect(result.started).toBe(0);
    expect(result.failed).toBe(1);
    expect(adapters.revalidatedTags).toEqual([]);
  });
});

function stubAnatomySeedAdapters(
  overrides: Partial<IllustrationAnatomySeedAdapters> = {},
): IllustrationAnatomySeedAdapters & {
  ensureCalls: Array<{ slug: string; pose: IllustrationPose }>;
} {
  const ensureCalls: Array<{ slug: string; pose: IllustrationPose }> = [];
  return {
    ensureCalls,
    ensure: vi.fn(async (input) => {
      ensureCalls.push({ slug: input.slug, pose: input.pose });
      return { storageId: `stor-${input.slug}`, source: "stub" };
    }),
    delay: vi.fn(async () => {}),
    ...overrides,
  };
}

describe("seedAnatomyReferences", () => {
  it("reports ok and failed counts for a perch Anatomy reference slice", async () => {
    const adapters = stubAnatomySeedAdapters({
      ensure: async (input) => {
        adapters.ensureCalls.push({ slug: input.slug, pose: input.pose });
        if (input.slug === "suzume") return { error: "no photo" };
        return { storageId: "stor-mejiro", source: "wikipedia" };
      },
    });

    const result = await seedAnatomyReferences(
      {
        pose: "perch",
        species: [
          {
            slug: "mejiro",
            sciName: "Zosterops japonicus",
            comNameEn: "Japanese White-eye",
          },
          {
            slug: "suzume",
            sciName: "Passer montanus",
            comNameEn: "Eurasian Tree Sparrow",
          },
        ],
      },
      adapters,
    );

    expect(result).toEqual({
      ok: 1,
      failed: 1,
      failures: ["suzume: no photo"],
    });
    expect(adapters.ensureCalls).toEqual([
      { slug: "mejiro", pose: "perch" },
      { slug: "suzume", pose: "perch" },
    ]);
    expect(adapters.delay).not.toHaveBeenCalled();
  });

  it("paces between flight Anatomy reference ensures", async () => {
    const delayMs: number[] = [];
    const adapters = stubAnatomySeedAdapters({
      delay: async (ms) => {
        delayMs.push(ms);
      },
    });

    const result = await seedAnatomyReferences(
      {
        pose: "flight",
        species: [
          {
            slug: "mejiro",
            sciName: "Zosterops japonicus",
            comNameEn: "Japanese White-eye",
          },
          {
            slug: "suzume",
            sciName: "Passer montanus",
            comNameEn: "Eurasian Tree Sparrow",
          },
        ],
      },
      adapters,
    );

    expect(result).toEqual({ ok: 2, failed: 0, failures: [] });
    expect(adapters.ensureCalls).toEqual([
      { slug: "mejiro", pose: "flight" },
      { slug: "suzume", pose: "flight" },
    ]);
    expect(delayMs).toEqual([600]);
  });
});
