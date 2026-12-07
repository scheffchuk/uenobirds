import type { AppLocale } from "@/i18n/routing";
import { seasonAt } from "./calendar";
import { SEASONS, type SeasonFilter } from "./types";

export const SEASON_FILTERS = [
  ...SEASONS,
  "all",
] as const satisfies readonly SeasonFilter[];

const SEASON_FILTER_SET: ReadonlySet<string> = new Set(SEASON_FILTERS);

export function isSeasonFilter(value: string): value is SeasonFilter {
  return SEASON_FILTER_SET.has(value);
}

export const PLACE_FILTERS = ["all", "wild", "zoo"] as const;

export type PlaceFilter = (typeof PLACE_FILTERS)[number];

const PLACE_FILTER_SET: ReadonlySet<string> = new Set(PLACE_FILTERS);

export function isPlaceFilter(value: string): value is PlaceFilter {
  return PLACE_FILTER_SET.has(value);
}

/** `?season=` when valid; otherwise undefined (do not invent a default). */
export function readSeasonSearchParam(
  value: string | string[] | undefined,
): SeasonFilter | undefined {
  const raw = Array.isArray(value) ? value[0] : value;
  if (typeof raw === "string" && isSeasonFilter(raw)) return raw;
  return undefined;
}

/** `?place=` when valid; defaults to `"all"` when missing or invalid. */
export function readPlaceSearchParam(
  value: string | string[] | undefined,
): PlaceFilter {
  const raw = Array.isArray(value) ? value[0] : value;
  if (typeof raw === "string" && isPlaceFilter(raw)) return raw;
  return "all";
}

/**
 * Effective Season filter for the Atlas.
 * Explicit values win; missing/invalid → current Season for `instant` (pass Tokyo wall clock from the client).
 */
export function resolveSeasonFilter(
  value: string | string[] | undefined,
  instant: Date | number,
): SeasonFilter {
  return readSeasonSearchParam(value) ?? seasonAt(instant);
}

/** Paths that may carry a Season/Place filter query. */
export type SeasonHrefPath =
  | "/"
  | "/test-fixture"
  | `/atlas/${string}`;

/** Atlas home and the Atlas Playwright fixture. */
export type SeasonPickerPath = "/" | "/test-fixture";

export type FilterQuery = {
  season?: SeasonFilter;
  place?: Exclude<PlaceFilter, "all">;
};

/** Pathname, or pathname + `?season=` / non-default `?place=`. */
export function hrefWithSeason(
  pathname: SeasonHrefPath,
  season: SeasonFilter | undefined,
  place?: PlaceFilter,
): SeasonHrefPath | { pathname: SeasonHrefPath; query: FilterQuery } {
  const query: FilterQuery = {};
  if (season) query.season = season;
  if (place && place !== "all") query.place = place;
  return Object.keys(query).length > 0 ? { pathname, query } : pathname;
}

/** Concrete locale-prefixed URL string for `history.replaceState` filter pills. */
export function localizedHrefWithSeason(
  locale: AppLocale,
  pathname: SeasonPickerPath,
  season: SeasonFilter | undefined,
  place?: PlaceFilter,
): string {
  const base = pathname === "/" ? `/${locale}` : `/${locale}${pathname}`;
  const params = new URLSearchParams();
  if (season) params.set("season", season);
  if (place && place !== "all") params.set("place", place);
  const query = params.toString();
  return query ? `${base}?${query}` : base;
}
