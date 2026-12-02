"use client";

import { useMutation } from "convex/react";
import Image from "next/image";
import { useState } from "react";
import { ChevronDownIcon, ChevronRightIcon, PlusIcon } from "lucide-react";
import { api } from "../../../../convex/_generated/api";
import type { AdminSpecies } from "../../../../convex/admin";
import type { SpeciesHabitat, ZooGarden } from "../../../../convex/lib/habitat";
import type { Id } from "../../../../convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  filterAdminSpecies,
  type AdminSpeciesFilter,
} from "@/lib/admin/workflow";
import { SEASONS } from "@/lib/season/types";
import { cn } from "@/lib/utils";
import { SpeciesEditor } from "./SpeciesEditor";

const FILTER_OPTIONS: Array<{ value: AdminSpeciesFilter; label: string }> = [
  { value: "all", label: "All" },
  { value: "wild", label: "Wild" },
  { value: "zoo", label: "Ueno Zoo" },
  { value: "pendingReview", label: "Pending review" },
  { value: "queued", label: "Queued" },
  { value: "generating", label: "Generating" },
  { value: "failed", label: "Failed" },
  { value: "approved", label: "Approved" },
  { value: "missingAnatomy", label: "No anatomy" },
  { value: "missingFlightAnatomy", label: "No flight anat." },
  { value: "unlisted", label: "Unlisted" },
];

const STATUS_STYLE: Record<AdminSpecies["illustrationStatus"], string> = {
  queued: "bg-secondary text-muted-foreground",
  generating: "bg-amber-100 text-amber-900",
  pendingReview: "bg-blue-100 text-blue-900",
  approved: "bg-emerald-100 text-emerald-900",
  failed: "bg-red-100 text-red-900",
};

