import type { Metadata } from "next";
import { Suspense } from "react";
import { cacheLife, cacheTag } from "next/cache";
import { getLocale, getTranslations } from "next-intl/server";
import { AtlasListView } from "./atlas/AtlasListView";
import { CompactScrollHeader } from "@/components/atlas/CompactScrollHeader";
import { AtlasFilterBar } from "@/components/season/AtlasFilterBar";
import { AtlasFilterBarSkeleton } from "@/components/season/AtlasFilterBarSkeleton";
import { LocaleSiteFooter } from "@/components/site/LocaleSiteFooter";
import { SiteFooterFallback } from "@/components/site/SiteFooter";
import { AnimatedSuspense } from "@/components/ui/animated-suspense";
import { loadMessages } from "@/i18n/load-messages";
import type { AppLocale } from "@/i18n/routing";
import { GUIDE_SPECIES_TAG } from "@/lib/guide/cache-tags";
import { loadAtlasList } from "@/lib/guide/load-atlas-list";
import {
  requireSeasonParam,
  resolvePlaceParam,
  type SeasonSearch,
} from "@/lib/season/require-param";
import type { SeasonFilter } from "@/lib/season/types";
import type { PlaceFilter } from "@/lib/season/url";

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<SeasonSearch>;
}): Promise<Metadata> {
  const params = await searchParams;
  const season = await requireSeasonParam(params, "/");
  const place = resolvePlaceParam(params);
  const tMeta = await getTranslations("Meta");
  const t = await getTranslations("Atlas");
  return {
    title: tMeta("title"),
    description: place === "zoo" ? t("subtitleZoo") : t(`subtitle.${season}`),
  };
}

async function atlasChromeCopy(locale: AppLocale) {
  "use cache";
  cacheLife("max");
  const messages = await loadMessages(locale);
  return {
    title: messages.Atlas.title,
  };
}

async function AtlasChrome() {
  const locale = (await getLocale()) as AppLocale;
  const copy = await atlasChromeCopy(locale);

  return <CompactScrollHeader title={copy.title} />;
}

async function CachedAtlasGrid({
  locale,
  season,
  place,
}: {
  locale: AppLocale;
  season: SeasonFilter;
  place: PlaceFilter;
}) {
  "use cache";
  cacheLife("max");
  cacheTag(GUIDE_SPECIES_TAG);
  const species = await loadAtlasList();
  return (
    <AtlasListView
      species={species}
      season={season}
      place={place}
      locale={locale}
      pickerPath="/"
      showControls={false}
    />
  );
}

async function AtlasListSection({
  searchParams,
}: {
  searchParams: Promise<SeasonSearch>;
}) {
  const [params, localeRaw] = await Promise.all([searchParams, getLocale()]);
  const season = await requireSeasonParam(params, "/");
  const place = resolvePlaceParam(params);
  return (
    <CachedAtlasGrid
      locale={localeRaw as AppLocale}
      season={season}
      place={place}
    />
  );
}

function AtlasGridSkeleton() {
  return (
    <div
      className="flex flex-col gap-4"
      data-testid="atlas-grid-skeleton"
      aria-hidden
    >
      <div className="flex items-center justify-between gap-3">
        <div className="h-4 w-16 rounded bg-paper-2" />
        <div className="h-8.5 w-26 rounded-full bg-paper-2" />
      </div>
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4">
        {Array.from({ length: 8 }, (_, i) => (
          <li
            key={i}
            className="flex h-26 items-center gap-3 rounded-xl p-3 shadow-(--raised) sm:h-80 sm:flex-col"
          >
            <div className="size-20 shrink-0 rounded-lg bg-paper-2 sm:size-48" />
            <div className="flex flex-1 flex-col gap-2">
              <div className="h-4 w-32 rounded-md bg-paper-2" />
              <div className="h-3 w-24 rounded-md bg-paper-2" />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function HomePage({
  searchParams,
}: {
  searchParams: Promise<SeasonSearch>;
}) {
  return (
    <>
      <div className="flex w-full flex-1 flex-col">
        <AtlasChrome />

        <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-2 px-4 pt-2 pb-4 sm:px-6 md:px-8">
          <div className="group flex flex-col gap-4">
            <Suspense fallback={<AtlasFilterBarSkeleton />}>
              <AtlasFilterBar pathname="/" />
            </Suspense>

            <AnimatedSuspense fallback={<AtlasGridSkeleton />}>
              <AtlasListSection searchParams={searchParams} />
            </AnimatedSuspense>
          </div>
        </div>
      </div>
      <Suspense fallback={<SiteFooterFallback />}>
        <LocaleSiteFooter />
      </Suspense>
    </>
  );
}
