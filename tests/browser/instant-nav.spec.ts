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
