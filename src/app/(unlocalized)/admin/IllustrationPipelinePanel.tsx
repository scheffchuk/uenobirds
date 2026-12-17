"use client";

import { useAuthToken } from "@convex-dev/auth/react";
import { useMutation } from "convex/react";
import Image from "next/image";
import { useState } from "react";
import { MoreHorizontalIcon } from "lucide-react";
import { api } from "../../../../convex/_generated/api";
import type { AdminSpecies } from "../../../../convex/admin";
import type { Id } from "../../../../convex/_generated/dataModel";
import type { IllustrationPose } from "../../../../convex/lib/illustrationCustomId";
import { hasRequiredCutouts } from "../../../../convex/lib/illustration";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  summarizeIllustrationPipeline,
  type AdminSpeciesFilter,
} from "@/lib/admin/workflow";
import { cn } from "@/lib/utils";
import { selectSpeciesForGeneration } from "@/lib/admin/select-for-generation";
import {
  callGenerateIllustrations,
  callRejectAndRegenerate,
  callSeedAnatomy,
  callShrinkAnatomy,
} from "./admin-api";

/** Keep each seed HTTP call short so mobile/serverless timeouts never stall a pass. */
const ANATOMY_SEED_CHUNK_SIZE = 5;

type SeedCandidate = {
  slug: string;
  sciName: string;
  comNameEn: string;
};

function formatSeedFailures(failures: string[]): string {
  if (failures.length === 0) return "";
  return ` Failures: ${failures.slice(0, 5).join(" · ")}${
    failures.length > 5 ? ` (+${failures.length - 5} more)` : ""
  }`;
}

function countEligibleForGeneration(species: AdminSpecies[]): number {
  return selectSpeciesForGeneration(
    species.map((sp) => ({
      slug: sp.slug,
      listed: sp.listed,
      flightless: sp.flightless,
      illustrationStatus: sp.illustrationStatus,
      hasAnatomyRef: Boolean(sp.anatomyRef),
      hasFlightAnatomyRef: Boolean(sp.anatomyRefFlight),
      hasCutoutPair: hasRequiredCutouts({
        illustrationPerch: sp.illustrationPerch,
        illustrationFlight: sp.illustrationFlight,
        flightless: sp.flightless,
      }),
    })),
    { limit: species.length },
  ).length;
}

function buildWaitingOnAnatomyHint({
  eligibleCount,
  queuedCount,
  failedCount,
  missingPerchCount,
  missingFlightCount,
}: {
  eligibleCount: number;
  queuedCount: number;
  failedCount: number;
  missingPerchCount: number;
  missingFlightCount: number;
}): string | null {
  if (eligibleCount > 0 || (queuedCount === 0 && failedCount === 0)) {
    return null;
  }
  const parts = [
    missingPerchCount > 0 ? `${missingPerchCount} perch` : null,
    missingFlightCount > 0 ? `${missingFlightCount} flight` : null,
  ].filter(Boolean);
  if (parts.length === 0) return null;
  return `Generate is waiting on missing anatomy refs (${parts.join(", ")}). Seed above or upload manually in Species below.`;
}

async function seedAnatomyChunks(
  authToken: string,
  pose: IllustrationPose,
  allSpecies: SeedCandidate[],
  onProgress: (message: string) => void,
): Promise<string> {
  const label = pose === "perch" ? "Anatomy seeded" : "Flight anatomy seeded";
  const progressLabel =
    pose === "perch" ? "Seeding anatomy" : "Seeding flight anatomy";

  let totalOk = 0;
  let totalFailed = 0;
  const failures: string[] = [];

  for (let i = 0; i < allSpecies.length; i += ANATOMY_SEED_CHUNK_SIZE) {
    const chunk = allSpecies.slice(i, i + ANATOMY_SEED_CHUNK_SIZE);
    onProgress(
      `${progressLabel}: ${i}/${allSpecies.length} checked (${totalOk} ok, ${totalFailed} failed)…`,
    );
    try {
      const json = await callSeedAnatomy(authToken, pose, chunk);
      totalOk += json.ok ?? 0;
      totalFailed += json.failed ?? 0;
      if (json.failures?.length) {
        failures.push(...json.failures);
      }
    } catch (err) {
      const reason = err instanceof Error ? err.message : "request failed";
      totalFailed += chunk.length;
      failures.push(...chunk.map((sp) => `${sp.slug}: ${reason}`));
    }
  }

  return `${label}: ${totalOk} ok, ${totalFailed} failed.${formatSeedFailures(failures)}`;
}

