import { revalidateTag } from "next/cache";
import { start } from "workflow/api";
import { processIllustrationPose } from "../../../workflows/generate-illustration-pose";
import type { Id } from "../../../convex/_generated/dataModel";
import type {
  IllustrationAnatomySeedAdapters,
  IllustrationGenerateAdapters,
  IllustrationRejectRegenAdapters,
} from "./ops";
import {
  api,
  pipelineClient,
  pipelineSecret,
} from "./pipeline-client";
import { createPipelineStorage } from "./pipeline-storage";

function authedPipelineClient(token: string) {
  const client = pipelineClient();
  client.setAuth(token);
  return client;
}

/** Background Cache Components tag bust (stale-while-revalidate). */
function revalidateAtlasTags(tags: string[]): void {
  for (const tag of tags) {
    revalidateTag(tag, "max");
  }
}

/** Wire Convex anatomy ensure actions for the seed-anatomy HTTP entrypoint. */
export function createIllustrationAnatomySeedAdapters(
  token: string,
  client: ReturnType<typeof pipelineClient> = authedPipelineClient(token),
): IllustrationAnatomySeedAdapters {
  return {
    ensure: async ({ slug, sciName, comNameEn, pose }) => {
      const args = { slug, sciName, comNameEn };
      if (pose === "flight") {
        return client.action(
          api.illustrationAnatomy.ensureFlightAnatomyFromCommons,
          args,
        );
      }
      return client.action(
        api.illustrationAnatomy.ensureAnatomyFromWikipedia,
        args,
      );
    },
    delay: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  };
}

/** Wire real Convex / Gemini / Workflow adapters for the generate HTTP entrypoint. */
export function createIllustrationGenerateAdapters(
  token: string,
  client: ReturnType<typeof pipelineClient> = authedPipelineClient(token),
): IllustrationGenerateAdapters {
  const storage = createPipelineStorage({
    client,
    secret: pipelineSecret(),
  });

  return {
    prepare: async (input) =>
      client.mutation(api.illustrationPipeline.prepareIllustrationGenerate, {
        limit: input.limit ?? 20,
        slugs: input.slugs,
        poses: input.poses,
      }),
    generateImage: async ({ slug, pose, prompt, model }) => {
      const { imageUrl } = await client.action(
        api.illustrationGenerate.generateIllustrationPoseImage,
        { slug, pose, prompt, model },
      );
      return { imageUrl };
    },
    startWorkflow: async (input) => {
      await start(processIllustrationPose, [input]);
    },
    failPose: async ({ slug, reason }) => {
      await storage.failPose({ slug, reason });
    },
    revalidateTags: revalidateAtlasTags,
  };
}

/** Generate adapters plus Convex reject for reject-and-regenerate ops. */
export function createIllustrationRejectRegenAdapters(
  token: string,
  client: ReturnType<typeof pipelineClient> = authedPipelineClient(token),
): IllustrationRejectRegenAdapters {
  return {
    ...createIllustrationGenerateAdapters(token, client),
    reject: async (input) =>
      client.mutation(api.illustrationPipeline.rejectAndRegenerate, {
        speciesId: input.speciesId as Id<"species">,
        pose: input.pose,
      }),
  };
}
