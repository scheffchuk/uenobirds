import type { Route } from "next";
import Link from "next/link";
import { loadMessages } from "@/i18n/load-messages";
import type { AppLocale } from "@/i18n/routing";
import { SITE_FOOTER } from "@/lib/site/attribution";

const FOOTER_CLASS = "mt-auto px-6 py-5 md:px-10 md:py-6";

/** Footer copy from the cached message catalog (per Locale). */
export async function SiteFooter({ locale }: { locale: AppLocale }) {
  const messages = await loadMessages(locale);
  const t = messages.Footer;

  return (
    <footer className={FOOTER_CLASS}>
      <div className="mx-auto max-w-3xl text-center">
        <p className="font-mono text-[10px] tracking-[0.18em] text-ink-soft uppercase">
          {t.credit}{" "}
          <a
            href={SITE_FOOTER.creditUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="underline decoration-hairline underline-offset-4 transition-colors hover:text-ink"
          >
            {SITE_FOOTER.creditName}
          </a>
          {" · "}
          <a
            href={SITE_FOOTER.creditSiteUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="underline decoration-hairline underline-offset-4 transition-colors hover:text-ink"
          >
            {SITE_FOOTER.creditSite}
          </a>
          {" · "}
          {t.createdBy}{" "}
          <a
            href={SITE_FOOTER.authorUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="underline decoration-hairline underline-offset-4 transition-colors hover:text-ink"
          >
            {SITE_FOOTER.author}
          </a>
          {" · "}
          <Link
            href={`/${locale}/audio` as Route}
            className="underline decoration-hairline underline-offset-4 transition-colors hover:text-ink"
          >
            {t.audioCredits}
          </Link>
        </p>
      </div>
    </footer>
  );
}

export function SiteFooterFallback() {
  return (
    <footer className={FOOTER_CLASS} aria-hidden>
      <div className="mx-auto max-w-3xl text-center">
        <p className="invisible font-mono text-[10px] tracking-[0.18em] uppercase">
          {"\u00A0"}
          <br className="sm:hidden" />
          <span className="sm:hidden">{"\u00A0"}</span>
        </p>
      </div>
    </footer>
  );
}
