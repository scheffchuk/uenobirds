import { cacheLife, cacheTag } from "next/cache";
import type { SpeciesRecord } from "@/lib/guide/types";
import { GUIDE_SPECIES_TAG, speciesCacheTag } from "@/lib/guide/cache-tags";
import { longFormForLocale, nameStackForLocale } from "@/lib/locale/species";
import {
  AtlasAudioControl,
  type AtlasAudioLabels,
} from "@/components/atlas/AtlasAudioControl";
import { SpeciesIllustrations } from "./SpeciesIllustrations";
import { SpeciesReferenceLinks } from "./SpeciesReferenceLinks";
import { PrevalenceChart } from "./PrevalenceChart";
import { ZooResidencyStrip } from "./ZooResidencyStrip";
import { isZooSpecies } from "../../../../../convex/lib/habitat";
import { loadMessages } from "@/i18n/load-messages";
import type { AppLocale } from "@/i18n/routing";
import { wikipediaUrlForLocale } from "@/lib/audio/links";
import { safeExternalUrl } from "@/lib/audio/credits";
import { cn } from "@/lib/utils";

function hasText(value: string | undefined): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

type ReferenceLabels = {
  wikipedia: string;
  ebird: string;
  uenoZoo: string;
  viewOnWikipedia: string;
  viewOnEbird: string;
  viewOnUenoZoo: string;
  opensNewTab: string;
};

function SpeciesActionBar({
  wikipediaUrl,
  ebirdUrl,
  zooUrl,
  refLabels,
  audioUrl,
  audioLabels,
  compact,
  className,
}: {
  wikipediaUrl?: string;
  ebirdUrl?: string;
  zooUrl?: string;
  refLabels: ReferenceLabels;
  audioUrl?: string;
  audioLabels: AtlasAudioLabels;
  compact?: boolean;
  className: string;
}) {
  return (
    <div className={className}>
      <SpeciesReferenceLinks
        wikipediaUrl={wikipediaUrl}
        ebirdUrl={ebirdUrl}
        zooUrl={zooUrl}
        labels={refLabels}
        compact={compact}
      />
      {audioUrl ? (
        <AtlasAudioControl
          audioUrl={audioUrl}
          available
          labels={audioLabels}
          showTooltip={false}
          className="postcard-action-pill size-7 min-h-7 justify-center px-0 text-ink-2 hover:bg-background hover:text-ink [&_svg]:size-3.5"
        />
      ) : null}
    </div>
  );
}

function SpeciesCopySection({
  heading,
  description,
  spottingTips,
}: {
  heading: string;
  description?: string;
  spottingTips?: string;
}) {
  const showDescription = hasText(description);
  const showTips = hasText(spottingTips);
  if (!showDescription && !showTips) return null;

  return (
    <>
      <h2 className="font-heading text-[19px] leading-snug font-normal tracking-tight text-ink sm:text-[21px]">
        {heading}
      </h2>
      <div className="flex flex-col gap-2.5 text-[13.5px] leading-[1.6] text-ink-2 sm:text-[14px]">
        {showDescription ? (
          <p className="whitespace-pre-wrap">{description}</p>
        ) : null}
        {showTips ? <p className="whitespace-pre-wrap">{spottingTips}</p> : null}
      </div>
    </>
  );
}

function buildDetailPresentation(
  species: SpeciesRecord,
  locale: AppLocale,
  messages: Awaited<ReturnType<typeof loadMessages>>,
) {
  const tDetail = messages.AtlasDetail;
  const tAtlas = messages.Atlas;
  const description = longFormForLocale(species, "description", locale);
  const spottingTips = longFormForLocale(species, "spottingTips", locale);
  const isZoo = isZooSpecies(species);
  const audioUrl =
    species.audio?.status === "available" ? species.audio.url : undefined;
  const wikipediaUrl = wikipediaUrlForLocale(species.wikipedia, locale);
  const ebirdUrl = species.ebird?.url;
  const zooUrl =
    isZoo && species.zooUrl ? safeExternalUrl(species.zooUrl) : undefined;

  return {
    stack: nameStackForLocale(species, locale),
    aboutHeading: tDetail.about,
    description,
    spottingTips,
    hasCopy: hasText(description) || hasText(spottingTips),
    hasArt: Boolean(species.perchUrl || species.flightUrl),
    isZoo,
    audioUrl,
    wikipediaUrl,
    ebirdUrl,
    zooUrl,
    hasInlineActions: Boolean(wikipediaUrl || ebirdUrl || zooUrl || audioUrl),
    refLabels: {
      wikipedia: tAtlas.wikipedia,
      ebird: tAtlas.ebird,
      uenoZoo: tAtlas.uenoZoo,
      viewOnWikipedia: tDetail.viewOnWikipedia,
      viewOnEbird: tDetail.viewOnEbird,
      viewOnUenoZoo: tDetail.viewOnUenoZoo,
      opensNewTab: tAtlas.opensNewTab,
    },
    audioLabels: {
      play: tAtlas.playAudio,
      pause: tAtlas.pauseAudio,
      loading: tAtlas.loadingAudio,
      retry: tAtlas.retryAudio,
      unavailable: tAtlas.audioUnavailable,
    } satisfies AtlasAudioLabels,
  };
}

