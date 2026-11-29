import { expect, test } from "@playwright/test";

import {
  MOCK_FIRST_PROMOTION_ID,
  MOCK_FLEET_CAR_ID,
  startMockFleetOwnerAuthApi,
  stopMockFleetOwnerAuthApi,
} from "./mock-fleet-owner-auth-api";

const TABLE_MIN_WIDTH = 768;

function dateFromNow(days: number) {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

test("creates, filters, inspects, and deactivates a fleet-owner promotion", async ({
  context,
  page,
  viewport,
}) => {
  const api = await startMockFleetOwnerAuthApi();
  const isDesktopTable = (viewport?.width ?? 0) >= TABLE_MIN_WIDTH;
  const invalidEndDate = dateFromNow(6);
  const startDate = dateFromNow(7);
  const endDate = dateFromNow(9);
  const fleetStartDate = dateFromNow(14);
  const fleetEndDate = dateFromNow(15);

  try {
    await context.addCookies([
      {
        name: "better-auth.session_token",
        value: "e2e-session",
        url: "http://localhost:5174",
      },
    ]);

    await page.goto("/fleet-owner/promotions");
    await expect(page.getByRole("heading", { name: "Promotions", level: 2 })).toBeVisible();
    await expect(page.getByText("Nothing to see yet")).toBeVisible();
    await expect(page.getByText("Your promotions will appear here")).toBeVisible();

    await page.getByRole("link", { name: "Create promotion" }).click();
    await expect(page).toHaveURL("/fleet-owner/promotions?create=1");

    await page.getByLabel("Promotion name (optional)").fill("October special");
    await page.getByLabel("Cars included in promotion").click();
    await page.getByRole("option", { name: /Lexus RX 350 2023/ }).click();
    await page.getByLabel("Discount (%)").fill("60");
    await page.getByLabel("Start date").fill(startDate);
    await page.getByLabel("End date").fill(invalidEndDate);
    await page.getByRole("button", { name: "Create promotion" }).click();

    await expect(page).toHaveURL("/fleet-owner/promotions?create=1");
    await expect(page.getByText("Discount cannot exceed 50%")).toBeVisible();
    await expect(page.getByText("End date must be on or after start date")).toBeVisible();

    await page.getByRole("button", { name: "Close" }).click();
    await page.getByRole("link", { name: "Create promotion" }).click();
    await expect(page.getByText("Discount cannot exceed 50%")).toHaveCount(0);

    await page.getByLabel("Promotion name (optional)").fill("October special");
    await page.getByLabel("Cars included in promotion").click();
    await page.getByRole("option", { name: /Lexus RX 350 2023/ }).click();
    await page.getByLabel("Discount (%)").fill("15");
    await page.getByLabel("Start date").fill(startDate);
    await page.getByLabel("End date").fill(endDate);
    await page.getByRole("button", { name: "Create promotion" }).click();

    await expect(page).toHaveURL("/fleet-owner/promotions");
    if (isDesktopTable) {
      await expect(page.getByRole("table")).toBeVisible();
      await expect(page.getByRole("cell", { name: "October special", exact: true })).toBeVisible();
      await expect(
        page.getByRole("cell", { name: "Lexus RX 350 2023", exact: true }),
      ).toBeVisible();
      await expect(page.getByRole("cell", { name: "15%", exact: true })).toBeVisible();
    } else {
      await expect(page.getByText("October special - 15% off")).toBeVisible();
      await expect(
        page.getByText("Lexus RX 350 2023", { exact: true }).filter({ visible: true }),
      ).toBeVisible();
    }
    await expect(
      page.getByText("Upcoming", { exact: true }).filter({ visible: true }),
    ).toBeVisible();
    await expect
      .poll(() => api.requests.createPromotions.at(-1))
      .toEqual({
        name: "October special",
        scope: "CAR",
        carId: MOCK_FLEET_CAR_ID,
        discountValue: 15,
        startDate,
        endDate,
      });

    await page
      .getByRole("button", { name: "View details for October special" })
      .filter({ visible: true })
      .click();
    const detailsSheet = page.getByRole("dialog", { name: "Promotion details" });
    await expect(detailsSheet).toBeVisible();
    await expect(detailsSheet.getByText("Lexus RX 350 2023 (ABC123XY)")).toBeVisible();
    await detailsSheet.getByRole("button", { name: "Deactivate promotion" }).click();
    await page
      .getByRole("alertdialog")
      .getByRole("button", { name: "Deactivate", exact: true })
      .click();

    await expect(detailsSheet.getByText("Inactive", { exact: true })).toBeVisible();
    await expect(detailsSheet.getByRole("button", { name: "Deactivate promotion" })).toHaveCount(0);
    await detailsSheet.getByRole("button", { name: "Close" }).click();
    await expect
      .poll(() => api.requests.deactivatedPromotionIds.at(-1))
      .toBe(MOCK_FIRST_PROMOTION_ID);

    await page.getByRole("link", { name: "Create promotion" }).click();
    await page.getByLabel("Promotion name (optional)").fill("Fleet deal");
    await page.getByLabel("Discount (%)").fill("10");
    await page.getByLabel("Start date").fill(fleetStartDate);
    await page.getByLabel("End date").fill(fleetEndDate);
    await page.getByRole("button", { name: "Create promotion" }).click();

    await expect(page).toHaveURL("/fleet-owner/promotions");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.getByText(/Fleet deal/).filter({ visible: true })).toBeVisible();
    await expect(
      page
        .locator("#main-content")
        .getByText("All cars", { exact: true })
        .filter({ visible: true }),
    ).toBeVisible();
    await expect
      .poll(() => api.requests.createPromotions.at(-1))
      .toEqual({
        name: "Fleet deal",
        scope: "FLEET",
        discountValue: 10,
        startDate: fleetStartDate,
        endDate: fleetEndDate,
      });

    const searchInput = page.getByRole("searchbox", { name: "Search promotions" }).filter({
      visible: true,
    });
    await searchInput.fill("Fleet deal");
    await expect(page.getByText(/Fleet deal/).filter({ visible: true })).toBeVisible();
    await expect(page.getByText(/October special/).filter({ visible: true })).toHaveCount(0);
    await expect(page.getByText("Showing 1 of 1").filter({ visible: true })).toBeVisible();
  } finally {
    await stopMockFleetOwnerAuthApi(api);
  }
});
