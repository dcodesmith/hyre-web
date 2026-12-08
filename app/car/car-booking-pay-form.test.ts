import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const session = vi.hoisted(() => ({
  signedIn: true,
  phoneVerified: true as boolean | undefined,
  verificationToken: null as string | null,
  intent: null as null | "send-phone" | "check-phone",
}));

vi.mock("react-router", () => ({
  Form: ({
    children,
    ...props
  }: {
    readonly children?: ReactNode;
    readonly [key: string]: unknown;
  }) => createElement("form", props, children),
  Link: ({
    to,
    children,
    ...props
  }: {
    readonly to: string;
    readonly children?: ReactNode;
    readonly [key: string]: unknown;
  }) => createElement("a", { href: to, ...props }, children),
  useLocation: () => ({ pathname: "/cars/lexus--0123456789abcdef", search: "" }),
  useNavigation: () => ({ formMethod: undefined, formAction: undefined }),
  useFetcher: () => ({
    state: "idle",
    data:
      session.phoneVerified === undefined
        ? undefined
        : {
            intent: session.intent,
            phoneNumber: "+2348012345678",
            phoneVerified: session.phoneVerified,
            verificationToken: session.verificationToken,
            maskedPhoneNumber: null,
            notice: null,
            error: null,
            fieldErrors: null,
          },
    load: vi.fn(),
    submit: vi.fn(),
  }),
}));

vi.mock("~/auth/use-public-user", () => ({
  usePublicUser: () => (session.signedIn ? { email: "ada@example.com", name: "Ada" } : null),
}));

import type { BookingPricingPreview } from "~/api/bookings/schema";
import { CarBookingPayForm } from "./car-booking-pay-form";

const preview = {
  currency: "NGN",
  numberOfLegs: 1,
  discountCoverage: "NONE",
  segments: [],
  baseTotal: 100_000,
  compareAtBaseTotal: 100_000,
  addons: [],
  addonTotal: 0,
  fuelUpgradeCost: 0,
  platformFeeRatePercent: 5,
  platformFeeAmount: 5_000,
  compareAtPlatformFeeAmount: 5_000,
  subtotalBeforeDiscounts: 105_000,
  compareAtSubtotalBeforeDiscounts: 105_000,
  referralDiscountAmount: 10_000,
  creditsUsed: 2_500,
  creditsApplicable: 2_500,
  subtotalAfterDiscounts: 92_500,
  vatRatePercent: 7.5,
  vatAmount: 6_937.5,
  compareAtVatAmount: 7_875,
  totalAmount: 99_437.5,
  compareAtTotalAmount: 112_875,
  savingsAmount: 13_437.5,
} satisfies BookingPricingPreview;

const cost = {
  currency: "NGN",
  rentalRows: [
    {
      key: "rental",
      units: 1,
      unitPrice: 100_000,
      compareAtUnitPrice: null,
      total: 100_000,
    },
  ],
  addons: [],
  fuelUpgradeCost: 0,
  platformFeeRatePercent: 5,
  platformFeeAmount: 5_000,
  vatRatePercent: 7.5,
  vatAmount: 6_937.5,
  referralDiscountAmount: 10_000,
  creditsUsed: 2_500,
  totalAmount: 99_437.5,
  compareAtTotalAmount: 112_875,
  savingsAmount: 13_437.5,
};

function renderPayForm({
  preview: currentPreview,
  isPricingLoading,
  pricingError,
  useCredits,
  searchId,
}: {
  readonly preview: BookingPricingPreview | null;
  readonly isPricingLoading: boolean;
  readonly pricingError?: string | null;
  readonly useCredits?: number;
  readonly searchId?: string;
}) {
  return renderToStaticMarkup(
    createElement(CarBookingPayForm, {
      carId: "018f47a2-7b3c-7d4e-8f90-1234567890ab",
      searchId,
      bookingType: "DAY",
      from: "2026-09-01",
      to: "2026-09-01",
      pickupTime: "9 AM",
      flightNumber: "",
      pickupAddress: "Lekki Phase 1",
      dropOffAddress: "",
      sameLocation: true,
      addons: [],
      selectedAddonIds: [],
      useCredits: useCredits ?? 2_500,
      onAddonSelectionChange: () => undefined,
      cost,
      preview: currentPreview,
      pricingError: pricingError ?? null,
      isPricingLoading,
      price: null,
      schedule: null,
      credits: null,
      tripArrivalTime: null,
      tripDuration: null,
      tripDurationError: null,
    }),
  );
}

