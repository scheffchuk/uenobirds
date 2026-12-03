"use client";

import { useSearchParams } from "next/navigation";
import {
  readPlaceSearchParam,
  readSeasonSearchParam,
  type PlaceFilter,
} from "@/lib/season/url";
import type { SeasonFilter } from "@/lib/season/types";

/** Present `?season=` only — undefined when missing/invalid (for nav links). */
export function useSeasonQuery(): SeasonFilter | undefined {
  const searchParams = useSearchParams();
  return readSeasonSearchParam(searchParams.get("season") ?? undefined);
}

/** Present `?place=` filter (defaults to `"all"`). */
export function usePlaceQuery(): PlaceFilter {
  const searchParams = useSearchParams();
  return readPlaceSearchParam(searchParams.get("place") ?? undefined);
}