function PipelineStatsGrid({
  summary,
  activeFilter,
  onSelectFilter,
}: {
  summary: ReturnType<typeof summarizeIllustrationPipeline>["summary"];
  activeFilter: AdminSpeciesFilter;
  onSelectFilter: (filter: AdminSpeciesFilter) => void;
}) {
  const statItems: Array<{
    label: string;
    count: number;
    filter: AdminSpeciesFilter;
  }> = [
    { label: "queued", count: summary.queued, filter: "queued" },
    { label: "generating", count: summary.generating, filter: "generating" },
    {
      label: "pendingReview",
      count: summary.pendingReview,
      filter: "pendingReview",
    },
    { label: "approved", count: summary.approved, filter: "approved" },
    { label: "failed", count: summary.failed, filter: "failed" },
    {
      label: "no anatomy",
      count: summary.missingAnatomy,
      filter: "missingAnatomy",
    },
    {
      label: "no flight anat.",
      count: summary.missingFlightAnatomy,
      filter: "missingFlightAnatomy",
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4 lg:grid-cols-7">
      {statItems.map(({ label, count, filter }) => {
        const selected = activeFilter === filter;
        return (
          <button
            key={label}
            type="button"
            onClick={() => onSelectFilter(selected ? "all" : filter)}
            className={cn(
              "flex flex-col items-start rounded-md border px-2.5 py-1.5 text-left transition-colors",
              selected
                ? "border-foreground bg-secondary"
                : "border-transparent bg-secondary/40 hover:border-border hover:bg-secondary/70",
            )}
          >
            <span className="text-xs text-muted-foreground">{label}</span>
            <span className="font-mono text-lg">{count}</span>
          </button>
        );
      })}
    </div>
  );
}

function PendingReviewItem({
  species,
  busy,
  onApprove,
  onReject,
  onJumpToSpecies,
}: {
  species: AdminSpecies;
  busy: boolean;
  onApprove: (speciesId: Id<"species">) => void;
  onReject: (speciesId: Id<"species">, pose?: IllustrationPose) => void;
  onJumpToSpecies: (speciesId: Id<"species">) => void;
}) {
  return (
    <li className="flex flex-col gap-2 border-b border-border/60 pb-5 last:border-b-0 last:pb-0">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-sm">
          <span className="font-medium">{species.comNameEn}</span>{" "}
          <span className="italic text-muted-foreground">{species.sciName}</span>
          {!species.listed ? (
            <span className="ml-2 rounded bg-secondary px-1.5 py-0.5 text-[10px] text-muted-foreground">
              unlisted
            </span>
          ) : null}
          {species.flightless ? (
            <span className="ml-1.5 rounded bg-secondary px-1.5 py-0.5 text-[10px] text-muted-foreground">
              flightless
            </span>
          ) : null}
        </p>
        <button
          type="button"
          onClick={() => onJumpToSpecies(species._id)}
          className="text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
        >
          Open in editor
        </button>
      </div>
      <div className="flex flex-wrap gap-4">
        <PreviewFigure label="Anatomy perch" src={species.anatomyPerchUrl} />
        {!species.flightless ? (
          <PreviewFigure label="Anatomy flight" src={species.anatomyFlightUrl} />
        ) : null}
        <PreviewFigure label="Illust perch" src={species.perchUrl} />
        {!species.flightless ? (
          <PreviewFigure label="Illust flight" src={species.flightUrl} />
        ) : null}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          disabled={busy}
          onClick={() => onApprove(species._id)}
        >
          Approve
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={busy}
          onClick={() => onReject(species._id, "perch")}
        >
          Regen perch
        </Button>
        {!species.flightless ? (
          <>
            <Button
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={() => onReject(species._id, "flight")}
            >
              Regen flight
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={() => onReject(species._id)}
            >
              Regen both
            </Button>
          </>
        ) : null}
      </div>
    </li>
  );
}

function PendingReviewQueue({
  pendingReview,
  busy,
  onApprove,
  onReject,
  onJumpToSpecies,
}: {
  pendingReview: AdminSpecies[];
  busy: boolean;
  onApprove: (speciesId: Id<"species">) => void;
  onReject: (speciesId: Id<"species">, pose?: IllustrationPose) => void;
  onJumpToSpecies: (speciesId: Id<"species">) => void;
}) {
  if (pendingReview.length === 0) return null;
  return (
    <div className="flex flex-col gap-4 border-t border-border pt-4">
      <p className="text-sm font-medium">
        Review queue ({pendingReview.length})
      </p>
      <ul className="flex flex-col gap-5">
        {pendingReview.map((sp) => (
          <PendingReviewItem
            key={sp._id}
            species={sp}
            busy={busy}
            onApprove={onApprove}
            onReject={onReject}
            onJumpToSpecies={onJumpToSpecies}
          />
        ))}
      </ul>
    </div>
  );
}

function PreviewFigure({
  label,
  src,
}: {
  label: string;
  src: string | undefined;
}) {
  if (!src) return null;
  return (
    <figure className="flex flex-col gap-1">
      <figcaption className="text-xs text-muted-foreground">{label}</figcaption>
      <Image
        src={src}
        alt={label}
        width={224}
        height={112}
        className="h-28 w-auto object-contain"
        unoptimized
      />
    </figure>
  );
}

export function IllustrationPipelinePanel({
  species,
  activeFilter,
  onSelectFilter,
  onJumpToSpecies,
}: {
  species: AdminSpecies[];
  activeFilter: AdminSpeciesFilter;
  onSelectFilter: (filter: AdminSpeciesFilter) => void;
  onJumpToSpecies: (speciesId: Id<"species">) => void;
}) {
  const token = useAuthToken();
  const approveIllustrations = useMutation(api.admin.approveIllustrations);
  const resetApprovedWithoutCutouts = useMutation(
    api.illustrationPipeline.resetApprovedWithoutCutouts,
  );

  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const { summary, pendingReview, missingAnatomy, missingFlightAnatomy } =
    summarizeIllustrationPipeline(species);
  const eligibleCount = countEligibleForGeneration(species);
  const generationBatchCount = Math.min(eligibleCount, 20);
  const waitingOnAnatomyHint = buildWaitingOnAnatomyHint({
    eligibleCount,
    queuedCount: summary.queued,
    failedCount: summary.failed,
    missingPerchCount: missingAnatomy.length,
    missingFlightCount: missingFlightAnatomy.length,
  });

  async function runAction(
    fn: (authToken: string) => Promise<string>,
    fallbackError: string,
  ) {
    if (!token) {
      setError("No auth token");
      return;
    }
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      setMessage(await fn(token));
    } catch (e) {
      setError(e instanceof Error ? e.message : fallbackError);
    } finally {
      setBusy(false);
    }
  }

  function generateMissing() {
    return runAction(async (authToken) => {
      const json = await callGenerateIllustrations(
        authToken,
        generationBatchCount,
      );
      return (
        json.message ??
        `Gemini generate: ${json.started ?? 0} started, ${json.failed ?? 0} failed of ${json.requestCount ?? 0} (${json.model ?? "gemini"}). Skipped: ${(json.skipped ?? []).join(", ") || "none"}.${formatSeedFailures(json.failures ?? [])}`
      );
    }, "Generate failed");
  }

  function seedAnatomySlice(pose: IllustrationPose) {
    const source = pose === "perch" ? missingAnatomy : missingFlightAnatomy;
    const allSpecies = source.map(({ slug, sciName, comNameEn }) => ({
      slug,
      sciName,
      comNameEn,
    }));
    const fallbackError =
      pose === "perch" ? "Anatomy seed failed" : "Flight anatomy seed failed";
    return runAction(
      (authToken) => seedAnatomyChunks(authToken, pose, allSpecies, setMessage),
      fallbackError,
    );
  }

  function shrinkOversizedAnatomy() {
    return runAction(async (authToken) => {
      const json = await callShrinkAnatomy(authToken, 80);
      const errors = json.errors ?? [];
      return `Anatomy shrink: checked ${json.checked ?? 0}, shrunk ${json.shrunk ?? 0}, ok-size ${json.skipped ?? 0}${
        errors.length ? `. Errors: ${errors.slice(0, 3).join(" · ")}` : ""
      }`;
    }, "Anatomy shrink failed");
  }

  async function resetBogusApproved() {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const { reset } = await resetApprovedWithoutCutouts({});
      setMessage(
        `Reset ${reset} approved/pending species without cutouts → queued.`,
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Reset failed");
    } finally {
      setBusy(false);
    }
  }

  function rejectOne(speciesId: Id<"species">, pose?: IllustrationPose) {
    return runAction(async (authToken) => {
      const json = await callRejectAndRegenerate(authToken, speciesId, pose);
      const which = pose ? `${pose} only` : "both poses";
      return `Rejected (${which}); Gemini regenerate: ${json.started ?? 0} started, ${json.failed ?? 0} failed of ${json.requestCount ?? 0} (${json.model ?? "gemini"}).${formatSeedFailures(json.failures ?? [])}`;
    }, "Reject failed");
  }

  return (
    <section className="flex flex-col gap-4 rounded-lg border border-border bg-card p-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-xl">Illustration pipeline</h2>
          <p className="text-sm text-muted-foreground">
            Sync Gemini 3.1 Flash Image (3 Pro on regen) via Convex AI Gateway →
            Workflow mat/verify → pendingReview
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            disabled={busy || !token || missingAnatomy.length === 0}
            onClick={() => void seedAnatomySlice("perch")}
          >
            Seed anatomy ({missingAnatomy.length})
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={busy || !token || missingFlightAnatomy.length === 0}
            onClick={() => void seedAnatomySlice("flight")}
          >
            Seed flight anatomy ({missingFlightAnatomy.length})
          </Button>
          <Button
            size="sm"
            disabled={busy || !token || generationBatchCount === 0}
            onClick={() => void generateMissing()}
          >
            Generate missing ({generationBatchCount}
            {eligibleCount > generationBatchCount ? ` of ${eligibleCount}` : ""})
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy}
                  aria-label="Pipeline maintenance actions"
                />
              }
            >
              <MoreHorizontalIcon className="size-4" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52">
              <DropdownMenuItem onClick={() => void shrinkOversizedAnatomy()}>
                Shrink large anatomy
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => void resetBogusApproved()}>
                Reset approved w/o art
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <PipelineStatsGrid
        summary={summary}
        activeFilter={activeFilter}
        onSelectFilter={onSelectFilter}
      />

      {waitingOnAnatomyHint ? (
        <p className="text-xs text-muted-foreground">{waitingOnAnatomyHint}</p>
      ) : null}

      <PendingReviewQueue
        pendingReview={pendingReview}
        busy={busy}
        onApprove={(speciesId) => void approveIllustrations({ speciesId })}
        onReject={(speciesId, pose) => void rejectOne(speciesId, pose)}
        onJumpToSpecies={onJumpToSpecies}
      />

      {message ? (
        <p className="text-sm text-muted-foreground">{message}</p>
      ) : null}
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
    </section>
  );
}
