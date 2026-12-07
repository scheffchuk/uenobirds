"use client";

import Image from "next/image";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { HoverPrefetchLink } from "@/components/ui/hover-prefetch-link";
import { hrefWithSeason, type PlaceFilter } from "@/lib/season/url";
import type { SeasonFilter } from "@/lib/season/types";
import {
  AtlasAudioControl,
  type AtlasAudioLabels,
} from "@/components/atlas/AtlasAudioControl";
import { SpeciesArtTransition } from "@/components/site/species-art-transition";
import type { PublicAudio } from "@/lib/audio/types";

export function AtlasSpeciesCard({
  slug,
  comName,
  sciName,
  imageUrl,
  index,
  season,
  place,
  zooBadge,
  audio,
  labels,
}: {
  slug: string;
  comName: string;
  sciName: string;
  imageUrl?: string;
  index: number;
  season: SeasonFilter;
  place?: PlaceFilter;
  zooBadge?: string;
  audio?: PublicAudio;
  labels: AtlasAudioLabels;
}) {
  const eagerPrefetch = index < 4;
  const eagerImage = index < 8;

  return (
    <Card
      size="sm"
      className="edo-plate-card relative h-full flex-row items-center gap-0 overflow-hidden py-2 pr-12 ring-0 sm:flex-col sm:items-stretch sm:p-2"
    >
      <HoverPrefetchLink
        eager={eagerPrefetch}
        href={hrefWithSeason(`/atlas/${slug}`, season, place)}
        className="atlas-card-detail flex min-w-0 flex-1 items-center gap-3 rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50 sm:flex sm:flex-col sm:items-stretch sm:gap-0"
      >
        <div className="w-24 shrink-0 pl-2 sm:w-auto sm:p-0">
          <div className="edo-plate-well relative aspect-square w-full overflow-hidden">
            {imageUrl ? (
              <SpeciesArtTransition slug={slug}>
                <Image
                  src={imageUrl}
                  alt=""
                  fill
                  sizes="(max-width: 639px) 96px, (max-width: 1023px) 45vw, 256px"
                  loading={eagerImage ? "eager" : "lazy"}
                  fetchPriority={index === 0 ? "high" : "auto"}
                  className="atlas-card-specimen object-contain"
                />
              </SpeciesArtTransition>
            ) : (
              <div
                className="atlas-card-specimen absolute inset-[12%] rounded-[40%_40%_35%_35%] bg-silhouette/25"
                aria-hidden
              />
            )}
          </div>
        </div>
        <CardHeader className="min-w-0 flex-1 gap-0.5 px-0 py-1.5 sm:flex sm:flex-col sm:justify-center sm:py-2 sm:pr-11 sm:pl-2.5">
          <CardTitle className="atlas-card-title line-clamp-2 font-heading text-base leading-snug underline-offset-4 decoration-hairline">
            {comName}
          </CardTitle>
          <CardDescription className="flex min-w-0 items-center gap-1.5 font-mono text-[10.5px] tracking-[0.03em] text-ink-soft">
            <span className="truncate italic">{sciName}</span>
            {zooBadge ? (
              <span className="inline-flex shrink-0 items-center rounded-sm border border-hairline/80 bg-paper-2/80 px-1.5 py-px font-mono text-[9px] tracking-[0.08em] text-ink-2 not-italic uppercase">
                {zooBadge}
              </span>
            ) : null}
          </CardDescription>
        </CardHeader>
      </HoverPrefetchLink>
      <div className="absolute top-1/2 right-2 flex size-10 -translate-y-1/2 items-center justify-center sm:top-auto sm:right-2 sm:bottom-2.5 sm:translate-y-0">
        <AtlasAudioControl
          slug={slug}
          audioUrl={audio?.url}
          available={audio?.status === "available" && Boolean(audio.url)}
          labels={labels}
          showTooltip={false}
        />
      </div>
    </Card>
  );
}
