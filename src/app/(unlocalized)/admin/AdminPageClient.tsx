"use client";

import { useAuthActions } from "@convex-dev/auth/react";
import { useSignInWithGithub } from "@convex-dev/auth/methods/github/react";
import { useConvexAuth, useQuery } from "convex/react";
import type { Route } from "next";
import Link from "next/link";
import { useState } from "react";
import { api } from "../../../../convex/_generated/api";
import type { Id } from "../../../../convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import type { AdminSpeciesFilter } from "@/lib/admin/workflow";
import { IllustrationPipelinePanel } from "./IllustrationPipelinePanel";
import { SpeciesManager } from "./SpeciesManager";

export function AdminPageClient() {
  const { isAuthenticated, isLoading } = useConvexAuth();
  const { signOut } = useAuthActions();
  const { signIn } = useSignInWithGithub(api.auth);
  const isAdmin = useQuery(api.admin.viewerIsAdmin);

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-4 py-10">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-6">
        <div>
          <p className="font-display text-3xl tracking-tight">Admin</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Curate Guide species · provenance · Listed
          </p>
        </div>
        <nav className="flex items-center gap-3 text-sm">
          <Link
            href={"/" as Route}
            className="underline-offset-4 hover:underline"
          >
            Atlas
          </Link>
          {isAuthenticated ? (
            <Button variant="outline" size="sm" onClick={() => void signOut()}>
              Sign out
            </Button>
          ) : null}
        </nav>
      </header>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Checking session…</p>
      ) : !isAuthenticated ? (
        <section className="flex flex-col items-start gap-3">
          <p className="text-sm text-muted-foreground">
            Sign in with GitHub. Only allowlisted accounts can mutate.
          </p>
          <Button onClick={() => void signIn()}>
            Sign in with GitHub
          </Button>
        </section>
      ) : isAdmin === undefined ? (
        <p className="text-sm text-muted-foreground">Checking allowlist…</p>
      ) : !isAdmin ? (
        <p className="text-sm text-destructive">
          Signed in, but this GitHub account is not on the admin allowlist.
        </p>
      ) : (
        <AdminWorkspace />
      )}
    </div>
  );
}

function AdminWorkspace() {
  const species = useQuery(api.admin.listSpecies);
  const [activeFilter, setActiveFilter] = useState<AdminSpeciesFilter>("all");
  const [expandedId, setExpandedId] = useState<Id<"species"> | null>(null);

  if (species === undefined) {
    return <p className="text-sm text-muted-foreground">Loading species…</p>;
  }

  function handleJumpToSpecies(speciesId: Id<"species">) {
    setActiveFilter("all");
    setExpandedId(speciesId);
    requestAnimationFrame(() => {
      document
        .getElementById(`species-row-${speciesId}`)
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  return (
    <div className="flex flex-col gap-8">
      <IllustrationPipelinePanel
        species={species}
        activeFilter={activeFilter}
        onSelectFilter={setActiveFilter}
        onJumpToSpecies={handleJumpToSpecies}
      />

      <SpeciesManager
        species={species}
        activeFilter={activeFilter}
        onSelectFilter={setActiveFilter}
        expandedId={expandedId}
        onToggleExpanded={(id) =>
          setExpandedId((current) => (current === id ? null : id))
        }
      />
    </div>
  );
}
