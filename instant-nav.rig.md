# instant-nav rig: birds-in-ueno

- BUILD: `EXPOSE_TESTING_API=1 BROWSER_TEST_FIXTURES=1 pnpm build` followed by `PLAYWRIGHT_PRODUCTION=1 pnpm exec playwright test tests/browser/instant-nav.spec.ts` (Playwright `webServer` owns `pnpm start --hostname 127.0.0.1 --port 3100`)
- EXPOSE: `process.env.EXPOSE_TESTING_API === "1"` gates `experimental.exposeTestingApiInProductionBuild` in `next.config.ts`
- RUN: `PLAYWRIGHT_PRODUCTION=1 pnpm exec playwright test tests/browser/instant-nav.spec.ts` (or pass `BASE_URL=http://127.0.0.1:<port>` against a separately running `next start`)
- TEST USER: public; no authentication; state: `BROWSER_TEST_FIXTURES=1` enables `/[locale]/test-fixture` and fixture species slugs (`winter-demo-bird`, `summer-demo-bird`, `unavailable-demo-bird`); live Convex data populates `/en?season=winter` when `.env.local` has `NEXT_PUBLIC_CONVEX_URL`
- DRIFT: `BROWSER_TEST_FIXTURES=1` must be set at build time for `/[locale]/test-fixture` and fixture slugs to resolve in production builds; real Convex data varies by seeded species list, so fixture assertions target deterministic fixture species while live Atlas checks assert structural markers and top-card parity
- CONTRACTS:
  - Initial load `/en?season=winter`: header, Place & Season pickers, subtitle, and footer commit under `instant()`; species grid streams after release
  - Initial load `/en/about`: Back to Atlas link and all 3 sections commit under `instant()`
  - Initial load `/en/audio`: Back link, heading, and credits skeleton commit under `instant()`; credits stream after release
  - Initial load `/en/atlas/winter-demo-bird?season=winter`: Back to Atlas link and postcard skeleton commit under `instant()`; species heading streams after release
  - Soft nav Season pill (`test-fixture?season=all` -> `Summer`): filtered fixture cards commit under `instant()`
  - Soft nav eager bird card #0 -> Postcard modal: dialog and species `h1` commit under `instant()`
  - Soft nav non-eager bird card -> Postcard modal: dialog frame and skeleton commit under `instant()`
  - Soft nav Home -> Footer `Audio credits`: client SPA navigation (no full reload), Audio heading and skeleton commit under `instant()`
- LOOP: local `EXPOSE_TESTING_API=1 BROWSER_TEST_FIXTURES=1 pnpm build` -> `PLAYWRIGHT_PRODUCTION=1 pnpm exec playwright test tests/browser/instant-nav.spec.ts`; agent limits: none (local build and start)
- LIVENESS: n/a; local build and start
- WALLS: `/[locale]/audio` defers Convex lookup via `await connection()` so `convex deploy --cmd 'pnpm build'` on fresh preview deployments never fails prerendering before Convex functions push; keep `connection()` there and back `loadAtlasList()` with `"use cache: remote"`
