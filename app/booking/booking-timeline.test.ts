import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("react-router", () => ({
  NavLink: ({ children, to, ...props }: { children?: ReactNode; to: string }) =>
    createElement("a", { href: to, ...props }, typeof children === "function" ? null : children),
}));

import type { BookingDetail } from "~/api/bookings/schema";
import { BookingDomain } from "./booking-domain";
import { BookingTimelineCard } from "./booking-timeline";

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
  legs: [
    {
      id: "018f47a2-7b3c-7d4e-8f90-123456789421",
      legDate: "2026-07-02T00:00:00.000Z",
      legStartTime: "2026-07-02T08:00:00.000Z",
      legEndTime: "2026-07-02T20:00:00.000Z",
      extensions: [],
      canExtend: false,
      maxExtendableHours: 0,
    },
  ],
};

describe("BookingTimelineCard", () => {
  it("renders Expired muted badges for an expired booking even during or after its leg window", () => {
    for (const now of [
      new Date("2026-07-02T10:00:00.000Z"),
      new Date("2026-07-03T10:00:00.000Z"),
    ]) {
      const view = BookingDomain(expiredBooking, now);
      const markup = renderToStaticMarkup(createElement(BookingTimelineCard, { legs: view.legs }));

      expect(markup).toContain("Expired");
      expect(markup).toContain("bg-slate-50 text-slate-700 border-slate-200");
      expect(markup).not.toContain(">Active<");
      expect(markup).not.toContain(">Completed<");
      expect(markup).not.toContain("bg-green-500");
    }
  });
});
