import { expect, type Page, test } from "@playwright/test";

import { clickUntilVisible } from "./click-until";
import { startMockFleetOwnerAuthApi, stopMockFleetOwnerAuthApi } from "./mock-fleet-owner-auth-api";

async function choosePeriod(page: Page, name: string) {
  const trigger = page.getByRole("combobox", { name: "Earnings period" });
  const option = page.getByRole("option", { name, exact: true });

  await clickUntilVisible(trigger, option);
  await option.click();
}

test("shows and filters the fleet-owner dashboard across viewports", async ({ context, page }) => {
  const api = await startMockFleetOwnerAuthApi();

  try {
    await page.addInitScript(() => {
      localStorage.setItem(
        "tripdly-cookie-consent:v1",
        JSON.stringify({ analytics: false, timestamp: 1 }),
      );
    });
    await context.addCookies([
      {
        name: "better-auth.session_token",
        value: "e2e-session",
        url: "http://localhost:5174",
      },
    ]);

    await page.goto("/fleet-owner");

    await expect(
      page.getByRole("heading", { name: /^(Hello Fleet|Dashboard)$/, level: 2 }),
    ).toBeVisible();
    await expect(page.getByRole("heading", { name: "Payouts", level: 3 })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Quick actions", level: 3 })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Earnings", level: 3 })).toBeVisible();
    await expect(page.getByText("Fleet vehicles", { exact: true })).toBeVisible();
    await expect(page.getByText("1 in maintenance", { exact: true })).toBeVisible();
    await expect(page.getByText("4 active bookings", { exact: true })).toBeVisible();
    await expect(page.getByText("Chauffeurs", { exact: true })).toHaveCount(0);
    await expect(page.getByText("₦41,000")).toBeVisible();
    await expect(page.getByText("1 pending payout", { exact: true })).toBeVisible();
    await expect(page.getByText("₦60,500")).toBeVisible();
    await expect(page.getByText("₦1,020,000")).toBeVisible();
    await expect(page.getByText("GTBank ****6789", { exact: true })).toBeVisible();
    await expect(page.getByText("₦540,000")).toBeVisible();
    await expect(page.getByText("₦600,000")).toBeVisible();
    await expect(page.getByText("₦60,000")).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Week of 24 Aug: ₦315,000, 5 trips" }),
    ).toBeVisible();
    await expect
      .poll(() => api.requests.earningsQueries.at(-1))
      .toEqual({ range: "30d", groupBy: "week" });

    await choosePeriod(page, "Last 7 days");

    await expect(page).toHaveURL("/fleet-owner?range=7d");
    await expect(page.getByRole("button", { name: "24 Aug: ₦315,000, 5 trips" })).toBeVisible();
    await expect
      .poll(() => api.requests.earningsQueries.at(-1))
      .toEqual({ range: "7d", groupBy: "day" });

    await choosePeriod(page, "Last 90 days");

    await expect(page).toHaveURL("/fleet-owner?range=90d");
    await expect(
      page.getByRole("button", { name: "August 2026: ₦540,000, 8 trips" }),
    ).toBeVisible();
    await expect
      .poll(() => api.requests.earningsQueries.at(-1))
      .toEqual({ range: "90d", groupBy: "month" });
    expect({
      dashboard: api.requests.dashboardOverviewRequests,
      fleetCars: api.requests.fleetCarsRequests,
      payoutSummary: api.requests.payoutSummaryRequests,
      payoutList: api.requests.payoutQueries.length,
    }).toEqual({ dashboard: 1, fleetCars: 1, payoutSummary: 1, payoutList: 0 });

    await page.goto("/fleet-owner?range=30d");
    await expect(page).toHaveURL("/fleet-owner");

    await page.goto("/fleet-owner?range=year");
    await expect(page).toHaveURL("/fleet-owner");
  } finally {
    await stopMockFleetOwnerAuthApi(api);
  }
});
