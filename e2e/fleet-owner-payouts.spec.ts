import { expect, type Page, test } from "@playwright/test";

import { startMockFleetOwnerAuthApi, stopMockFleetOwnerAuthApi } from "./mock-fleet-owner-auth-api";

const PAYOUT_TABLE_MIN_WIDTH = 768;

function isDesktopViewport(page: Page) {
  return (page.viewportSize()?.width ?? 0) >= PAYOUT_TABLE_MIN_WIDTH;
}

async function addFleetOwnerCookie(context: import("@playwright/test").BrowserContext) {
  await context.addCookies([
    {
      name: "better-auth.session_token",
      value: "e2e-session",
      url: "http://localhost:5174",
    },
  ]);
}

async function choosePayoutStatus(page: Page, name: string) {
  const trigger = page.getByRole("combobox", { name: "Filter by status" });
  const option = page.getByRole("option", { name, exact: true });

  await expect(async () => {
    if (await option.isVisible()) {
      return;
    }

    await trigger.scrollIntoViewIfNeeded();
    await trigger.click();
    await expect(option).toBeVisible({ timeout: 1500 });
  }).toPass();

  await option.click();
}

function visibleText(page: Page, text: string) {
  return page.getByText(text).filter({ visible: true });
}

test("renders empty payout transactions state", async ({ context, page }) => {
  const api = await startMockFleetOwnerAuthApi({ emptyPayouts: true });

  try {
    await addFleetOwnerCookie(context);
    await page.goto("/fleet-owner/payout-transactions");

    await expect(
      page.getByRole("heading", { name: "Payout Transactions", level: 2 }),
    ).toBeVisible();
    await expect(page.getByText("Total transactions")).toBeVisible();
    await expect(page.getByText("Pending transactions")).toBeVisible();
    await expect(page.getByText("Failed transactions")).toBeVisible();
    await expect(page.getByText("0 completed")).toBeVisible();
    await expect(page.getByText("0 pending")).toBeVisible();
    await expect(page.getByText("0 failed")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Nothing to see yet", level: 3 })).toBeVisible();
    await expect(page.getByText("Your transactions will appear here")).toBeVisible();
  } finally {
    await stopMockFleetOwnerAuthApi(api);
  }
});

test("lists, filters, searches, and inspects fleet-owner payouts", async ({ context, page }) => {
  const api = await startMockFleetOwnerAuthApi();

  try {
    await addFleetOwnerCookie(context);
    await page.goto("/fleet-owner/payout-transactions");

    await expect(
      page.getByRole("heading", { name: "Payout Transactions", level: 2 }),
    ).toBeVisible();
    await expect(page.getByText("Total transactions")).toBeVisible();
    await expect(page.getByText("₦1,020,000")).toBeVisible();
    await expect(page.getByText("20 completed")).toBeVisible();
    await expect(page.getByText("1 pending")).toBeVisible();
    await expect(page.getByText("0 failed")).toBeVisible();
    await expect(visibleText(page, "Showing 1–20 of 21")).toBeVisible();

    if (isDesktopViewport(page)) {
      await expect(page.getByRole("cell", { name: "provider-2", exact: true })).toBeVisible();
    } else {
      await expect(visibleText(page, "₦41,500")).toBeVisible();
    }

    // Open transaction details sheet and verify View booking CTA
    const detailsTrigger = page
      .getByRole("button", {
        name: "View details for transaction provider-2",
        exact: true,
      })
      .filter({ visible: true });
    await detailsTrigger.click();

    const detailsDialog = page.getByRole("dialog", { name: "Transaction details" });
    await expect(detailsDialog).toBeVisible();
    await expect(detailsDialog.getByText("provider-2")).toBeVisible();
    await expect(detailsDialog.getByText("Bank transfer")).toBeVisible();
    await expect(detailsDialog.getByText("Successful")).toBeVisible();
    await expect(detailsDialog.getByRole("link", { name: "View booking" })).toHaveAttribute(
      "href",
      /\/fleet-owner\/bookings\//,
    );

    await detailsDialog.getByRole("button", { name: "Close" }).click();
    await expect(detailsDialog).toBeHidden();
    await expect(detailsTrigger).toBeFocused();

    // Paginate to page 2
    await page.getByRole("button", { name: "Next" }).filter({ visible: true }).click();
    await expect(page).toHaveURL("/fleet-owner/payout-transactions?page=2");
    await expect(visibleText(page, "Showing 21–21 of 21")).toBeVisible();
    if (isDesktopViewport(page)) {
      await expect(page.getByRole("cell", { name: "provider-21", exact: true })).toBeVisible();
    }

    // Filter by status (Successful -> PAID_OUT)
    if (isDesktopViewport(page)) {
      await choosePayoutStatus(page, "Successful");
    } else {
      await page.getByRole("button", { name: "Filter transactions" }).click();
      await choosePayoutStatus(page, "Successful");
      await page.getByRole("button", { name: "Done" }).click();
    }

    await expect(page).toHaveURL("/fleet-owner/payout-transactions?status=PAID_OUT");
    await expect(visibleText(page, "Showing 20 of 20")).toBeVisible();
    await expect
      .poll(() => api.requests.payoutQueries.at(-1))
      .toEqual({ page: "1", limit: "20", status: "PAID_OUT" });

    // Search by reference
    const searchInput = page
      .getByRole("searchbox", { name: "Search transactions" })
      .filter({ visible: true });
    await searchInput.fill("provider-21");
    await expect(page).toHaveURL("/fleet-owner/payout-transactions?q=provider-21&status=PAID_OUT");
    await expect(visibleText(page, "Showing 1 of 1")).toBeVisible();
    await expect
      .poll(() => api.requests.payoutQueries.at(-1))
      .toEqual({ page: "1", limit: "20", q: "provider-21", status: "PAID_OUT" });

    // Out-of-bounds page and inverted date range normalize cleanly
    await page.goto("/fleet-owner/payout-transactions?status=PAID_OUT&page=99");
    await expect(page).toHaveURL("/fleet-owner/payout-transactions?status=PAID_OUT");
    await page.goto("/fleet-owner/payout-transactions?from=2026-08-20&to=2026-08-10");
    await expect(page).toHaveURL("/fleet-owner/payout-transactions?from=2026-08-20&to=2026-08-20");
    await page.goto("/fleet-owner/payout-transactions?status=PAID_OUT");

    // Clear status back to All statuses
    if (isDesktopViewport(page)) {
      await page.getByRole("button", { name: "Reset" }).click();
    } else {
      await page.getByRole("button", { name: "Filter transactions" }).click();
      await page.getByRole("button", { name: "Clear all" }).click();
      await page.getByRole("button", { name: "Done" }).click();
    }
    await expect(page).toHaveURL("/fleet-owner/payout-transactions");
  } finally {
    await stopMockFleetOwnerAuthApi(api);
  }
});
