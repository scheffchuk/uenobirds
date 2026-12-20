import type { Metadata } from "next";
import { Suspense } from "react";
import { cacheLife, cacheTag } from "next/cache";
import { getLocale, getTranslations } from "next-intl/server";
import { AtlasCatalog } from "./atlas/AtlasCatalog";
import { CompactScrollHeader } from "@/components/atlas/CompactScrollHeader";
import { AtlasFilterBar } from "@/components/season/AtlasFilterBar";
import { AtlasFilterBarSkeleton } from "@/components/season/AtlasFilterBarSkeleton";
import { LocaleSiteFooter } from "@/components/site/LocaleSiteFooter";
import { SiteFooterFallback } from "@/components/site/SiteFooter";
import { AnimatedSuspense } from "@/components/ui/animated-suspense";
import { loadMessages } from "@/i18n/load-messages";
import type { AppLocale } from "@/i18n/routing";
import { projectAtlasCatalog } from "@/lib/atlas/catalog";
import { GUIDE_SPECIES_TAG } from "@/lib/guide/cache-tags";
import { loadAtlasList } from "@/lib/guide/load-atlas-list";
import {
  requireSeasonParam,
  resolvePlaceParam,
  type SeasonSearch,
} from "@/lib/season/require-param";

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

async function loadLocalizedAtlasCatalog(locale: AppLocale) {
  "use cache";
  cacheLife("max");
  cacheTag(GUIDE_SPECIES_TAG);
  const species = await loadAtlasList();
  return projectAtlasCatalog(species, locale);
}

async function AtlasListSection({
  searchParams,
}: {
  searchParams: Promise<SeasonSearch>;
}) {
  const [params, localeRaw] = await Promise.all([searchParams, getLocale()]);
  const season = await requireSeasonParam(params, "/");
  const place = resolvePlaceParam(params);
  const catalog = await loadLocalizedAtlasCatalog(localeRaw as AppLocale);
  return (
    <AtlasCatalog
      catalog={catalog}
      initialSeason={season}
      initialPlace={place}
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
        <div className="flex h-[16.5px] items-center">
          <div className="h-3 w-14 rounded bg-paper-2" />
        </div>
        <div className="h-[34px] w-[102px] rounded-full bg-paper-2 shadow-(--recess)" />
      </div>
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4">
        {Array.from({ length: 12 }, (_, i) => (
          <li key={i} className="atlas-grid-item">
            <div className="relative flex h-full flex-row items-center gap-0 overflow-hidden rounded-[6px] border border-(--card-rule) bg-(--card-stock) bg-(image:--paper-grain) py-2 pr-12 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.7),0_2px_6px_rgba(26,22,18,0.05)] sm:flex-col sm:items-stretch sm:p-2">
              <div className="flex min-w-0 flex-1 items-center gap-3 sm:flex-col sm:items-stretch sm:gap-0">
                <div className="w-24 shrink-0 pl-2 sm:w-auto sm:p-0">
                  <div className="edo-plate-well aspect-square w-full" />
                </div>
                <div className="flex min-w-0 flex-1 flex-col gap-0.5 py-1.5 sm:justify-center sm:py-2 sm:pr-11 sm:pl-2.5">
                  <div className="flex h-[19.25px] items-center">
                    <div className="h-3.5 w-28 max-w-full rounded bg-ink/[0.08]" />
                  </div>
                  <div className="flex h-[15px] items-center">
                    <div className="h-2.5 w-24 max-w-full rounded bg-ink/[0.06]" />
                  </div>
                </div>
              </div>
              <div className="absolute top-1/2 right-2 flex size-10 -translate-y-1/2 items-center justify-center sm:top-auto sm:right-2 sm:bottom-2.5 sm:translate-y-0">
                <div className="size-4 rounded-full bg-ink/[0.07]" />
              </div>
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
