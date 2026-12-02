# Birds in Ueno

A curated, trilingual (EN / JA / ZH-TW) bird guide for Ueno Park, Shinobazu Pond, and Ueno Zoo in Tokyo. The Atlas lists and filters wild bird illustrations by seasonal Prevalence alongside birds publicly exhibited year-round at Ueno Zoo. Visually inspired by AvianVisitors, reimplemented on Next.js + Convex.

## Language

**Prevalence**:
How frequently a wild species is encountered in Ueno Park / Shinobazu Pond during a given season, as a number from 0 (absent) to 100. One value per wild species per season; drives whether and in what order a wild bird appears in the seasonal Atlas. Not used for Ueno Zoo species (which are exhibited year-round).
_Avoid_: commonness, commonness score, likelihood, abundance

**Season**:
One of the four meteorological windows used for Prevalence: Winter (Dec–Feb), Spring (Mar–May), Summer (Jun–Aug), Autumn (Sep–Nov). Not a filter choice by itself — see Season filter.
_Avoid_: time window, period, all-year

**Season filter**:
The Atlas seasonal filter for wild birds: a Season or All-year. All-year includes and orders wild species by seasonal-max Prevalence. The Atlas home route always carries an explicit `?season=` query. Missing or invalid `?season=` on that route **redirects** (307) to the current Season in Asia/Tokyo — never All-year. All-year is only active when the URL says `all`. A shared `/en` opened in January becomes January’s Season; a pinned Season is one whose query is present.
_Avoid_: season param, default season, current season tab

**Habitat**:
Whether a Guide species is encountered **wild** in Ueno Park / Shinobazu Pond (`wild`) or exhibited inside Ueno Zoo (`zoo`). Mutually exclusive per species: **wild takes precedence** on overlap species (if a species occurs regularly wild in the park, its record stays `wild` and is not duplicated or retagged as `zoo`). Legacy records without an explicit field default to `wild`.
_Avoid_: origin, category, captive flag, source type

**Place filter**:
The top-level Atlas location filter: All (`all`), Wild (`wild`), or Ueno Zoo (`zoo`). Defaults to `all` (omitted from the URL); non-default selections persist as `?place=wild` or `?place=zoo`. Selecting `zoo` hides the Season filter because zoo birds are exhibited year-round.
_Avoid_: habitat tab, zoo toggle, location param

**Zoo exhibit**:
Optional location metadata for a `zoo` Guide species: `zooGarden` (`east` or `west` — East Garden / 東園 or West Garden / 西園), parallel trilingual exhibit area labels (`zooAreaEn`, `zooAreaJa`, `zooAreaZhTw`), an optional `zooUrl` linking to Tokyo Zoo Net, and a `flightless` boolean indicating single-pose (perched/standing only) artwork.
_Avoid_: enclosure, cage, pen

**Slug**:
The canonical URL-safe identifier for a species, derived deterministically from the scientific name at create time (lowercase, non-alphanumerics to hyphens). Keys the illustration assets, masks, dims, and atlas routes. The flight-pose variant appends `-2`. Immutable after create — later scientific-name edits do not rewrite it.
_Avoid_: id, key, species code

**Curated field**:
A species field whose value was hand-edited in the admin UI. Re-seeding never overwrites curated fields; all other fields are owned by the seed pipeline.
_Avoid_: manual override, locked field

**Illustration status**:
Where a species' artwork sits in the generation lifecycle: queued, generating, pending review, approved, or failed. The Atlas lists every Listed species regardless of status.
_Avoid_: image state, art status

**Anatomy reference**:
A photograph of the actual species (auto-fetched from Wikipedia, admin-overridable) attached to a generation request to anchor identity and markings. Flightless species only use a perch/standing anatomy reference.
_Avoid_: reference photo, source image

**Style reference**:
An Edo-period kachō-e print (Koson / Yoshida) attached to a generation request so the model borrows its painting technique. Mapped by genus and pose.
_Avoid_: style image, art sample

**Guide species**:
A bird that belongs in the curated Ueno guide — either a wild, regularly-occurring bird at Ueno Park / Shinobazu Pond (`wild`), or a bird species publicly exhibited at Ueno Zoo (`zoo`) that is not already covered as a wild Guide species. Escapes, domestics, and one-off wild vagrants are excluded at review; established ferals with multi-season Prevalence may be kept.
_Avoid_: checklist species, eBird species, recorded species

**Atlas**:
The species catalog — homepage list and detail pages for every Listed Guide species, not gated by Illustration status.
_Avoid_: gallery, directory, species index

**Listed**:
Whether a Guide species appears in the public Atlas. Unlisted species stay in the database (restorable) but are omitted from visitor queries. Soft-hide replaces hard delete. Owner-controlled — re-seed never changes it. Newly seeded Ueno Zoo species start Unlisted until their artwork and copy are reviewed in Admin.
_Avoid_: deleted, archived, active, published

**Locale**:
The visitor's primary language among EN, JA, and ZH-TW. Drives UI chrome and which long-form species fields (description, spotting tips, zoo exhibit area) are shown as primary. Other common names stay visible so the guide remains trilingual in identity; Locale does not hide cross-language names. JA is the default when browser language negotiation does not match EN, JA, or ZH-TW. Empty long-form fields fall back to EN only — never to a third Locale. On species pages the Locale common name is the headline; the other two common names follow as secondary lines (EN first among those when Locale is not EN); scientific name stays last.
_Avoid_: language preference, i18n mode, active language
