import { instant } from "@next/playwright";
import { expect, test } from "@playwright/test";

test("home Atlas canonicalizes to an explicit Season", async ({ page }) => {
  await page.goto("/en");
  await expect(page).toHaveURL(/\/en\?season=(winter|spring|summer|autumn)$/);
});

test("invalid season canonicalizes to Tokyo Season, never all-year", async ({
  page,
}) => {
  await page.goto("/en?season=fall");
  await expect(page).toHaveURL(/\/en\?season=(winter|spring|summer|autumn)$/);
  expect(new URL(page.url()).searchParams.get("season")).not.toBe("all");
  expect(new URL(page.url()).searchParams.get("season")).not.toBe("fall");
});

test("legacy /atlas list redirects to home and preserves valid season", async ({
  page,
}) => {
  await page.goto("/en/atlas");
  await expect(page).toHaveURL(/\/en\?season=(winter|spring|summer|autumn)$/);

  await page.goto("/en/atlas?season=all");
  await expect(page).toHaveURL(/\/en\?season=all$/);
});

test("about is not season-canonicalized", async ({ page }) => {
  await page.goto("/en/about");
  await expect(page).toHaveURL(/\/en\/about$/);
});

test("Season pills on the Atlas fixture are instant navigations", async ({
  page,
  baseURL,
}) => {
  await page.goto("/en/test-fixture?season=all");
  await expect(page.getByText("Winter Demo Bird")).toBeVisible();

  await instant(
    page,
    async () => {
      await page.getByRole("link", { name: "Summer", exact: true }).click();
      await page.waitForURL(/test-fixture\?season=summer/);
      await expect(page.getByText("Summer Demo Bird")).toBeVisible();
    },
    { baseURL },
  );
});

test("initial load of Home Atlas commits header, interactive Place/Season pickers, and grid skeleton instantly", async ({
  page,
  baseURL,
}) => {
  await instant(
    page,
    async () => {
      await page.goto("/en?season=winter");
      await expect(
        page.getByRole("heading", { name: "Birds you’ll meet in Ueno", level: 1 }),
      ).toBeVisible();
      await expect(
        page.getByText("Birds you might spot in winter"),
      ).toBeVisible();
      await expect(
        page.getByRole("navigation", { name: "Place" }),
      ).toBeVisible();
      await expect(
        page.getByRole("navigation", { name: "Season" }),
      ).toBeVisible();
      await expect(page.getByTestId("atlas-grid-skeleton")).toBeVisible();
      await expect(page.locator(".edo-plate-card")).toHaveCount(0);
    },
    { baseURL },
  );

  await expect(page.locator(".edo-plate-card").first()).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByTestId("atlas-grid-skeleton")).toHaveCount(0);
});

test("initial load of About commits Back to Atlas link and all sections instantly", async ({
  page,
  baseURL,
}) => {
  await instant(
    page,
    async () => {
      await page.goto("/en/about");
      await expect(
        page.getByRole("link", { name: "Back to Atlas" }),
      ).toBeVisible();
      await expect(page.locator("article h2")).toHaveCount(3);
    },
    { baseURL },
  );
});

test("initial load of Audio credits commits heading and credits skeleton instantly", async ({
  page,
  baseURL,
}) => {
  await instant(
    page,
    async () => {
      await page.goto("/en/audio");
      await expect(page.getByRole("link", { name: "About" })).toBeVisible();
      await expect(
        page.getByRole("heading", { name: "Audio credits", level: 1 }),
      ).toBeVisible();
      await expect(page.getByTestId("audio-credits-skeleton")).toBeVisible();
      await expect(page.locator("article ol li h3")).toHaveCount(0);
    },
    { baseURL },
  );

  await expect(page.getByTestId("audio-credits-skeleton")).toHaveCount(0);
});

test("initial load of Species detail commits Back link and postcard skeleton instantly", async ({
  page,
  baseURL,
}) => {
  await instant(
    page,
    async () => {
      await page.goto("/en/atlas/winter-demo-bird?season=winter");
      await expect(
        page.getByRole("link", { name: "Back to Atlas" }),
      ).toBeVisible();
      await expect(page.getByTestId("atlas-detail-skeleton")).toBeVisible();
      await expect(
        page.getByRole("heading", { name: "Winter Demo Bird", level: 1 }),
      ).toHaveCount(0);
    },
    { baseURL },
  );

  await expect(
    page.getByRole("heading", { name: "Winter Demo Bird", level: 1 }),
  ).toBeVisible();
  await expect(page.getByTestId("atlas-detail-skeleton")).toHaveCount(0);
});

