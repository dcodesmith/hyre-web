import { expect, type Page, test } from "@playwright/test";

const consentKey = "tripdly-cookie-consent:v1";

const stages = [
  { step: "", name: "unavailable", title: "This invitation is unavailable", centered: true },
  { step: "consent", name: "consent", title: "Consent", centered: false },
  { step: "phone", name: "phone", title: "Verify your phone number", centered: false },
  {
    step: "phone-code",
    name: "phone-code",
    title: "Verify your phone number",
    notice: "We just sent a code to +2348012345678",
    centered: false,
  },
  { step: "nin", name: "nin", title: "Verify your identity", centered: false },
  {
    step: "driving",
    name: "driving",
    title: "Verify your driving credentials",
    centered: false,
  },
  { step: "retake", name: "retake", title: "Take a new profile photo", centered: false },
  { step: "waiting", name: "waiting", title: "Submitted for review", centered: true },
  { step: "rejected", name: "rejected", title: "Verification not approved", centered: true },
  { step: "complete", name: "complete", title: "Verification complete", centered: true },
] as const;

async function visitChauffeurOnboarding(page: Page, step: string) {
  await page.addInitScript((key) => {
    localStorage.setItem(key, JSON.stringify({ analytics: false, timestamp: 1 }));
  }, consentKey);
  const path = step
    ? `/__visual/chauffeur-onboarding?step=${step}`
    : "/__visual/chauffeur-onboarding";
  await page.goto(path);
}

for (const stage of stages) {
  test(`renders the chauffeur onboarding ${stage.name} stage`, async ({ page }) => {
    await visitChauffeurOnboarding(page, stage.step);

    await expect(page.getByRole("heading", { name: stage.title })).toBeVisible();
    if (!stage.centered) {
      await expect(page.getByRole("heading", { name: "Become a chauffeur" })).toBeVisible();
    }
    if ("notice" in stage) {
      await expect(page.getByText(stage.notice)).toBeVisible();
    }
  });
}
