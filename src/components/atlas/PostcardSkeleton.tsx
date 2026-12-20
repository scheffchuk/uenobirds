import { cn } from "@/lib/utils";

/**
 * Layout-matched skeleton for `AtlasDetailView` (both standalone detail page
 * and intercepted `PostcardModal`). Mirrors the responsive geometry of
 * `SpeciesIllustrations`, the identity header, and the description/prevalence
 * tail panel so streaming in species data causes minimal layout shift.
 */
export function PostcardSkeleton({
  inModal = false,
  testId,
}: {
  inModal?: boolean;
  testId: string;
}) {
  return (
    <div className={cn("flex flex-1 flex-col", !inModal && "justify-center")}>
      <div
        data-testid={testId}
        className={cn(
          "postcard-sheet grid grid-cols-1 gap-1.5 p-1.5 sm:gap-2 sm:p-2 md:grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)] md:items-stretch",
          !inModal && "mx-auto w-full max-w-[820px]",
          inModal && "postcard-sheet-modal",
        )}
        aria-hidden
      >
        <div className="flex min-w-0">
          <div
            className={cn(
              "postcard-visual-panel relative flex w-full flex-col items-center justify-center overflow-hidden md:h-full",
              inModal
                ? "min-h-56 px-5 pt-5 pb-14 sm:min-h-64 md:min-h-[420px]"
                : "min-h-64 px-5 pt-6 pb-14 sm:min-h-72 md:min-h-[440px]",
            )}
          >
            <div
              className={cn(
                "aspect-square w-full",
                inModal
                  ? "max-w-52 sm:max-w-60 md:max-w-[270px]"
                  : "max-w-56 sm:max-w-64 md:max-w-[285px]",
              )}
            />
            <div className="absolute bottom-3 left-3 h-[34px] w-[70px] rounded-full bg-paper-2/95 shadow-(--recess)" />
            <div className="absolute right-3 bottom-3 flex items-center gap-1.5">
              <div className="h-7 w-22 rounded-full bg-paper-2/88 shadow-[inset_0_0_0_1px_var(--card-rule)]" />
              <div className="size-7 rounded-full bg-paper-2/88 shadow-[inset_0_0_0_1px_var(--card-rule)]" />
            </div>
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-1.5 sm:gap-2">
          <div className="postcard-panel postcard-identity-panel flex flex-col justify-between gap-2.5 px-5 py-4">
            <div className="flex h-[30px] items-center sm:h-[34.5px]">
              <div className="h-6 w-2/3 rounded-md bg-paper-2 sm:h-7" />
            </div>
            <div className="flex h-[18px] items-center">
              <div className="h-3.5 w-1/2 rounded-md bg-paper-2" />
            </div>
          </div>

          <div
            className={cn(
              "postcard-panel postcard-tail-panel flex flex-1 flex-col gap-3 px-5 py-4",
              inModal
                ? "min-h-[379px] sm:min-h-[301px] md:min-h-[368px] lg:min-h-[345px]"
                : "min-h-[400px] sm:min-h-[301px] md:min-h-[368px] lg:min-h-[345px]",
            )}
          >
            <div className="flex h-[26px] items-center sm:h-[29px]">
              <div className="h-5 w-16 rounded-md bg-paper-2" />
            </div>
            <div className="flex flex-col gap-2.5">
              <div className="flex flex-col gap-2">
                <div className="h-3.5 w-full rounded bg-paper-2" />
                <div className="h-3.5 w-11/12 rounded bg-paper-2" />
                <div className="h-3.5 w-5/6 rounded bg-paper-2" />
              </div>
              <div className="flex flex-col gap-2">
                <div className="h-3.5 w-full rounded bg-paper-2" />
                <div className="h-3.5 w-4/5 rounded bg-paper-2" />
              </div>
            </div>
            <div className="mt-auto pt-3">
              <div className="grid grid-cols-4 gap-3 border-t border-hairline/70 pt-3">
                {[0, 1, 2, 3].map((col) => (
                  <div key={col} className="flex min-w-0 flex-col gap-1">
                    <div className="flex h-4 items-center justify-between gap-1">
                      <div className="h-2.5 w-10 rounded bg-paper-2" />
                      <div className="h-2.5 w-4 rounded bg-paper-2" />
                    </div>
                    <div className="h-[2px] w-full rounded-full bg-hairline/55" />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
