# Include Ueno Zoo birds as `zoo` Guide species

## Context

Birds in Ueno originally covered only wild, regularly-occurring birds from Ueno Park and Shinobazu Pond (~68 species), seeded from eBird hotspot histograms with seasonal **Prevalence** (0–100 per meteorological Season). Ueno Zoo sits directly inside Ueno Park and publicly exhibits ~90–120+ bird species year-round, from iconic open-air exhibits (Shoebill, Greater Flamingo, Humboldt Penguin, Red-crowned Crane) to indoor Bird House aviaries.

Visitors walking through Ueno encounter both wild park birds and Ueno Zoo birds, but zoo birds differ structurally from wild sightings:

- eBird intentionally excludes captive zoo birds, so they have no seasonal eBird Prevalence.
- Zoo birds are exhibited year-round behind zoo admission rather than migrating seasonally.
- Several native species (e.g., Great Cormorant, Black-crowned Night Heron, Mallard) occur both wild around Shinobazu Pond and inside Ueno Zoo.
- Some zoo species are flightless (penguins, emus, ostriches, cassowaries), so an "In flight" kachō-e illustration pose is inappropriate.

## Decision

1. **Mutually exclusive `habitat` (`"wild" | "zoo"`) with Wild precedence.** Each `species` document has a single canonical **Slug** derived from its scientific name and an optional `habitat` field that defaults to `"wild"` for legacy documents. If a species already occurs as a wild Guide species in Ueno Park / Shinobazu Pond, it remains `"wild"` and is skipped by the Ueno Zoo seed pipeline.
2. **Parallel trilingual Zoo exhibit metadata on `species`.** Following ADR-0005, optional zoo metadata lives directly on `species`: `zooGarden` (`"east" | "west"`), `zooAreaEn` / `zooAreaJa` / `zooAreaZhTw`, `zooUrl` (optional Tokyo Zoo Net link), and `flightless` (`boolean`). All fields participate in `curatedFields` protection so Admin edits survive re-seeding.
3. **Separate year-round display instead of synthetic Prevalence.** Zoo species do not receive synthetic eBird Prevalence scores. On species postcards, `zoo` species replace the 4-season Prevalence strip with a matching hairline `Ueno Zoo · Year-round` residency strip (including garden and exhibit area when present). On the Atlas homepage, a **Place filter** (`all` / `wild` / `zoo`, persisted as `?place=` when non-default) lets visitors browse both or filter to either, hiding the Season picker when viewing `zoo` only.
4. **Same kachō-e style with single-pose `flightless` support and `listed: false` rollout.** Zoo species use the same kachō-e illustration style and xeno-canto/Wikipedia/eBird enrichment. Species with `flightless: true` generate, review, and approve with a single perched/standing pose. Newly seeded zoo species start Unlisted (`listed: false`) so they can be illustrated, copy-checked, and approved in Admin before appearing in the public Atlas.

## Consequences

- Existing wild species records require no destructive migration; missing `habitat` resolves to `"wild"` and missing `flightless` resolves to `false`.
- Wild-only overlap precedence keeps URLs, Slugs, and eBird Prevalence clean without duplicating species cards.
- The illustration pipeline and Admin status views must support operating on `listed: false` and `flightless: true` species so new zoo birds can move smoothly from `queued` to `approved` before being marked `Listed`.
- Copy generation branches by `habitat` so zoo birds receive exhibit-aware visiting tips rather than wild Shinobazu Pond prose.