export function SpeciesManager({
  species,
  activeFilter,
  onSelectFilter,
  expandedId,
  onToggleExpanded,
}: {
  species: AdminSpecies[];
  activeFilter: AdminSpeciesFilter;
  onSelectFilter: (filter: AdminSpeciesFilter) => void;
  expandedId: Id<"species"> | null;
  onToggleExpanded: (id: Id<"species">) => void;
}) {
  const setListed = useMutation(api.admin.setListed);
  const [query, setQuery] = useState("");
  const [showCreate, setShowCreate] = useState(false);

  const visible = filterAdminSpecies(species, { query, filter: activeFilter });

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl">Species ({visible.length})</h2>
          <p className="text-xs text-muted-foreground">
            {species.length} total · click a species to edit names, copy,
            Prevalence, anatomy refs, or illustrations
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setShowCreate((v) => !v)}
        >
          <PlusIcon className="mr-1 size-3.5" />
          {showCreate ? "Hide create" : "Create species"}
        </Button>
      </div>

      {showCreate ? (
        <CreateSpeciesForm onDone={() => setShowCreate(false)} />
      ) : null}

      <div className="flex flex-col gap-2">
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by EN / JA / ZH-TW / scientific name / slug…"
          aria-label="Search species"
        />
        <div className="flex flex-wrap gap-1.5">
          {FILTER_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => onSelectFilter(opt.value)}
              className={cn(
                "rounded-md px-2.5 py-1 text-xs transition-colors",
                activeFilter === opt.value
                  ? "bg-primary text-primary-foreground"
                  : "bg-secondary/60 text-muted-foreground hover:bg-secondary hover:text-foreground",
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {visible.length === 0 ? (
        <p className="rounded-lg border border-border p-6 text-center text-sm text-muted-foreground">
          No species match this filter.
        </p>
      ) : (
        <ul className="flex flex-col divide-y divide-border overflow-hidden rounded-lg border border-border bg-card">
          {visible.map((sp) => {
            const isExpanded = expandedId === sp._id;
            const missingPerch = !sp.anatomyRef;
            const missingFlight = !sp.flightless && !sp.anatomyRefFlight;
            const missingAnatomy = missingPerch || missingFlight;
            return (
              <li key={sp._id} id={`species-row-${sp._id}`}>
                <div className="flex items-center gap-3 px-4 py-3">
                  <button
                    type="button"
                    onClick={() => onToggleExpanded(sp._id)}
                    aria-expanded={isExpanded}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  >
                    {isExpanded ? (
                      <ChevronDownIcon className="size-4 shrink-0 text-muted-foreground" />
                    ) : (
                      <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground" />
                    )}

                    <div className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded bg-secondary/50">
                      {sp.perchUrl ? (
                        <Image
                          src={sp.perchUrl}
                          alt=""
                          width={40}
                          height={40}
                          className="h-10 w-10 object-contain"
                          unoptimized
                        />
                      ) : (
                        <span className="text-[10px] text-muted-foreground">
                          —
                        </span>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline gap-x-2">
                        <span className="truncate font-medium">
                          {sp.comNameEn}
                        </span>
                        <span className="truncate text-xs text-muted-foreground">
                          {sp.comNameJa}
                        </span>
                      </div>
                      <p className="truncate text-xs text-muted-foreground">
                        <span className="italic">{sp.sciName}</span> ·{" "}
                        <span className="font-mono">{sp.slug}</span>
                      </p>
                    </div>

                    <div className="hidden flex-wrap items-center gap-1.5 sm:flex">
                      {sp.habitat === "zoo" ? (
                        <span className="rounded bg-amber-100/80 px-1.5 py-0.5 text-[11px] font-medium text-amber-900">
                          Ueno Zoo
                        </span>
                      ) : null}
                      {sp.flightless ? (
                        <span className="rounded bg-secondary px-1.5 py-0.5 text-[11px] text-muted-foreground">
                          flightless
                        </span>
                      ) : null}
                      {missingAnatomy ? (
                        <span className="rounded px-1.5 py-0.5 text-[11px] bg-secondary text-muted-foreground">
                          {missingPerch && missingFlight
                            ? "no anatomy"
                            : missingPerch
                              ? "no perch ref"
                              : "no flight ref"}
                        </span>
                      ) : null}
                      <span
                        className={cn(
                          "rounded px-2 py-0.5 text-[11px] font-medium",
                          STATUS_STYLE[sp.illustrationStatus],
                        )}
                      >
                        {sp.illustrationStatus}
                      </span>
                    </div>
                  </button>

                  <label className="flex shrink-0 items-center gap-2 text-xs text-muted-foreground">
                    <Checkbox
                      checked={sp.listed}
                      onCheckedChange={(checked) => {
                        void setListed({
                          speciesId: sp._id,
                          listed: checked === true,
                        });
                      }}
                    />
                    Listed
                  </label>
                </div>

                {isExpanded ? <SpeciesEditor species={sp} /> : null}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function CreateSpeciesForm({ onDone }: { onDone: () => void }) {
  const createSpecies = useMutation(api.admin.createSpecies);
  const [sciName, setSciName] = useState("");
  const [en, setEn] = useState("");
  const [ja, setJa] = useState("");
  const [zh, setZh] = useState("");
  const [habitat, setHabitat] = useState<SpeciesHabitat>("wild");
  const [zooGarden, setZooGarden] = useState<ZooGarden | "">("");
  const [zooAreaEn, setZooAreaEn] = useState("");
  const [zooAreaJa, setZooAreaJa] = useState("");
  const [zooAreaZhTw, setZooAreaZhTw] = useState("");
  const [zooUrl, setZooUrl] = useState("");
  const [flightless, setFlightless] = useState(false);
  const [prev, setPrev] = useState({
    winter: 0,
    spring: 0,
    summer: 0,
    autumn: 0,
  });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit() {
    setSaving(true);
    setError(null);
    try {
      await createSpecies({
        sciName,
        comNameEn: en,
        comNameJa: ja,
        comNameZhTw: zh,
        habitat,
        ...(habitat === "zoo" && zooGarden ? { zooGarden } : {}),
        ...(habitat === "zoo" && zooAreaEn.trim()
          ? { zooAreaEn: zooAreaEn.trim() }
          : {}),
        ...(habitat === "zoo" && zooAreaJa.trim()
          ? { zooAreaJa: zooAreaJa.trim() }
          : {}),
        ...(habitat === "zoo" && zooAreaZhTw.trim()
          ? { zooAreaZhTw: zooAreaZhTw.trim() }
          : {}),
        ...(habitat === "zoo" && zooUrl.trim()
          ? { zooUrl: zooUrl.trim() }
          : {}),
        flightless,
        prevalence: prev,
      });
      onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Create failed");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4">
      <p className="font-display text-lg">New Guide species</p>
      <div className="flex flex-wrap items-center gap-4">
        <div className="inline-flex rounded-md border border-border p-0.5">
          {(["wild", "zoo"] as const satisfies readonly SpeciesHabitat[]).map(
            (option) => (
              <button
                key={option}
                type="button"
                aria-pressed={habitat === option}
                onClick={() => setHabitat(option)}
                className={cn(
                  "rounded px-2.5 py-1 text-xs transition-colors",
                  habitat === option
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {option === "zoo" ? "Ueno Zoo" : "Wild"}
              </button>
            ),
          )}
        </div>
        <label className="flex items-center gap-2 text-xs">
          <Checkbox
            checked={flightless}
            onCheckedChange={(checked) => setFlightless(checked === true)}
          />
          Flightless (single pose)
        </label>
        {habitat === "zoo" ? (
          <span className="text-xs text-muted-foreground">
            Starts Unlisted until artwork &amp; copy are approved
          </span>
        ) : null}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1 sm:col-span-2">
          <Label>Scientific name (Slug derived once)</Label>
          <Input value={sciName} onChange={(e) => setSciName(e.target.value)} />
        </div>
        <div className="flex flex-col gap-1">
          <Label>EN</Label>
          <Input value={en} onChange={(e) => setEn(e.target.value)} />
        </div>
        <div className="flex flex-col gap-1">
          <Label>JA</Label>
          <Input value={ja} onChange={(e) => setJa(e.target.value)} />
        </div>
        <div className="flex flex-col gap-1">
          <Label>ZH-TW</Label>
          <Input value={zh} onChange={(e) => setZh(e.target.value)} />
        </div>
      </div>
      {habitat === "zoo" ? (
        <div className="flex flex-col gap-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1">
              <Label>Zoo garden</Label>
              <select
                aria-label="New species zoo garden"
                value={zooGarden}
                onChange={(e) => setZooGarden(e.target.value as ZooGarden | "")}
                className="h-9 rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="">Unspecified</option>
                <option value="east">East Garden (東園)</option>
                <option value="west">West Garden (西園)</option>
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <Label>Tokyo Zoo Net URL</Label>
              <Input
                value={zooUrl}
                onChange={(e) => setZooUrl(e.target.value)}
                placeholder="https://www.tokyo-zoo.net/zoo/ueno/…"
              />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="flex flex-col gap-1">
              <Label>Exhibit area EN</Label>
              <Input
                value={zooAreaEn}
                onChange={(e) => setZooAreaEn(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-1">
              <Label>Exhibit area JA</Label>
              <Input
                value={zooAreaJa}
                onChange={(e) => setZooAreaJa(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-1">
              <Label>Exhibit area ZH-TW</Label>
              <Input
                value={zooAreaZhTw}
                onChange={(e) => setZooAreaZhTw(e.target.value)}
              />
            </div>
          </div>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-4">
          {SEASONS.map((season) => (
            <div key={season} className="flex flex-col gap-1">
              <Label className="capitalize">{season}</Label>
              <Input
                type="number"
                min={0}
                max={100}
                value={prev[season]}
                onChange={(e) =>
                  setPrev((p) => ({ ...p, [season]: Number(e.target.value) }))
                }
              />
            </div>
          ))}
        </div>
      )}
      <div className="flex items-center gap-2">
        <Button
          disabled={saving || !sciName || !en}
          onClick={() => void submit()}
        >
          Create
        </Button>
        {error ? <p className="text-sm text-destructive">{error}</p> : null}
      </div>
    </section>
  );
}
