import { type BrowserContext, expect, type Page, test } from "@playwright/test";

import {
  MOCK_APPROVED_CHAUFFEUR_ID,
  startMockFleetOwnerAuthApi,
  stopMockFleetOwnerAuthApi,
} from "./mock-fleet-owner-auth-api";
import { revealInSidebar } from "./reveal-sidebar";

const TABLE_MIN_WIDTH = 768;

async function signInFleetOwner(context: BrowserContext, page: Page) {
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
}

function visibleText(page: Page, text: string) {
  return page.getByText(text).filter({ visible: true });
}

function chauffeurName(page: Page, name: string) {
  if ((page.viewportSize()?.width ?? 0) >= TABLE_MIN_WIDTH) {
    return page.getByRole("cell", { name: new RegExp(name) }).first();
  }

  return page.getByText(name, { exact: true }).filter({ visible: true }).first();
}

test("lists, filters, invites, and deactivates fleet chauffeurs", async ({ context, page }) => {
  const api = await startMockFleetOwnerAuthApi({ ownerDriver: false });

  try {
    await signInFleetOwner(context, page);
    await page.goto("/fleet-owner/chauffeurs", { waitUntil: "networkidle" });
    await expect(page.getByRole("heading", { name: "Chauffeurs", level: 2 })).toBeVisible();
    await expect(visibleText(page, "Showing 1–20 of 21")).toBeVisible();
    await expect(chauffeurName(page, "Bola Adebayo")).toBeVisible();

    const isDesktop = (page.viewportSize()?.width ?? 0) >= TABLE_MIN_WIDTH;
    if (isDesktop) {
      await expect(page.getByRole("table")).toBeVisible();
      await expect(page.getByRole("columnheader", { name: "Chauffeur" })).toBeVisible();
      await expect(page.getByRole("columnheader", { name: "Phone number" })).toBeVisible();
      await expect(page.getByRole("columnheader", { name: "Invitation date" })).toBeVisible();
    } else {
      await expect(page.getByRole("table")).toHaveCount(0);
      await expect(visibleText(page, "chauffeur1@example.com")).toBeVisible();
    }

    // Search filters chauffeurs and clears back to the full list
    const searchInput = page.getByRole("searchbox", { name: "Search chauffeurs" }).filter({
      visible: true,
    });
    await expect(async () => {
      await searchInput.fill("Bola");
      await expect(page).toHaveURL("/fleet-owner/chauffeurs?q=Bola", { timeout: 2000 });
    }).toPass();
    await expect(visibleText(page, "Showing 1 of 1")).toBeVisible();
    await expect(chauffeurName(page, "Bola Adebayo")).toBeVisible();

    await searchInput.fill("");
    await expect(page).toHaveURL("/fleet-owner/chauffeurs");
    await expect(visibleText(page, "Showing 1–20 of 21")).toBeVisible();

    await page.getByRole("button", { name: "Next" }).filter({ visible: true }).click();
    await expect(page).toHaveURL("/fleet-owner/chauffeurs?page=2");
    await expect(visibleText(page, "Showing 21–21 of 21")).toBeVisible();

    await page.goto("/fleet-owner/chauffeurs?page=99");
    await expect(page).toHaveURL("/fleet-owner/chauffeurs?page=2");

    await page
      .getByRole("button", { name: "View details for Chauffeur 21", exact: true })
      .filter({ visible: true })
      .click();
    const pageTwoDialog = page.getByRole("dialog", { name: "Chauffeur details" });
    await expect(pageTwoDialog).toBeVisible();
    await pageTwoDialog.getByRole("button", { name: "Re-invite" }).click();
    await expect
      .poll(() => api.requests.chauffeurInvitations.at(-1))
      .toEqual({
        firstName: "Chauffeur",
        lastName: "21",
        email: "chauffeur21@example.com",
        phoneNumber: "+2348010000021",
      });
    await expect(page).toHaveURL("/fleet-owner/chauffeurs?page=2");
    await expect(pageTwoDialog.getByText("Invited", { exact: true })).toBeVisible();
    await expect(visibleText(page, "Showing 21–21 of 21")).toBeVisible();
    await pageTwoDialog.getByRole("button", { name: "Close" }).click();
    await expect(pageTwoDialog).toBeHidden();

    await page.goto("/fleet-owner/chauffeurs");
    const expiredBadge = isDesktop
      ? page.getByRole("table").getByText("Invite expired")
      : visibleText(page, "Invite expired").first();
    await expect(expiredBadge).toBeVisible();
    await expect(page.getByText("Identity verified")).toHaveCount(0);

    // Re-invite expired chauffeur from details sheet
    await page
      .getByRole("button", { name: "View details for Chauffeur 02", exact: true })
      .filter({ visible: true })
      .click();
    const expiredDialog = page.getByRole("dialog", { name: "Chauffeur details" });
    await expect(expiredDialog).toBeVisible();
    await expect(expiredDialog.getByText("First name", { exact: true })).toBeVisible();
    await expect(expiredDialog.getByText("Last name", { exact: true })).toBeVisible();
    await expect(expiredDialog.getByText("Invitation date", { exact: true })).toBeVisible();
    await expiredDialog.getByRole("button", { name: "Re-invite" }).click();
    await expect
      .poll(() => api.requests.chauffeurInvitations.at(-1))
      .toEqual({
        firstName: "Chauffeur",
        lastName: "02",
        email: "chauffeur2@example.com",
        phoneNumber: "+2348010000002",
      });
    await expect(expiredDialog.getByText("Invited", { exact: true })).toBeVisible();
    await expiredDialog.getByRole("button", { name: "Close" }).click();
    await expect(expiredDialog).toBeHidden();

    // Invite a new chauffeur
    const inviteTrigger = page.getByRole("link", { name: "Invite chauffeur" });
    await inviteTrigger.click();
    await expect(page).toHaveURL("/fleet-owner/chauffeurs?invite=1");
    const inviteDialog = page.getByRole("dialog", { name: "Invite a chauffeur" });
    await expect(inviteDialog).toBeVisible();
    await inviteDialog.getByLabel("First name").fill("Grace");
    await inviteDialog.getByLabel("Last name").fill("Hopper");
    await inviteDialog.getByLabel("Email address").fill("Grace@Example.com");
    await inviteDialog.getByLabel("Phone number").fill("+2348098765432");
    await inviteDialog.getByRole("button", { name: "Send invitation" }).click();

    await expect(page).toHaveURL("/fleet-owner/chauffeurs");
    await expect(chauffeurName(page, "Grace Hopper")).toBeVisible();
    await expect
      .poll(() => api.requests.chauffeurInvitations.at(-1))
      .toEqual({
        firstName: "Grace",
        lastName: "Hopper",
        email: "grace@example.com",
        phoneNumber: "+2348098765432",
      });

    // Open approved chauffeur details, deactivate via confirmation, verify focus restore on close
    const detailsTrigger = page
      .getByRole("button", { name: "View details for Bola Adebayo", exact: true })
      .filter({ visible: true });
    await detailsTrigger.click();
    const detailsDialog = page.getByRole("dialog", { name: "Chauffeur details" });
    await expect(detailsDialog).toBeVisible();
    await expect(detailsDialog.getByText("Active", { exact: true })).toBeVisible();
    await detailsDialog.getByRole("button", { name: "Deactivate" }).click();
    const confirmDialog = page.getByRole("alertdialog", { name: "Deactivate Bola Adebayo?" });
    await expect(confirmDialog).toBeVisible();
    await confirmDialog.getByRole("button", { name: "Deactivate" }).click();

    await expect(detailsDialog.getByRole("button", { name: "Activate" })).toBeVisible();
    await expect
      .poll(() => api.requests.chauffeurUpdates.at(-1))
      .toEqual({
        chauffeurId: MOCK_APPROVED_CHAUFFEUR_ID,
        body: { isActive: false },
      });

    await detailsDialog.getByRole("button", { name: "Close" }).click();
    await expect(detailsDialog).toBeHidden();
    await expect(detailsTrigger).toBeFocused();
  } finally {
    await stopMockFleetOwnerAuthApi(api);
  }
});

test("sends an owner-driver away from chauffeurs", async ({ context, page }) => {
  const api = await startMockFleetOwnerAuthApi({ ownerDriver: true });

  try {
    await signInFleetOwner(context, page);
    await page.goto("/fleet-owner/chauffeurs");
    await expect(page).toHaveURL("/fleet-owner");
    await expect(page.getByRole("link", { name: "Chauffeurs" })).toHaveCount(0);
    const role = page.getByText("Owner-driver", { exact: true });
    await revealInSidebar(page, role);
    await expect(role).toBeVisible();
  } finally {
    await stopMockFleetOwnerAuthApi(api);
  }
});