test("clicking an eager top bird card opens the full postcard modal instantly", async ({
  page,
}) => {
  await page.goto("/en/test-fixture?season=all");
  await expect(page.getByText("Winter Demo Bird")).toBeVisible();

  await instant(page, async () => {
    await page.getByRole("link", { name: /Winter Demo Bird/ }).click();
    await page.waitForURL(/\/en\/atlas\/winter-demo-bird\?season=all$/);
    const dialog = page.getByRole("dialog", { name: "Species postcard" });
    await expect(dialog).toBeVisible();
    await expect(
      dialog.getByRole("heading", { name: "Winter Demo Bird", level: 1 }),
    ).toBeVisible();
  });
});

test("clicking the first live Atlas bird card opens its full postcard modal instantly", async ({
  page,
}) => {
  await page.goto("/en?season=winter");
  const firstCard = page.locator(".atlas-card-detail").first();
  await expect(firstCard).toBeVisible();
  const speciesName = (
    await firstCard.locator(".atlas-card-title").textContent()
  )?.trim();
  expect(speciesName).toBeTruthy();

  await instant(page, async () => {
    await firstCard.click();
    await page.waitForURL(/\/en\/atlas\//);
    const dialog = page.getByRole("dialog", { name: "Species postcard" });
    await expect(dialog).toBeVisible();
    await expect(
      dialog.getByRole("heading", { name: speciesName!, level: 1 }),
    ).toBeVisible();
  });
});

test("clicking an unhovered non-eager bird card commits the modal shell and skeleton instantly", async ({
  page,
}) => {
  await page.goto("/en?season=winter");
  const card = page.locator(".atlas-card-detail").nth(6);
  await expect(card).toBeVisible();

  await instant(page, async () => {
    await card.evaluate((el) => (el as HTMLElement).click());
    await page.waitForURL(/\/en\/atlas\//);
    await expect(
      page.getByRole("dialog", { name: "Species postcard" }),
    ).toBeVisible();
    await expect(page.getByTestId("postcard-modal-skeleton")).toBeVisible();
  });
});

test("clicking Audio credits in the footer is an instant client-side navigation", async ({
  page,
}) => {
  await page.goto("/en?season=winter");
  await expect(page.locator(".edo-plate-card").first()).toBeVisible();
  await page.evaluate(() => {
    (window as Window & { __spaMarker?: string }).__spaMarker = "kept";
  });

  await instant(page, async () => {
    await page.getByRole("link", { name: "Audio credits" }).click();
    await page.waitForURL(/\/en\/audio$/);
    await expect(
      page.getByRole("heading", { name: "Audio credits", level: 1 }),
    ).toBeVisible();
    await expect(page.getByTestId("audio-credits-skeleton")).toBeVisible();
  });

  const kept = await page.evaluate(
    () => (window as Window & { __spaMarker?: string }).__spaMarker === "kept",
  );
  expect(kept).toBe(true);
});

test("navigating from Home to About and back to Atlas is instant both ways", async ({
  page,
}) => {
  await page.goto("/en?season=winter");
  await expect(page.locator(".edo-plate-card").first()).toBeVisible();

  await instant(page, async () => {
    await page.locator("h1 a").first().click();
    await page.waitForURL(/\/en\/about$/);
    await expect(
      page.getByRole("link", { name: "Back to Atlas" }),
    ).toBeVisible();
    await expect(page.locator("article h2")).toHaveCount(3);
  });

  await page.goto("/en/about?season=winter");
  await expect(page.getByRole("link", { name: "Back to Atlas" })).toBeVisible();

  await instant(page, async () => {
    await page.getByRole("link", { name: "Back to Atlas" }).click();
    await page.waitForURL(/\/en\?season=winter$/);
    await expect(
      page.getByRole("navigation", { name: "Place" }),
    ).toBeVisible();
    await expect(
      page.getByRole("navigation", { name: "Season" }),
    ).toBeVisible();
    await expect(page.locator(".edo-plate-card").first()).toBeVisible();
  });
});
