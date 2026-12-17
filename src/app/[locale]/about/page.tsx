import type { Metadata } from "next";
import { Suspense } from "react";
import { cacheLife } from "next/cache";
import { ArrowLeftIcon } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { LocaleChromeBar } from "@/components/site/LocaleChromeBar";
import { LocaleSiteFooter } from "@/components/site/LocaleSiteFooter";
import { SiteFooterFallback } from "@/components/site/SiteFooter";
import { SeasonLink } from "@/components/season/SeasonLink";
import { buttonVariants } from "@/components/ui/button-variants";
import { FastLink } from "@/components/ui/fast-link";
import { loadMessages } from "@/i18n/load-messages";
import type { AppLocale } from "@/i18n/routing";
import { cn } from "@/lib/utils";

const SECTION_IDS = ["about", "data", "art"] as const;

export async function generateMetadata(): Promise<Metadata> {
  const tMeta = await getTranslations("Meta");
  const t = await getTranslations("About");
  return {
    title: `${t("title")} · ${tMeta("title")}`,
    description: tMeta("description"),
  };
}

async function aboutChromeCopy(locale: AppLocale) {
  "use cache";
  cacheLife("max");
  const messages = await loadMessages(locale);
  return {
    backToAtlas: messages.Nav.backToAtlas,
  };
}

async function AboutChrome() {
  const locale = (await getLocale()) as AppLocale;
  const copy = await aboutChromeCopy(locale);

  return (
    <LocaleChromeBar
      leading={
        <SeasonLink pathname="/" backLabel={copy.backToAtlas} prefetch={true} />
      }
      leadingFallback={
        <FastLink
          href="/"
          prefetch={true}
          aria-label={copy.backToAtlas}
          className={cn(
            buttonVariants({ variant: "ghost", size: "icon" }),
            "text-ink-soft hover:text-ink",
          )}
        >
          <ArrowLeftIcon />
        </FastLink>
      }
      trailing={null}
    />
  );
}

async function AboutBody() {
  const t = await getTranslations("About");

  return (
    <>
      {SECTION_IDS.map((id) => (
        <section key={id} id={id} className="flex scroll-mt-6 flex-col gap-4">
          <h2 className="font-heading text-xl tracking-wide text-ink">
            {t(`sections.${id}.title`)}
          </h2>
          <p className="text-base leading-relaxed text-ink-2">
            {t(`sections.${id}.body`)}
          </p>
        </section>
      ))}
    </>
  );
}

export default function AboutPage() {
  return (
    <>
      <article className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-12 px-6 py-12 md:px-8">
        <AboutChrome />
        <AboutBody />
      </article>
      <Suspense fallback={<SiteFooterFallback />}>
        <LocaleSiteFooter />
      </Suspense>
    </>
  );
}
