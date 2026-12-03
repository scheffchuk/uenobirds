import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { spawnSync } from "node:child_process";
import type { SpeciesHabitat } from "../convex/lib/habitat";
import {
  generateSpeciesCopy,
  type GenerateCopyInput,
} from "../src/lib/histogram/generate-copy";
import { selectSpeciesForCopy } from "../src/lib/histogram/select-for-copy";
import {
  chunkCopyEntries,
  mergeCopyEntries,
} from "../src/lib/histogram/copy-batch";
import type { SpeciesCopy } from "../src/lib/histogram/copy-plan";

const root = resolve(import.meta.dirname, "..");

function parseArgs(argv: string[]): {
  limit?: number;
  slug?: string;
  habitat?: SpeciesHabitat;
  dryRun: boolean;
  seedOnly: boolean;
  prod: boolean;
} {
  let limit: number | undefined;
  let slug: string | undefined;
  let habitat: SpeciesHabitat | undefined;
  let dryRun = false;
  let seedOnly = false;
  let prod = false;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--dry-run") {
      dryRun = true;
      continue;
    }
    if (arg === "--seed-only") {
      seedOnly = true;
      continue;
    }
    if (arg === "--prod") {
      prod = true;
      continue;
    }
    if (arg === "--limit") {
      const raw = argv[i + 1];
      if (!raw) throw new Error("--limit requires a number");
      limit = Number(raw);
      if (!Number.isFinite(limit) || limit < 1) {
        throw new Error(`Invalid --limit: ${raw}`);
      }
      i += 1;
      continue;
    }
    if (arg?.startsWith("--limit=")) {
      limit = Number(arg.slice("--limit=".length));
      if (!Number.isFinite(limit) || limit < 1) {
        throw new Error(`Invalid --limit: ${arg}`);
      }
      continue;
    }
    if (arg === "--slug") {
      slug = argv[i + 1];
      if (!slug) throw new Error("--slug requires a value");
      i += 1;
      continue;
    }
    if (arg?.startsWith("--slug=")) {
      slug = arg.slice("--slug=".length);
      continue;
    }
    if (arg === "--habitat") {
      const raw = argv[i + 1];
      if (raw !== "wild" && raw !== "zoo") {
        throw new Error(`Invalid --habitat: ${raw ?? ""}`);
      }
      habitat = raw;
      i += 1;
      continue;
    }
    if (arg?.startsWith("--habitat=")) {
      const raw = arg.slice("--habitat=".length);
      if (raw !== "wild" && raw !== "zoo") {
        throw new Error(`Invalid --habitat: ${arg}`);
      }
      habitat = raw;
    }
  }

  return { limit, slug, habitat, dryRun, seedOnly, prod };
}

type CopyCatalogEntry = GenerateCopyInput & { slug: string; habitat: SpeciesHabitat };

function loadCatalog(habitatFilter?: SpeciesHabitat): CopyCatalogEntry[] {
  const entries: CopyCatalogEntry[] = [];
  const seenSlugs = new Set<string>();

  const guidePath = resolve(root, "data/guide-species.json");
  if (existsSync(guidePath)) {
    const wild = JSON.parse(readFileSync(guidePath, "utf8")) as Array<
      GenerateCopyInput & { slug: string }
    >;
    for (const sp of wild) {
      seenSlugs.add(sp.slug);
      if (!habitatFilter || habitatFilter === "wild") {
        entries.push({ ...sp, habitat: "wild" });
      }
    }
  }

  const zooPath = resolve(root, "data/zoo-species.json");
  if (existsSync(zooPath)) {
    const zoo = JSON.parse(readFileSync(zooPath, "utf8")) as Array<
      GenerateCopyInput & { slug: string }
    >;
    for (const sp of zoo) {
      // Wild takes precedence on overlap species.
      if (seenSlugs.has(sp.slug)) continue;
      seenSlugs.add(sp.slug);
      if (!habitatFilter || habitatFilter === "zoo") {
        entries.push({ ...sp, habitat: "zoo" });
      }
    }
  }

  return entries;
}

