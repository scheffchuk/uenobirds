import { getTranslations } from "next-intl/server";
import { SeasonPickerSkeleton } from "@/components/season/SeasonPickerSkeleton";
import { PLACE_FILTERS } from "@/lib/season/url";
import { cn } from "@/lib/utils";
import {
  seasonPickerItem,
  seasonPickerTrack,
} from "@/components/season/season-picker-layout";

/** Layout-matched placeholder for AtlasFilterBar during static shell prerender. */
export async function AtlasFilterBarSkeleton() {
  const tPlace = await getTranslations("Place");
  return (
    <>
      <div className="mx-auto h-5 w-48" aria-hidden />
      <div
        className="flex flex-wrap items-center justify-center gap-2.5"
        aria-hidden
      >
        <div className={cn(seasonPickerTrack)}>
          {PLACE_FILTERS.map((id) => (
            <span key={id} className={cn(seasonPickerItem, "invisible")}>
              {tPlace(id)}
            </span>
          ))}
        </div>
        <SeasonPickerSkeleton />
      </div>
    </>
  );
}