describe("CarBookingPayForm credits", () => {
  beforeEach(() => {
    session.signedIn = true;
    session.phoneVerified = true;
    session.verificationToken = null;
    session.intent = null;
  });

  it("writes requested credits into the hidden create payload", () => {
    const markup = renderPayForm({ preview, isPricingLoading: false, useCredits: 2_500 });

    expect(markup).toContain('name="useCredits"');
    expect(markup).toContain('value="2500"');
    expect(markup).toContain('name="expectedTotalAmount"');
    expect(markup).toContain('value="99437.5"');
  });

  it("writes searchId into the hidden create payload when present", () => {
    const searchId = "01994a1d-4263-7000-8000-000000000010";
    const withSearchId = renderPayForm({
      preview,
      isPricingLoading: false,
      searchId,
    });
    const withoutSearchId = renderPayForm({ preview, isPricingLoading: false });

    expect(withSearchId).toContain('name="searchId"');
    expect(withSearchId).toContain(`value="${searchId}"`);
    expect(withoutSearchId).not.toContain('name="searchId"');
  });

  it("cannot pay while credit balance or pricing is loading", () => {
    const loading = renderPayForm({ preview, isPricingLoading: true });
    expect(loading).toContain('disabled=""');

    const ready = renderPayForm({ preview, isPricingLoading: false });
    expect(ready).not.toContain('disabled=""');
  });

  it("keeps Pay Now disabled until a signed-in phone is verified", () => {
    session.phoneVerified = undefined;
    expect(renderPayForm({ preview, isPricingLoading: false })).toContain('disabled=""');

    session.phoneVerified = false;
    expect(renderPayForm({ preview, isPricingLoading: false })).toContain('disabled=""');

    session.phoneVerified = true;
    const verified = renderPayForm({ preview, isPricingLoading: false });
    expect(verified).not.toContain('disabled=""');
    expect(verified).not.toContain("Phone Number");
    expect(verified).not.toContain('name="phoneVerificationToken"');
  });

  it("keeps Pay Now disabled until a guest check returns a verification token", () => {
    session.signedIn = false;
    session.phoneVerified = undefined;

    const unverified = renderPayForm({ preview, isPricingLoading: false });
    expect(unverified).toContain('disabled=""');
    expect(unverified).toContain("Phone Number");
    expect(unverified).toContain('name="phoneVerificationToken" value=""');

    session.phoneVerified = false;
    session.intent = "send-phone";
    expect(renderPayForm({ preview, isPricingLoading: false })).toContain('disabled=""');

    session.phoneVerified = true;
    session.intent = "check-phone";
    session.verificationToken = "proof-token";
    const verified = renderPayForm({ preview, isPricingLoading: false });
    expect(verified).not.toContain('disabled=""');
    expect(verified).toContain('name="phoneVerificationToken" value="proof-token"');
  });

  it("keeps the API preview as the payable total", () => {
    const markup = renderPayForm({ preview, isPricingLoading: false });

    expect(markup).toContain("₦99,437.50");
    expect(markup).toContain("Referral discount");
    expect(markup).toContain("Referral credit");
  });

  it("blocks Pay Now for airport pickup until flight validation succeeds", () => {
    const blocked = renderToStaticMarkup(
      createElement(CarBookingPayForm, {
        carId: "018f47a2-7b3c-7d4e-8f90-1234567890ab",
        bookingType: "AIRPORT_PICKUP",
        from: "2026-09-01",
        to: "2026-09-01",
        pickupTime: "",
        flightNumber: "BA74",
        pickupAddress: "Murtala Muhammed International Airport, Lagos",
        dropOffAddress: "Victoria Island, Lagos",
        sameLocation: false,
        addons: [],
        selectedAddonIds: [],
        useCredits: 0,
        onAddonSelectionChange: () => undefined,
        cost,
        preview,
        pricingError: null,
        isPricingLoading: false,
        price: null,
        schedule: null,
        credits: null,
        tripArrivalTime: null,
        tripDuration: null,
        tripDurationError: null,
        isFlightReady: false,
      }),
    );

    expect(blocked).toContain('disabled=""');
  });
});
