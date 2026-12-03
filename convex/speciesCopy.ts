"use node";

import { convexGateway } from "@convex-dev/ai-sdk-provider";
import { generateText, Output } from "ai";
import { v } from "convex/values";
import { z } from "zod";
import { internalAction } from "./_generated/server";
import { habitatValidator, zooExhibitMetadataValidator } from "./lib/habitat";
import { buildSpeciesCopyPrompt } from "./lib/speciesCopyPrompt";

const COPY_MODEL = "x-ai/grok-4.20";

const speciesCopySchema = z.object({
  descriptionEn: z.string(),
  descriptionJa: z.string(),
  descriptionZhTw: z.string(),
  spottingTipsEn: z.string(),
  spottingTipsJa: z.string(),
  spottingTipsZhTw: z.string(),
});

/** Generate trilingual field-guide copy via Convex AI Gateway. */
export const generateSpeciesCopy = internalAction({
  args: {
    sciName: v.string(),
    comNameEn: v.string(),
    comNameJa: v.string(),
    comNameZhTw: v.string(),
    habitat: v.optional(habitatValidator),
    ...zooExhibitMetadataValidator.omit("zooUrl").fields,
  },
  returns: v.object({
    descriptionEn: v.string(),
    descriptionJa: v.string(),
    descriptionZhTw: v.string(),
    spottingTipsEn: v.string(),
    spottingTipsJa: v.string(),
    spottingTipsZhTw: v.string(),
  }),
  handler: async (_ctx, input) => {
    const { output } = await generateText({
      model: convexGateway(COPY_MODEL),
      output: Output.object({ schema: speciesCopySchema }),
      prompt: buildSpeciesCopyPrompt(input),
    });

    if (!output) {
      throw new Error(`No structured copy for ${input.sciName}`);
    }
    return output;
  },
});
