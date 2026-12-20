import { Suspense, type ReactNode } from "react";
import { notFound } from "next/navigation";
import { getLocale } from "next-intl/server";
import { loadListedSpecies } from "@/lib/guide/load-listed-species";
import { AtlasDetailView } from "@/app/[locale]/atlas/[slug]/AtlasDetailView";
import { PostcardModal } from "@/components/atlas/PostcardModal";
import { PostcardSkeleton } from "@/components/atlas/PostcardSkeleton";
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
  return <PostcardSkeleton inModal testId="postcard-modal-skeleton" />;
}

function PostcardModalFallback({ children }: { children: ReactNode }) {
  return (
    <div
      className="postcard-modal-root fixed inset-0 z-50 grid place-items-end justify-items-center p-0 pt-[max(3.5rem,env(safe-area-inset-top,0px)+1rem)] md:place-items-center md:p-8"
      aria-hidden
    >
      <div className="postcard-modal-backdrop fixed inset-0" />
      <div className="postcard-modal-frame relative z-10 flex max-h-[calc(100dvh-max(3.5rem,env(safe-area-inset-top,0px)+1rem))] w-full max-w-[820px] flex-col overflow-hidden rounded-t-2xl md:max-h-[min(86dvh,600px)] md:rounded-[6px]">
        <div className="relative flex h-11 w-full shrink-0 items-center justify-center bg-(--card-stock) md:hidden">
          <span className="h-1 w-11 rounded-full bg-ink/25" />
          <span className="absolute top-1/2 right-3.5 size-7 -translate-y-1/2 rounded-full bg-paper-2/90 shadow-[inset_0_0_0_1px_var(--card-rule)]" />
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