export async function AtlasDetailView({
  species,
  locale,
  inModal = false,
}: {
  species: SpeciesRecord;
  locale: AppLocale;
  inModal?: boolean;
}) {
  "use cache";
  cacheLife("max");
  cacheTag(GUIDE_SPECIES_TAG, speciesCacheTag(species.slug));

  const messages = await loadMessages(locale);
  const view = buildDetailPresentation(species, locale, messages);

  return (
    <div className={cn("flex flex-1 flex-col", !inModal && "justify-center")}>
      <div
        className={cn(
          "postcard-sheet grid grid-cols-1 gap-1.5 p-1.5 sm:gap-2 sm:p-2",
          view.hasArt
            ? "md:grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)] md:items-stretch"
            : "mx-auto w-full max-w-xl",
          !inModal && "mx-auto w-full max-w-[820px]",
          inModal && "postcard-sheet-modal",
        )}
      >
        {view.hasArt ? (
          <div className="flex min-w-0">
            <SpeciesIllustrations
              key={species.slug}
              species={{
                slug: species.slug,
                perchUrl: species.perchUrl,
                flightUrl: species.flightUrl,
              }}
              name={view.stack.primary}
              footerEnd={
                <SpeciesActionBar
                  wikipediaUrl={view.wikipediaUrl}
                  ebirdUrl={view.ebirdUrl}
                  zooUrl={view.zooUrl}
                  refLabels={view.refLabels}
                  audioUrl={view.audioUrl}
                  audioLabels={view.audioLabels}
                  compact
                  className="flex items-center justify-end gap-1.5"
                />
              }
              compact={inModal}
            />
          </div>
        ) : null}

        <div className="flex min-w-0 flex-col gap-1.5 sm:gap-2">
          <header className="postcard-panel postcard-identity-panel flex flex-col justify-between gap-2.5 px-5 py-4">
            <h1 className="font-heading text-[26px] leading-[1.15] font-normal tracking-tight text-ink sm:text-[30px]">
              {view.stack.primary}
            </h1>
            <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5 text-[13px] leading-snug text-ink-2">
              {view.stack.secondary.map((name) => (
                <span key={name}>{name}</span>
              ))}
              <span className="font-mono text-[11px] tracking-[0.03em] text-ink-soft italic">
                {view.stack.scientific}
              </span>
            </div>
          </header>

          <section className="postcard-panel postcard-tail-panel flex flex-1 flex-col gap-3 px-5 py-4">
            <SpeciesCopySection
              heading={view.aboutHeading}
              description={view.description}
              spottingTips={view.spottingTips}
            />

            <div className={cn("mt-auto", view.hasCopy && "pt-3")}>
              {view.isZoo ? (
                <ZooResidencyStrip
                  locale={locale}
                  zooGarden={species.zooGarden}
                  zooAreaEn={species.zooAreaEn}
                  zooAreaJa={species.zooAreaJa}
                  zooAreaZhTw={species.zooAreaZhTw}
                />
              ) : (
                <PrevalenceChart prevalence={species.prevalence} />
              )}

              {!view.hasArt && view.hasInlineActions ? (
                <SpeciesActionBar
                  wikipediaUrl={view.wikipediaUrl}
                  ebirdUrl={view.ebirdUrl}
                  zooUrl={view.zooUrl}
                  refLabels={view.refLabels}
                  audioUrl={view.audioUrl}
                  audioLabels={view.audioLabels}
                  className="flex items-center justify-start gap-1.5 pt-3"
                />
              ) : null}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