async function main() {
  const { limit, slug, habitat, dryRun, seedOnly, prod } = parseArgs(
    process.argv.slice(2),
  );

  if (
    !process.env.NEXT_PUBLIC_CONVEX_URL &&
    !process.env.CONVEX_DEPLOYMENT &&
    !dryRun
  ) {
    console.error(
      "CONVEX_DEPLOYMENT or NEXT_PUBLIC_CONVEX_URL is required (runs via Convex AI Gateway). Add it to .env.local.",
    );
    process.exit(1);
  }

  const catalog = loadCatalog(habitat);
  const selected = selectSpeciesForCopy(catalog, { limit, slug });

  if (selected.length === 0) {
    console.error("No species selected. Check --slug / --habitat / data/*.json.");
    process.exit(1);
  }

  console.log(
    `Copy ${seedOnly ? "seed" : "generation"}: ${selected.length} species` +
      (habitat ? ` (habitat ${habitat})` : "") +
      (limit ? ` (limit ${limit})` : "") +
      (slug ? ` (slug ${slug})` : "") +
      (prod ? " [prod]" : "") +
      (dryRun ? " [dry-run]" : ""),
  );

  if (dryRun) {
    for (const s of selected) {
      console.log(`- ${s.slug} (${s.comNameEn}) [${s.habitat}]`);
    }
    return;
  }

  const outPath = resolve(root, "data/species-copy.json");
  const existingCopies: Array<SpeciesCopy & { slug: string }> = existsSync(
    outPath,
  )
    ? (JSON.parse(readFileSync(outPath, "utf8")) as Array<
        SpeciesCopy & { slug: string }
      >)
    : [];

  let copies: Array<SpeciesCopy & { slug: string }>;
  if (seedOnly) {
    const selectedSlugs = new Set(selected.map((s) => s.slug));
    copies = existingCopies.filter((c) => selectedSlugs.has(c.slug));
    if (copies.length === 0) {
      console.error(`No matching copy entries found in ${outPath}.`);
      process.exit(1);
    }
    console.log(`Loaded ${copies.length} copy entries from ${outPath}`);
  } else {
    copies = [];
    for (const [index, species] of selected.entries()) {
      console.log(`[${index + 1}/${selected.length}] ${species.slug}…`);
      const copy = await generateSpeciesCopy(species);
      copies.push({ slug: species.slug, ...copy });
    }

    mkdirSync(resolve(root, "data"), { recursive: true });
    const merged = mergeCopyEntries(existingCopies, copies);
    writeFileSync(outPath, JSON.stringify(merged, null, 2) + "\n");
    console.log(`Wrote ${outPath} (${merged.length} total species)`);
  }

  if (process.env.NEXT_PUBLIC_CONVEX_URL || process.env.CONVEX_DEPLOYMENT) {
    const batches = chunkCopyEntries(copies);
    const totals = { patched: 0, skipped: 0, missing: 0 };

    for (const [index, batch] of batches.entries()) {
      const argsJson = JSON.stringify({ copies: batch });
      const convexArgs = ["exec", "convex", "run"];
      if (prod) convexArgs.push("--prod");
      convexArgs.push("species:seedSpeciesCopy", argsJson);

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
            `convex run failed on batch ${index + 1}/${batches.length}`,
        );
        process.exit(result.status ?? 1);
      }

      const trimmed = result.stdout.trim();
      try {
        const parsed = JSON.parse(trimmed) as Partial<typeof totals>;
        totals.patched += parsed.patched ?? 0;
        totals.skipped += parsed.skipped ?? 0;
        totals.missing += parsed.missing ?? 0;
      } catch {
        console.log(
          `Convex seed batch ${index + 1}/${batches.length}:`,
          trimmed,
        );
      }
    }

    console.log(
      `Convex seed (${batches.length} ${batches.length === 1 ? "batch" : "batches"}):`,
      JSON.stringify(totals),
    );
  } else {
    console.log("Skip Convex seed (no CONVEX_DEPLOYMENT)");
  }
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
