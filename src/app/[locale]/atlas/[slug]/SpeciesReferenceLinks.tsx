import { ArrowUpRightIcon } from "lucide-react";
import { safeExternalUrl } from "@/lib/audio/credits";

export type SpeciesReferenceLabels = {
  wikipedia: string;
  ebird: string;
  uenoZoo: string;
  viewOnWikipedia: string;
  viewOnEbird: string;
  viewOnUenoZoo: string;
  opensNewTab: string;
};

/** External Wikipedia, eBird, and optional Tokyo Zoo Net reference pills. */
export function SpeciesReferenceLinks({
  wikipediaUrl,
  ebirdUrl,
  zooUrl,
  labels,
  compact = false,
}: {
  wikipediaUrl?: string;
  ebirdUrl?: string;
  zooUrl?: string;
  labels: SpeciesReferenceLabels;
  compact?: boolean;
}) {
  const safeZooUrl = zooUrl ? safeExternalUrl(zooUrl) : undefined;
  if (!wikipediaUrl && !ebirdUrl && !safeZooUrl) return null;

  return (
    <div className="flex flex-wrap justify-end gap-1.5">
      {safeZooUrl ? (
        <a
          href={safeZooUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`${labels.viewOnUenoZoo} (${labels.opensNewTab})`}
          className="postcard-action-pill"
        >
          <span>{compact ? labels.uenoZoo : labels.viewOnUenoZoo}</span>
          <ArrowUpRightIcon aria-hidden className="size-3 text-ink-soft" />
        </a>
      ) : null}
      {wikipediaUrl ? (
        <a
          href={wikipediaUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`${labels.viewOnWikipedia} (${labels.opensNewTab})`}
          className="postcard-action-pill"
        >
          <span>{compact ? labels.wikipedia : labels.viewOnWikipedia}</span>
          <ArrowUpRightIcon aria-hidden className="size-3 text-ink-soft" />
        </a>
      ) : null}
      {ebirdUrl ? (
        <a
          href={ebirdUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`${labels.viewOnEbird} (${labels.opensNewTab})`}
          className="postcard-action-pill"
        >
          <span>{compact ? labels.ebird : labels.viewOnEbird}</span>
          <ArrowUpRightIcon aria-hidden className="size-3 text-ink-soft" />
        </a>
      ) : null}
    </div>
  );
}
