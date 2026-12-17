import type { ReactDoctorConfig } from "react-doctor/api";

const config = {
  ignore: {
    files: [
      // Local scratch/reference clone and generated code (mirrors eslint.config.mjs)
      "temp/**",
      "convex/_generated/**",
      "src/app/.well-known/**",
    ],
    overrides: [
      {
        // Hidden <audio aria-hidden="true"> elements play non-speech wild bird
        // vocalizations (Xeno-Canto recordings) with no spoken dialogue to caption.
        files: [
          "src/components/atlas/AtlasAudioControl.tsx",
          "src/components/atlas/AtlasPlaybackProvider.tsx",
        ],
        rules: ["react-doctor/media-has-caption"],
      },
      {
        // Intentionally sequential loops:
        // - convex/storageGc.ts: chunks orphan-storage deletions into sequential
        //   50-item mutations to respect Convex transaction limits & avoid OCC contention.
        // - IllustrationPipelinePanel.tsx: chunks anatomy seeding into sequential
        //   5-species HTTP calls with live progress to avoid serverless timeouts.
        // - src/lib/audio/generator.ts: offline CLI script iterating sequentially over
        //   species/synonyms to respect Xeno-Canto & Wikipedia API rate limits.
        files: [
          "convex/storageGc.ts",
          "src/app/*/admin/IllustrationPipelinePanel.tsx",
          "src/lib/audio/generator.ts",
        ],
        rules: ["react-doctor/async-await-in-loop"],
      },
    ],
  },
} satisfies ReactDoctorConfig;

export default config;
