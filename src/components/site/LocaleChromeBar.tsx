import { Suspense, type ReactNode } from "react";
import { LocaleSwitcher } from "@/components/site/LocaleSwitcher";
import { cn } from "@/lib/utils";

function LeadingFallback() {
  return <div className="size-8 shrink-0" aria-hidden />;
}

function TrailingFallback() {
  return (
    <div
      className="size-8 shrink-0 rounded-lg bg-paper-2 shadow-(--recess)"
      aria-hidden
    />
  );
}

/** Layout-stable placeholder matching LocaleChromeBar’s usual height. */
export function LocaleChromeBarFallback({
  className,
  showLeading = true,
  showTrailing = true,
}: {
  className?: string;
  showLeading?: boolean;
  showTrailing?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-3",
        showLeading ? "justify-between" : "justify-end",
        className,
      )}
      aria-hidden
    >
      {showLeading ? <LeadingFallback /> : null}
      {showTrailing ? <TrailingFallback /> : null}
    </div>
  );
}

/**
 * Public Locale toolbar: optional leading control + trailing (LocaleSwitcher by default).
 * Suspense wraps leading so SeasonLink / useSearchParams never remount the switcher.
 */
export function LocaleChromeBar({
  leading,
  leadingFallback,
  trailing,
  className,
}: {
  leading?: ReactNode;
  /** Static fallback rendered while `leading` (e.g. SeasonLink) suspends during prerender. */
  leadingFallback?: ReactNode;
  /** Defaults to LocaleSwitcher. Pass `null` to hide. */
  trailing?: ReactNode | null;
  className?: string;
}) {
  const end = trailing === undefined ? <LocaleSwitcher /> : trailing;

  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-3",
        leading ? "justify-between" : "justify-end",
        className,
      )}
    >
      {leading ? (
        <Suspense fallback={leadingFallback ?? <LeadingFallback />}>
          {leading}
        </Suspense>
      ) : null}
      {end}
    </div>
  );
}
