import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { useFetcherMock } = vi.hoisted(() => ({
  useFetcherMock: vi.fn(),
}));

vi.mock("react-router", () => ({
  Form: ({ children, ...props }: { children?: ReactNode }) =>
    createElement("form", props, children),
  Link: ({ children, to, ...props }: { children?: ReactNode; to: string }) =>
    createElement("a", { href: to, ...props }, children),
  useFetcher: () => useFetcherMock(),
  useNavigation: () => ({ state: "idle", formMethod: undefined, formAction: undefined }),
}));

vi.mock("~/auth/use-public-user", () => ({
  usePublicUser: () => null,
}));

import { MarketingConsentToggle, ProfilePage } from "./profile-form";

const idleFetcher = {
  state: "idle" as const,
  data: undefined,
  formData: undefined,
  load: () => undefined,
  submit: () => undefined,
};

function renderProfile(phoneVerified: boolean, phoneNumber: string | null) {
  return renderToStaticMarkup(
    createElement(ProfilePage, {
      email: "ada@example.com",
      profile: {
        name: "Ada Lovelace",
        phoneNumber,
        phoneVerified,
        city: "Lagos",
        address: "12 Marina",
        marketingConsent: false,
      },
    }),
  );
}

describe("ProfilePage phone", () => {
  beforeEach(() => {
    useFetcherMock.mockReset();
    useFetcherMock.mockReturnValue(idleFetcher);
  });

  it("renders the profile sections and editable fields", () => {
    const markup = renderProfile(true, "+2348012345678");

    expect(markup).toContain("Your Profile");
    expect(markup).toContain("Update your information and manage your account");
    expect(markup).not.toContain("Back to home");
    expect(markup).toContain("Personal Information");
    expect(markup).toContain("Privacy and Security");
    expect(markup).toContain("Delete Tripdly Account?");
    expect(markup.match(/placeholder="Enter name"/g)).toHaveLength(1);
    expect(markup).toContain('placeholder="Enter city"');
    expect(markup).toContain('placeholder="Enter address"');
    expect(markup).toContain('id="profile-marketing-consent"');
    expect(markup).not.toContain('name="marketingConsent"');
  });

  it("shows a verified number inline and offers a change without leaving the page", () => {
    const markup = renderProfile(true, "+2348012345678");

    expect(markup).toContain("+2348012345678");
    expect(markup).toContain("Phone number verified");
    expect(markup).toContain("Change phone number");
    expect(markup).not.toContain("/verify-phone");
    expect(markup).not.toContain('name="phoneNumber"');
    expect(markup).toContain('id="profile-email"');
    expect(markup).toContain('readOnly=""');
  });

  it("shows the send-code row when the number is unverified or missing", () => {
    const unverified = renderProfile(false, "+2348012345678");
    expect(unverified).toContain("Send code");
    expect(unverified).toContain("+2348012345678");
    expect(unverified).not.toContain("/verify-phone");
    expect(unverified).not.toContain('name="phoneNumber"');

    const missing = renderProfile(false, null);
    expect(missing).toContain("Send code");
    expect(missing).toContain("send you a code to verify this number");
    expect(missing).not.toContain('name="phoneNumber"');
  });
});

describe("MarketingConsentToggle", () => {
  beforeEach(() => {
    useFetcherMock.mockReset();
    useFetcherMock.mockReturnValue(idleFetcher);
  });

  it("reflects the current marketing consent without binding to the personal info form", () => {
    const unchecked = renderToStaticMarkup(
      createElement(MarketingConsentToggle, { marketingConsent: false }),
    );
    expect(unchecked).toContain('aria-checked="false"');
    expect(unchecked).not.toContain("form=");
    expect(unchecked).not.toContain('name="marketingConsent"');

    const checked = renderToStaticMarkup(
      createElement(MarketingConsentToggle, { marketingConsent: true }),
    );
    expect(checked).toContain('aria-checked="true"');
  });

  it("shows optimistic checked state and disables the switch while saving", () => {
    const formData = new FormData();
    formData.set("intent", "marketingConsent");
    formData.set("marketingConsent", "true");
    useFetcherMock.mockReturnValue({
      ...idleFetcher,
      state: "submitting",
      formData,
    });

    const markup = renderToStaticMarkup(
      createElement(MarketingConsentToggle, { marketingConsent: false }),
    );

    expect(markup).toContain('aria-checked="true"');
    expect(markup).toContain('disabled=""');
    expect(markup).not.toContain('role="alert"');
  });

  it("reverts to the saved value and surfaces an error alert when saving fails", () => {
    useFetcherMock.mockReturnValue({
      ...idleFetcher,
      state: "idle",
      data: {
        intent: "marketingConsent",
        error: "Failed to update marketing preference",
      },
    });

    const markup = renderToStaticMarkup(
      createElement(MarketingConsentToggle, { marketingConsent: false }),
    );

    expect(markup).toContain('aria-checked="false"');
    expect(markup).toContain('role="alert"');
    expect(markup).toContain("Failed to update marketing preference");
  });
});
