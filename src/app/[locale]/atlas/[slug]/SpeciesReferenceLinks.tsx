import { ArrowUpRightIcon } from "lucide-react";

export type SpeciesReferenceLabels = {
  wikipedia: string;
  ebird: string;
  uenoZoo?: string;
  viewOnWikipedia: string;
  viewOnEbird: string;
  viewOnUenoZoo?: string;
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
  if (!wikipediaUrl && !ebirdUrl && !zooUrl) return null;

  const zooShort = labels.uenoZoo ?? "Ueno Zoo";
  const zooFull = labels.viewOnUenoZoo ?? zooShort;

  return (
    <div className="flex flex-wrap justify-end gap-1.5">
      {zooUrl ? (
        <a
          href={zooUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`${zooFull} (${labels.opensNewTab})`}
          className="postcard-action-pill"
        >
          <span>{compact ? zooShort : zooFull}</span>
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
