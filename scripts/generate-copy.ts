import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { spawnSync } from "node:child_process";
import type { SpeciesHabitat } from "../convex/lib/habitat";
import {
  generateSpeciesCopy,
  type GenerateCopyInput,
} from "../src/lib/histogram/generate-copy";
import { selectSpeciesForCopy } from "../src/lib/histogram/select-for-copy";
import type { SpeciesCopy } from "../src/lib/histogram/copy-plan";

const root = resolve(import.meta.dirname, "..");

function parseArgs(argv: string[]): {
  limit?: number;
  slug?: string;
  habitat?: SpeciesHabitat;
  dryRun: boolean;
} {
  let limit: number | undefined;
  let slug: string | undefined;
  let habitat: SpeciesHabitat | undefined;
  let dryRun = false;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--dry-run") {
      dryRun = true;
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

  return { limit, slug, habitat, dryRun };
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
  const { limit, slug, habitat, dryRun } = parseArgs(process.argv.slice(2));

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
    `Copy generation: ${selected.length} species` +
      (habitat ? ` (habitat ${habitat})` : "") +
      (limit ? ` (limit ${limit})` : "") +
      (slug ? ` (slug ${slug})` : "") +
      (dryRun ? " [dry-run]" : ""),
  );

  if (dryRun) {
    for (const s of selected) {
      console.log(`- ${s.slug} (${s.comNameEn}) [${s.habitat}]`);
    }
    return;
  }

  const copies: Array<SpeciesCopy & { slug: string }> = [];
  for (const [index, species] of selected.entries()) {
    console.log(`[${index + 1}/${selected.length}] ${species.slug}…`);
    const copy = await generateSpeciesCopy(species);
    copies.push({ slug: species.slug, ...copy });
  }

  mkdirSync(resolve(root, "data"), { recursive: true });
  const outPath = resolve(root, "data/species-copy.json");
  writeFileSync(outPath, JSON.stringify(copies, null, 2) + "\n");
  console.log(`Wrote ${outPath}`);

  if (process.env.NEXT_PUBLIC_CONVEX_URL || process.env.CONVEX_DEPLOYMENT) {
    const argsJson = JSON.stringify({ copies });
    const result = spawnSync(
      "pnpm",
      ["exec", "convex", "run", "species:seedSpeciesCopy", argsJson],
      {
        cwd: root,
        encoding: "utf8",
        env: process.env,
        maxBuffer: 10 * 1024 * 1024,
      },
    );
    if (result.status !== 0) {
      console.error(result.stderr || result.stdout);
      process.exit(result.status ?? 1);
    }
    console.log("Convex seed:", result.stdout.trim());
  } else {
    console.log("Skip Convex seed (no CONVEX_DEPLOYMENT)");
  }
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
