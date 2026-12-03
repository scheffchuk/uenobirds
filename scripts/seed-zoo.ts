import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { slugFromSciName } from "../convex/lib/slug";
import {
  dedupeZooAgainstWild,
  type ZooSpeciesSeed,
} from "../convex/lib/zooSeedPlan";

const root = resolve(import.meta.dirname, "..");

function main() {
  const dryRun = process.argv.includes("--dry-run");
  const prod = process.argv.includes("--prod");

  const wild = JSON.parse(
    readFileSync(resolve(root, "data/guide-species.json"), "utf8"),
  ) as Array<{ slug: string; sciName: string }>;
  const rawZoo = JSON.parse(
    readFileSync(resolve(root, "data/zoo-species.json"), "utf8"),
  ) as ZooSpeciesSeed[];

  for (const sp of rawZoo) {
    const expectedSlug = slugFromSciName(sp.sciName);
    if (sp.slug !== expectedSlug) {
      throw new Error(
        `Slug mismatch for ${sp.sciName}: got "${sp.slug}", expected "${expectedSlug}"`,
      );
    }
  }

  const wildSlugs = wild.map((w) => w.slug);
  const zoo = dedupeZooAgainstWild(rawZoo, wildSlugs);
  const skippedOverlap = rawZoo.length - zoo.length;

  console.log(
    `Ueno Zoo species: ${zoo.length}` +
      (skippedOverlap > 0 ? ` (${skippedOverlap} wild-overlap skipped)` : "") +
      (prod ? " [prod]" : "") +
      (dryRun ? " [dry-run]" : ""),
  );

  if (dryRun) {
    for (const sp of zoo) {
      const tag = sp.flightless ? " [flightless]" : "";
      console.log(`- ${sp.slug}: ${sp.comNameEn} / ${sp.comNameJa}${tag}`);
    }
    return;
  }

  if (process.env.NEXT_PUBLIC_CONVEX_URL || process.env.CONVEX_DEPLOYMENT) {
    const argsJson = JSON.stringify({ species: zoo });
    const convexArgs = ["exec", "convex", "run"];
    if (prod) convexArgs.push("--prod");
    convexArgs.push("species:seedZooSpecies", argsJson);

    const result = spawnSync("pnpm", convexArgs, {
      cwd: root,
      encoding: "utf8",
      env: process.env,
      maxBuffer: 10 * 1024 * 1024,
    });
    if (result.error || result.status !== 0) {
      console.error(
        result.error?.message ||
          result.stderr ||
          result.stdout ||
          "convex run failed",
      );
      process.exit(result.status ?? 1);
    }
    console.log("Convex zoo seed:", result.stdout.trim());
  } else {
    console.log("Skip Convex seed (no CONVEX_DEPLOYMENT)");
  }
}

main();
