"use client";

import { useAuthToken } from "@convex-dev/auth/react";
import { useMutation } from "convex/react";
import Image from "next/image";
import { useState } from "react";
import { api } from "../../../../convex/_generated/api";
import type { AdminSpecies } from "../../../../convex/admin";
import type { IllustrationPose } from "../../../../convex/lib/illustrationCustomId";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { SpeciesHabitat, ZooGarden } from "../../../../convex/lib/habitat";
import {
  buildSpeciesUpdatePatch,
  createSpeciesDraft,
  type SpeciesEditDraft,
} from "@/lib/admin/workflow";
import { SEASONS } from "@/lib/season/types";
import { cn } from "@/lib/utils";
import {
  callRejectAndRegenerate,
  readScaledImageDims,
  uploadFileToConvex,
} from "./admin-api";

export function SpeciesEditor({ species }: { species: AdminSpecies }) {
  const updateSpecies = useMutation(api.admin.updateSpecies);

  const [draft, setDraft] = useState<SpeciesEditDraft>(() =>
    createSpeciesDraft(species),
  );
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const curated = new Set(species.curatedFields);
  const { patch, hasChanges } = buildSpeciesUpdatePatch(species, draft);

  function updateField<K extends keyof SpeciesEditDraft>(
    key: K,
    value: SpeciesEditDraft[K],
  ) {
    setSavedNotice(false);
    setDraft((prev) => ({ ...prev, [key]: value }));
  }

  async function saveAll() {
    if (!hasChanges) return;
    setSaving(true);
    setError(null);
    setSavedNotice(false);
    try {
      await updateSpecies({
        speciesId: species._id,
        ...patch,
      });
      setSavedNotice(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  function resetDraft() {
    setDraft(createSpeciesDraft(species));
    setError(null);
    setSavedNotice(false);
  }

  return (
    <div className="flex flex-col gap-6 border-t border-border/70 bg-background/60 px-4 py-5">
      {/* Names + Prevalence */}
      <div className="flex flex-col gap-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <Field
            label="EN"
            curated={curated.has("comNameEn")}
            value={draft.comNameEn}
            onChange={(v) => updateField("comNameEn", v)}
          />
          <Field
            label="JA"
            curated={curated.has("comNameJa")}
            value={draft.comNameJa}
            onChange={(v) => updateField("comNameJa", v)}
          />
          <Field
            label="ZH-TW"
            curated={curated.has("comNameZhTw")}
            value={draft.comNameZhTw}
            onChange={(v) => updateField("comNameZhTw", v)}
          />
        </div>

        {/* Habitat & Zoo exhibit metadata */}
        <div className="flex flex-col gap-3 rounded-md border border-border/70 bg-card/50 p-3">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2">
              <Label>
                Habitat
                <ProvenanceMark curated={curated.has("habitat")} />
              </Label>
              <div className="inline-flex rounded-md border border-border p-0.5">
                {(["wild", "zoo"] as const satisfies readonly SpeciesHabitat[]).map(
                  (option) => (
                    <button
                      key={option}
                      type="button"
                      aria-pressed={draft.habitat === option}
                      onClick={() => updateField("habitat", option)}
                      className={cn(
                        "rounded px-2.5 py-1 text-xs capitalize transition-colors",
                        draft.habitat === option
                          ? "bg-primary text-primary-foreground"
                          : "text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {option === "zoo" ? "Ueno Zoo" : "Wild"}
                    </button>
                  ),
                )}
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs">
              <Checkbox
                checked={draft.flightless}
                onCheckedChange={(checked) =>
                  updateField("flightless", checked === true)
                }
              />
              <span>
                Flightless (single pose)
                <ProvenanceMark curated={curated.has("flightless")} />
              </span>
            </label>
          </div>

          {draft.habitat === "zoo" ? (
            <div className="flex flex-col gap-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="flex flex-col gap-1">
                  <Label>
                    Zoo garden
                    <ProvenanceMark curated={curated.has("zooGarden")} />
                  </Label>
                  <select
                    aria-label="Zoo garden"
                    value={draft.zooGarden}
                    onChange={(e) =>
                      updateField(
                        "zooGarden",
                        e.target.value as ZooGarden | "",
                      )
                    }
                    className="h-9 rounded-md border border-input bg-background px-3 text-sm"
                  >
                    <option value="">Unspecified</option>
                    <option value="east">East Garden (東園)</option>
                    <option value="west">West Garden (西園)</option>
                  </select>
                </div>
                <Field
                  label="Tokyo Zoo Net URL"
                  curated={curated.has("zooUrl")}
                  value={draft.zooUrl}
                  onChange={(v) => updateField("zooUrl", v)}
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <Field
                  label="Exhibit area EN"
                  curated={curated.has("zooAreaEn")}
                  value={draft.zooAreaEn}
                  onChange={(v) => updateField("zooAreaEn", v)}
                />
                <Field
                  label="Exhibit area JA"
                  curated={curated.has("zooAreaJa")}
                  value={draft.zooAreaJa}
                  onChange={(v) => updateField("zooAreaJa", v)}
                />
                <Field
                  label="Exhibit area ZH-TW"
                  curated={curated.has("zooAreaZhTw")}
                  value={draft.zooAreaZhTw}
                  onChange={(v) => updateField("zooAreaZhTw", v)}
                />
              </div>
            </div>
          ) : null}
        </div>

        {draft.habitat === "wild" ? (
          <div className="grid gap-3 sm:grid-cols-4">
            {SEASONS.map((season) => (
              <div key={season} className="flex flex-col gap-1">
                <Label className="capitalize">
                  {season}
                  <ProvenanceMark curated={species.prevalenceCurated[season]} />
                </Label>
                <Input
                  type="number"
                  min={0}
                  max={100}
                  value={draft.prevalence[season]}
                  onChange={(e) =>
                    updateField("prevalence", {
                      ...draft.prevalence,
                      [season]: Number(e.target.value),
                    })
                  }
                />
              </div>
            ))}
          </div>
        ) : null}
      </div>

      {/* Localized copy grouped by language */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="flex flex-col gap-3">
          <TextField
            label="Description EN"
            curated={curated.has("descriptionEn")}
            value={draft.descriptionEn}
            onChange={(v) => updateField("descriptionEn", v)}
          />
          <TextField
            label="Tips EN"
            curated={curated.has("spottingTipsEn")}
            value={draft.spottingTipsEn}
            onChange={(v) => updateField("spottingTipsEn", v)}
          />
        </div>
        <div className="flex flex-col gap-3">
          <TextField
            label="Description JA"
            curated={curated.has("descriptionJa")}
            value={draft.descriptionJa}
            onChange={(v) => updateField("descriptionJa", v)}
          />
          <TextField
            label="Tips JA"
            curated={curated.has("spottingTipsJa")}
            value={draft.spottingTipsJa}
            onChange={(v) => updateField("spottingTipsJa", v)}
          />
        </div>
        <div className="flex flex-col gap-3">
          <TextField
            label="Description ZH-TW"
            curated={curated.has("descriptionZhTw")}
            value={draft.descriptionZhTw}
            onChange={(v) => updateField("descriptionZhTw", v)}
          />
          <TextField
            label="Tips ZH-TW"
            curated={curated.has("spottingTipsZhTw")}
            value={draft.spottingTipsZhTw}
            onChange={(v) => updateField("spottingTipsZhTw", v)}
          />
        </div>
      </div>

      {/* Single unified save bar */}
      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          disabled={saving || !hasChanges}
          onClick={() => void saveAll()}
        >
          {saving ? "Saving…" : "Save changes"}
        </Button>
        {hasChanges ? (
          <Button
            size="sm"
            variant="outline"
            disabled={saving}
            onClick={resetDraft}
          >
            Reset
          </Button>
        ) : null}
        {savedNotice && !hasChanges ? (
          <span className="text-xs text-muted-foreground">Saved</span>
        ) : null}
        {error ? <p className="text-sm text-destructive">{error}</p> : null}
      </div>

      {/* Media: Anatomy references & Illustration cutouts */}
      <div className="grid gap-6 border-t border-border pt-4 lg:grid-cols-2">
        <AnatomyControls species={species} />
        <IllustrationControls species={species} />
      </div>
    </div>
  );
}

function AnatomyControls({ species }: { species: AdminSpecies }) {
  const generateUploadUrl = useMutation(api.admin.generateUploadUrl);
  const attachAnatomyRef = useMutation(
    api.illustrationPipeline.attachAnatomyRef,
  );

  const [perchFile, setPerchFile] = useState<File | null>(null);
  const [flightFile, setFlightFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function savePose(pose: IllustrationPose, file: File | null) {
    if (!file) {
      setError(`Choose a ${pose} anatomy photo first`);
      return;
    }
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const storageId = await uploadFileToConvex(generateUploadUrl, file);
      await attachAnatomyRef({
        speciesId: species._id,
        storageId,
        pose,
      });
      if (pose === "perch") setPerchFile(null);
      else setFlightFile(null);
      setMessage(`Saved ${pose} anatomy ref`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Anatomy upload failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="flex flex-col gap-3">
      <div>
        <p className="text-sm font-medium">
          {species.flightless
            ? "Anatomy ref (standing / perch)"
            : "Anatomy refs (pair)"}
        </p>
        <p className="text-xs text-muted-foreground">
          Reference photos used as IMAGE 1 for generate. Replace blurry or wrong
          shots here.
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <span className="text-xs text-muted-foreground">Perch</span>
          {species.anatomyPerchUrl ? (
            <Image
              src={species.anatomyPerchUrl}
              alt="Perch anatomy"
              width={192}
              height={112}
              className="h-24 w-auto max-w-[12rem] object-contain"
              unoptimized
            />
          ) : (
            <p className="text-xs text-muted-foreground">Missing</p>
          )}
          <Input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => setPerchFile(e.target.files?.[0] ?? null)}
          />
          <Button
            size="sm"
            variant="outline"
            disabled={busy || !perchFile}
            onClick={() => void savePose("perch", perchFile)}
          >
            Upload perch
          </Button>
        </div>

        {!species.flightless ? (
          <div className="flex flex-col gap-2">
            <span className="text-xs text-muted-foreground">Flight</span>
            {species.anatomyFlightUrl ? (
              <Image
                src={species.anatomyFlightUrl}
                alt="Flight anatomy"
                width={192}
                height={112}
                className="h-24 w-auto max-w-[12rem] object-contain"
                unoptimized
              />
            ) : (
              <p className="text-xs text-muted-foreground">Missing</p>
            )}
            <Input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => setFlightFile(e.target.files?.[0] ?? null)}
            />
            <Button
              size="sm"
              variant="outline"
              disabled={busy || !flightFile}
              onClick={() => void savePose("flight", flightFile)}
            >
              Upload flight
            </Button>
          </div>
        ) : null}
      </div>
      {message ? (
        <p className="text-xs text-muted-foreground">{message}</p>
      ) : null}
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
    </section>
  );
}

function IllustrationControls({ species }: { species: AdminSpecies }) {
  const generateUploadUrl = useMutation(api.admin.generateUploadUrl);
  const attachIllustrations = useMutation(api.admin.attachIllustrations);
  const approveIllustrations = useMutation(api.admin.approveIllustrations);
  const token = useAuthToken();

  const [perchFile, setPerchFile] = useState<File | null>(null);
  const [flightFile, setFlightFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function attach() {
    if (species.flightless) {
      if (!perchFile) {
        setError("Choose a perched cutout");
        return;
      }
      setBusy(true);
      setError(null);
      try {
        const [perchId, perchDims] = await Promise.all([
          uploadFileToConvex(generateUploadUrl, perchFile),
          readScaledImageDims(perchFile),
        ]);
        await attachIllustrations({
          speciesId: species._id,
          illustrationPerch: perchId,
          dimsPerch: perchDims,
        });
        setPerchFile(null);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Attach failed");
      } finally {
        setBusy(false);
      }
      return;
    }

    if (!perchFile || !flightFile) {
      setError("Choose both perched and flight cutouts");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const [perchId, perchDims, flightId, flightDims] = await Promise.all([
        uploadFileToConvex(generateUploadUrl, perchFile),
        readScaledImageDims(perchFile),
        uploadFileToConvex(generateUploadUrl, flightFile),
        readScaledImageDims(flightFile),
      ]);
      await attachIllustrations({
        speciesId: species._id,
        illustrationPerch: perchId,
        illustrationFlight: flightId,
        dimsPerch: perchDims,
        dimsFlight: flightDims,
      });
      setPerchFile(null);
      setFlightFile(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Attach failed");
    } finally {
      setBusy(false);
    }
  }

  async function rejectPose(pose?: IllustrationPose) {
    if (!token) {
      setError("No auth token");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await callRejectAndRegenerate(token, species._id, pose);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Reject failed");
    } finally {
      setBusy(false);
    }
  }

  const canApprove = species.illustrationStatus === "pendingReview";
  const canRegenPose =
    species.illustrationStatus === "pendingReview" ||
    species.illustrationStatus === "approved";

  return (
    <section className="flex flex-col gap-3">
      <div>
        <p className="text-sm font-medium">
          {species.flightless
            ? "Illustration (single pose)"
            : "Illustrations (pair)"}
        </p>
        <p className="text-xs text-muted-foreground">
          Status: {species.illustrationStatus}
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <span className="text-xs text-muted-foreground">Perched cutout</span>
          {species.perchUrl ? (
            <Image
              src={species.perchUrl}
              alt="Perch preview"
              width={192}
              height={96}
              className="h-24 w-auto object-contain"
              unoptimized
            />
          ) : (
            <p className="text-xs text-muted-foreground">None</p>
          )}
          <Input
            type="file"
            accept="image/png,image/webp"
            onChange={(e) => setPerchFile(e.target.files?.[0] ?? null)}
          />
        </div>

        {!species.flightless ? (
          <div className="flex flex-col gap-2">
            <span className="text-xs text-muted-foreground">Flight cutout</span>
            {species.flightUrl ? (
              <Image
                src={species.flightUrl}
                alt="Flight preview"
                width={192}
                height={96}
                className="h-24 w-auto object-contain"
                unoptimized
              />
            ) : (
              <p className="text-xs text-muted-foreground">None</p>
            )}
            <Input
              type="file"
              accept="image/png,image/webp"
              onChange={(e) => setFlightFile(e.target.files?.[0] ?? null)}
            />
          </div>
        ) : null}
      </div>

      <div className="flex flex-wrap gap-2">
        <Button size="sm" disabled={busy} onClick={() => void attach()}>
          {species.flightless ? "Attach cutout" : "Attach pair"}
        </Button>
        <Button
          size="sm"
          variant="secondary"
          disabled={busy || !canApprove}
          onClick={() => void approveIllustrations({ speciesId: species._id })}
        >
          Approve
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={busy || !canRegenPose}
          onClick={() => void rejectPose("perch")}
        >
          Regen perch
        </Button>
        {!species.flightless ? (
          <>
            <Button
              size="sm"
              variant="outline"
              disabled={busy || !canRegenPose}
              onClick={() => void rejectPose("flight")}
            >
              Regen flight
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={busy || !canRegenPose}
              onClick={() => void rejectPose()}
            >
              Regen both
            </Button>
          </>
        ) : null}
      </div>
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
    </section>
  );
}

function ProvenanceMark({ curated }: { curated: boolean }) {
  return (
    <span
      className={cn(
        "ml-1 text-[0.65rem] font-medium uppercase tracking-wide",
        curated ? "text-amber-800" : "text-muted-foreground/70",
      )}
      title={curated ? "Hand-edited (curated)" : "Seeded"}
    >
      {curated ? "curated" : "seeded"}
    </span>
  );
}

function Field({
  label,
  curated,
  value,
  onChange,
}: {
  label: string;
  curated: boolean;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="flex flex-col gap-1">
      <Label>
        {label}
        <ProvenanceMark curated={curated} />
      </Label>
      <Input value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

function TextField({
  label,
  curated,
  value,
  onChange,
}: {
  label: string;
  curated: boolean;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="flex flex-col gap-1">
      <Label>
        {label}
        <ProvenanceMark curated={curated} />
      </Label>
      <Textarea
        value={value}
        rows={4}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}
