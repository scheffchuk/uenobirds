import { SeasonPicker } from "@/components/season/SeasonPicker";
import type { SeasonFilter } from "@/lib/season/types";
import type { PlaceFilter, SeasonPickerPath } from "@/lib/season/url";

/** Season pills bound to shareable `?season=` — updates URL in-place for client filtering. */
export function SeasonFilterControl({
  season,
  place,
  pathname,
  className,
}: {
  season: SeasonFilter;
  place?: PlaceFilter;
  pathname: SeasonPickerPath;
  className?: string;
}) {
  return (
    <SeasonPicker
      value={season}
      place={place}
      pathname={pathname}
      className={className}
    />
  );
}
