"use client";

import { useEffect, useRef } from "react";
import { LanguagesIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import { getPathname } from "@/i18n/navigation";
import { routing, type AppLocale } from "@/i18n/routing";
import { stripLocalePrefix } from "@/lib/season/canonicalize";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

function isAppLocale(value: string): value is AppLocale {
  return (routing.locales as readonly string[]).includes(value);
}

/** First mount only — remounts from a prerender Suspense must not reset this. */
let switcherMountedAt: number | null = null;

export function LocaleSwitcher({ className }: { className?: string }) {
  const t = useTranslations("LocaleSwitcher");
  const locale = useLocale() as AppLocale;
  const router = useRouter();
  const mountedAtRef = useRef(switcherMountedAt);

  useEffect(() => {
    if (switcherMountedAt === null) {
      switcherMountedAt = performance.now();
    }
    mountedAtRef.current = switcherMountedAt;
  }, []);

  const localeHrefFor = (targetLocale: AppLocale) => {
    // next-intl useRouter/usePathname suspend. Persist chrome builds the hop
    // from window.location so the switcher stays mounted and Cache Components
    // can prerender the layout.
    const pathname = stripLocalePrefix(window.location.pathname);
    const query = Object.fromEntries(
      new URLSearchParams(window.location.search).entries(),
    );
    return getPathname({
      href:
        Object.keys(query).length > 0 ? { pathname, query } : pathname,
      locale: targetLocale,
    }) as Route;
  };

  return (
    <DropdownMenu
      onOpenChange={(open, eventDetails) => {
        if (
          open &&
          mountedAtRef.current !== null &&
          performance.now() - mountedAtRef.current < 400
        ) {
          eventDetails.cancel();
          return;
        }
        if (open) {
          for (const code of routing.locales) {
            if (code !== locale) {
              router.prefetch(localeHrefFor(code));
            }
          }
        }
      }}
    >
      <DropdownMenuTrigger
        render={
          <Button
            variant="outline"
            size="icon"
            className={cn(
              "size-8 rounded-lg border-0 bg-paper-2 text-ink-soft shadow-(--recess)",
              "hover:bg-paper-2 hover:text-ink aria-expanded:bg-paper-2 aria-expanded:text-ink",
              className,
            )}
          />
        }
        aria-label={t("label")}
      >
        <LanguagesIcon />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-auto min-w-36">
        <DropdownMenuGroup>
          <DropdownMenuRadioGroup
            value={locale}
            onValueChange={(next) => {
              if (isAppLocale(next) && next !== locale) {
                router.replace(localeHrefFor(next));
              }
            }}
          >
            {routing.locales.map((code) => (
              <DropdownMenuRadioItem
                key={code}
                value={code}
                className="font-mono text-[10px] tracking-[0.12em] uppercase"
              >
                {t(code)}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
