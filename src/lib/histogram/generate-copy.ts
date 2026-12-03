import { spawnSync } from "node:child_process";
import type { SpeciesHabitat, ZooGarden } from "../../../convex/lib/habitat";
import type { SpeciesCopy } from "./copy-plan";
import type { GuideSpeciesSeed } from "./seed-plan";

export type GenerateCopyInput = Pick<
  GuideSpeciesSeed,
  "sciName" | "comNameEn" | "comNameJa" | "comNameZhTw"
> & {
  habitat?: SpeciesHabitat;
  zooGarden?: ZooGarden;
  zooAreaEn?: string;
  zooAreaJa?: string;
  zooAreaZhTw?: string;
};

/** Call Convex AI Gateway (`speciesCopy:generateSpeciesCopy`) for trilingual copy. */
export async function generateSpeciesCopy(
  input: GenerateCopyInput,
): Promise<SpeciesCopy> {
  const argsJson = JSON.stringify({
    sciName: input.sciName,
    comNameEn: input.comNameEn,
    comNameJa: input.comNameJa,
    comNameZhTw: input.comNameZhTw,
    ...(input.habitat ? { habitat: input.habitat } : {}),
    ...(input.zooGarden ? { zooGarden: input.zooGarden } : {}),
    ...(input.zooAreaEn ? { zooAreaEn: input.zooAreaEn } : {}),
    ...(input.zooAreaJa ? { zooAreaJa: input.zooAreaJa } : {}),
    ...(input.zooAreaZhTw ? { zooAreaZhTw: input.zooAreaZhTw } : {}),
  });
  const result = spawnSync(
    "pnpm",
    ["exec", "convex", "run", "speciesCopy:generateSpeciesCopy", argsJson],
    {
      encoding: "utf8",
      env: process.env,
      maxBuffer: 10 * 1024 * 1024,
    },
  );
  if (result.status !== 0) {
    throw new Error(
      result.stderr?.trim() ||
        result.stdout?.trim() ||
        `Convex AI Gateway copy generation failed for ${input.sciName}`,
    );
  }
  const stdout = result.stdout.trim();
  const jsonStart = stdout.indexOf("{");
  if (jsonStart === -1) {
    throw new Error(`No structured copy for ${input.sciName}`);
  }
  return JSON.parse(stdout.slice(jsonStart)) as SpeciesCopy;
}
