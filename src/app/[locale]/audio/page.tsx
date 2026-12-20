import type { Metadata } from "next";
import { Suspense } from "react";
import { cacheLife } from "next/cache";
import { connection } from "next/server";
import { getLocale, getTranslations } from "next-intl/server";
import { ArrowLeftIcon } from "lucide-react";
import { AudioCredits } from "@/components/site/AudioCredits";
import { LocaleChromeBar } from "@/components/site/LocaleChromeBar";
import { LocaleSiteFooter } from "@/components/site/LocaleSiteFooter";
import { SiteFooterFallback } from "@/components/site/SiteFooter";
import { buttonVariants } from "@/components/ui/button-variants";
import { FastLink } from "@/components/ui/fast-link";
import { AnimatedSuspense } from "@/components/ui/animated-suspense";
import { loadMessages } from "@/i18n/load-messages";
import type { AppLocale } from "@/i18n/routing";
import audioManifestData from "../../../../data/audio-manifest.json";
import wildGuideSpeciesData from "../../../../data/guide-species.json";
import { audioCreditsForManifest } from "@/lib/audio/credits";
import type { AudioManifest } from "@/lib/audio/types";
import { loadAtlasList } from "@/lib/guide/load-atlas-list";
import { cn } from "@/lib/utils";

const audioManifest = audioManifestData as AudioManifest;
const wildGuideSlugs = (wildGuideSpeciesData as Array<{ slug: string }>).map(
  (sp) => sp.slug,
);

async function loadScopedAudioCredits() {
  if (!process.env.NEXT_PUBLIC_CONVEX_URL) {
    return audioCreditsForManifest(audioManifest, wildGuideSlugs);
  }
  // Defer Convex lookup to request time so `convex deploy --cmd 'pnpm build'`
  // on fresh preview deployments doesn't fail prerendering before functions push.
  await connection();
  try {
    const listed = await loadAtlasList();
    const listedWithAudio = listed
      .filter((sp) => sp.audio?.status === "available")
      .map((sp) => sp.slug);
    return audioCreditsForManifest(audioManifest, listedWithAudio);
  } catch {
    return [];
  }
}

export async function generateMetadata(): Promise<Metadata> {
  const tMeta = await getTranslations("Meta");
  const t = await getTranslations("Audio");
  return {
    title: `${t("title")} · ${tMeta("title")}`,
    description: t("body"),
  };
}

async function audioChromeCopy(locale: AppLocale) {
  "use cache";
  cacheLife("max");
  const messages = await loadMessages(locale);
  return {
    backToAbout: messages.Nav.about,
  };
}

async function AudioChrome() {
  const locale = (await getLocale()) as AppLocale;
  const copy = await audioChromeCopy(locale);

  return (
    <LocaleChromeBar
      leading={
        <FastLink
          href="/about"
          className={cn(
            buttonVariants({ variant: "ghost", size: "icon" }),
            "text-ink-soft hover:text-ink",
          )}
          aria-label={copy.backToAbout}
        >
          <ArrowLeftIcon />
        </FastLink>
      }
      trailing={null}
    />
  );
}

async function AudioHeader() {
  const t = await getTranslations("Audio");
  return (
    <header className="flex flex-col gap-3">
      <h1 className="font-heading text-[clamp(26px,4vw,42px)] leading-none tracking-tight text-ink">
        {t("title")}
      </h1>
      <p className="text-base leading-relaxed text-ink-2">{t("body")}</p>
    </header>
  );
}

async function AudioCreditsSection() {
  const [localeRaw, t, audioCredits] = await Promise.all([
    getLocale(),
    getTranslations("Audio"),
    loadScopedAudioCredits(),
  ]);

  return (
    <AudioCredits
      locale={localeRaw as AppLocale}
      credits={audioCredits}
      labels={{
        recordist: t("recordist"),
        catalogue: t("catalogue"),
        source: t("source"),
        license: t("license"),
        none: t("none"),
      }}
    />
  );
}

const AUDIO_CREDIT_SKELETON_ROWS = [
  ["w-16", "w-24"],
  ["w-20", "w-16"],
  ["w-28", "w-36"],
  ["w-14", "w-20"],
] as const;

function AudioCreditsSkeleton() {
  return (
    <ol
      data-testid="audio-credits-skeleton"
      className="flex flex-col gap-5"
      aria-hidden
    >
      {Array.from({ length: 6 }, (_, i) => (
        <li
          key={i}
          className="border-t border-hairline pt-4 first:border-t-0 first:pt-0"
        >
          <div className="flex h-7 items-center">
            <div className="h-4.5 w-44 rounded bg-paper-2" />
          </div>
          <div className="flex h-5 items-center">
            <div className="h-3.5 w-32 rounded bg-paper-2" />
          </div>
          <div className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
            {AUDIO_CREDIT_SKELETON_ROWS.map(([dtWidth, ddWidth], row) => (
              <div key={row} className="contents">
                <div className="flex h-5 items-center">
                  <div className={cn("h-3.5 rounded bg-paper-2", dtWidth)} />
                </div>
                <div className="flex h-5 items-center">
                  <div className={cn("h-3.5 rounded bg-paper-2", ddWidth)} />
                </div>
              </div>
            ))}
          </div>
        </li>
      ))}
    </ol>
  );
}

export default function AudioPage() {
  return (
    <>
      <article className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-10 px-6 py-12 md:px-8">
        <AudioChrome />
        <div className="flex flex-col gap-8">
          <AudioHeader />
          <AnimatedSuspense fallback={<AudioCreditsSkeleton />}>
            <AudioCreditsSection />
          </AnimatedSuspense>
        </div>
      </article>
      <Suspense fallback={<SiteFooterFallback />}>
        <LocaleSiteFooter />
      </Suspense>
    </>
  );
}
