import type { Metadata } from "next";
import { Suspense } from "react";
import { cacheLife } from "next/cache";
import { ArrowLeftIcon } from "lucide-react";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { loadListedSpecies } from "@/lib/guide/load-listed-species";
import { longFormForLocale, nameStackForLocale } from "@/lib/locale/species";
import { AtlasDetailView } from "./AtlasDetailView";
import { PostcardSkeleton } from "@/components/atlas/PostcardSkeleton";
import { LocaleChromeBar } from "@/components/site/LocaleChromeBar";
import { LocaleSiteFooter } from "@/components/site/LocaleSiteFooter";
import { SiteFooterFallback } from "@/components/site/SiteFooter";
import { SeasonLink } from "@/components/season/SeasonLink";
import { AnimatedSuspense } from "@/components/ui/animated-suspense";
import { buttonVariants } from "@/components/ui/button-variants";
import { FastLink } from "@/components/ui/fast-link";
import { loadMessages } from "@/i18n/load-messages";
import type { AppLocale } from "@/i18n/routing";
import { cn } from "@/lib/utils";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const [localeRaw, t, species] = await Promise.all([
    getLocale(),
    getTranslations("AtlasDetail"),
    loadListedSpecies(slug),
  ]);
  const locale = localeRaw as AppLocale;
  if (!species) {
    return { title: t("notFound") };
  }
  const stack = nameStackForLocale(species, locale);
  const description = longFormForLocale(species, "description", locale);
  return {
    title: `${stack.primary} · ${stack.secondary[0] ?? stack.scientific}`,
    ...(description ? { description } : {}),
  };
}

async function detailChromeCopy(locale: AppLocale) {
  "use cache";
  cacheLife("max");
  const messages = await loadMessages(locale);
  return {
    backToAtlas: messages.Nav.backToAtlas,
  };
}

async function AtlasSpeciesChrome() {
  const locale = (await getLocale()) as AppLocale;
  const copy = await detailChromeCopy(locale);

  return (
    <LocaleChromeBar
      leading={
        <SeasonLink
          pathname="/"
          backLabel={copy.backToAtlas}
          prefetch={true}
          className="self-start"
        />
      }
      leadingFallback={
        <FastLink
          href="/"
          prefetch={true}
          aria-label={copy.backToAtlas}
          className={cn(
            buttonVariants({ variant: "ghost", size: "icon" }),
            "self-start text-ink-soft hover:text-ink",
          )}
        >
          <ArrowLeftIcon />
        </FastLink>
      }
      trailing={null}
    />
  );
}

async function AtlasSpeciesBody({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [localeRaw, species] = await Promise.all([
    getLocale(),
    loadListedSpecies(slug),
  ]);
  if (!species) notFound();

  return <AtlasDetailView species={species} locale={localeRaw as AppLocale} />;
}

function AtlasDetailSkeleton() {
  return <PostcardSkeleton testId="atlas-detail-skeleton" />;
}

export default function AtlasSpeciesPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <>
      <article className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-5 px-6 pt-4 pb-4 md:px-8 md:pt-5">
        <AtlasSpeciesChrome />
        <AnimatedSuspense fallback={<AtlasDetailSkeleton />}>
          <AtlasSpeciesBody params={params} />
        </AnimatedSuspense>
      </article>
      <Suspense fallback={<SiteFooterFallback />}>
        <LocaleSiteFooter />
      </Suspense>
    </>
  );
}
