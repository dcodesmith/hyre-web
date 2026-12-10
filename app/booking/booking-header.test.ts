import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import type { BookingDetail } from "~/api/bookings/schema";
import { BookingDomain } from "./booking-domain";
import { BookingHeader } from "./booking-header";

const expiredBooking: BookingDetail = {
  id: "018f47a2-7b3c-7d4e-8f90-123456789401",
  bookingReference: "TD-1009",
  status: "EXPIRED",
  paymentStatus: "UNPAID",
  type: "DAY",
  startDate: "2026-07-02T08:00:00.000Z",
  endDate: "2026-07-02T20:00:00.000Z",
  pickupLocation: "Ikeja",
  returnLocation: "Marina",
  totalAmount: 150_000,
  netTotal: 130_435,
  platformCustomerServiceFeeAmount: 9_130,
  platformCustomerServiceFeeRatePercent: 7,
  vatAmount: 10_435,
  vatRatePercent: 7.5,
  addons: [],
  fuelUpgradeCost: 0,
  referralDiscountAmount: 0,
  referralCreditsUsed: 0,
  car: { make: "Lexus", model: "UX F-Sport", year: 2019 },
  chauffeur: null,
  flight: null,
  canEdit: false,
  canCancel: false,
  modificationCutoffAt: "2026-07-01T20:00:00.000Z",
  legs: [],
};

describe("BookingHeader", () => {
  it("renders a muted Expired status pill and reference for EXPIRED bookings", () => {
    const view = BookingDomain(expiredBooking, new Date("2026-07-02T10:00:00.000Z"));
    const markup = renderToStaticMarkup(createElement(BookingHeader, { booking: view }));

    expect(markup).toContain("Expired");
    expect(markup).toContain("TD-1009");
    expect(markup).toContain("text-gray-500");
    expect(markup).toContain("bg-slate-50 text-slate-700");
  });
});
