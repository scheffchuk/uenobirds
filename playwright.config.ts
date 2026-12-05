import { defineConfig, devices } from "@playwright/test";

const port = Number(process.env.PLAYWRIGHT_PORT ?? 3100);
const externalBaseURL = process.env.BASE_URL;
const useProductionServer = process.env.PLAYWRIGHT_PRODUCTION === "1";

export default defineConfig({
  testDir: "./tests/browser",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? "line" : "list",
  use: {
    baseURL: externalBaseURL ?? `http://127.0.0.1:${port}`,
    trace: "on-first-retry",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  ...(externalBaseURL
    ? {}
    : {
        webServer: {
          command: useProductionServer
            ? `pnpm start --hostname 127.0.0.1 --port ${port}`
            : `pnpm dev --hostname 127.0.0.1 --port ${port}`,
          url: `http://127.0.0.1:${port}/en/test-fixture?season=all`,
          reuseExistingServer: false,
          timeout: 120_000,
          env: {
            BROWSER_TEST_FIXTURES: "1",
            ...(useProductionServer ? { EXPOSE_TESTING_API: "1" } : {}),
          },
        },
      }),
});
