import { Suspense, type ReactNode } from "react";
import { notFound } from "next/navigation";
import { getLocale } from "next-intl/server";
import { loadListedSpecies } from "@/lib/guide/load-listed-species";
import { AtlasDetailView } from "@/app/[locale]/atlas/[slug]/AtlasDetailView";
import { PostcardModal } from "@/components/atlas/PostcardModal";
import { AnimatedSuspense } from "@/components/ui/animated-suspense";
import type { AppLocale } from "@/i18n/routing";

async function ModalSpeciesBody({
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

  return (
    <AtlasDetailView
      species={species}
      locale={localeRaw as AppLocale}
      inModal
    />
  );
}

function ModalSkeleton() {
  return (
    <div
      data-testid="postcard-modal-skeleton"
      className="postcard-sheet postcard-sheet-modal grid grid-cols-1 gap-1.5 p-1.5 sm:gap-2 sm:p-2 md:grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)]"
      aria-hidden
    >
      <div className="postcard-visual-panel min-h-56 sm:min-h-64 md:min-h-[420px]" />
      <div className="flex flex-col gap-1.5 sm:gap-2">
        <div className="postcard-panel postcard-identity-panel h-24" />
        <div className="postcard-panel postcard-tail-panel min-h-64 flex-1" />
      </div>
    </div>
  );
}

function PostcardModalFallback({ children }: { children: ReactNode }) {
  return (
    <div
      className="postcard-modal-root fixed inset-0 z-50 grid place-items-end justify-items-center p-0 pt-3 md:place-items-center md:p-8"
      aria-hidden
    >
      <div className="postcard-modal-backdrop fixed inset-0" />
      <div className="postcard-modal-frame relative z-10 flex max-h-[calc(100dvh-12px)] w-full max-w-[820px] flex-col overflow-hidden rounded-t-2xl md:max-h-[min(86dvh,600px)] md:rounded-[6px]">
        <div className="flex h-8 w-full shrink-0 items-center justify-center bg-(--card-stock) md:hidden">
          <span className="h-1 w-10 rounded-full bg-ink/25" />
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-(--card-stock) p-1.5 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] md:p-0">
          {children}
        </div>
      </div>
    </div>
  );
}

export default function InterceptedSpeciesModalPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense
      fallback={
        <PostcardModalFallback>
          <ModalSkeleton />
        </PostcardModalFallback>
      }
    >
      <PostcardModal>
        <AnimatedSuspense fallback={<ModalSkeleton />}>
          <ModalSpeciesBody params={params} />
        </AnimatedSuspense>
      </PostcardModal>
    </Suspense>
  );
}
