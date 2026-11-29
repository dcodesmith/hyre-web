import { describe, expect, it } from "vitest";
import type { FleetOwnerPromotion } from "~/api/fleet/promotions/schema";

import {
  formatPromotionCarLabel,
  formatPromotionDateRange,
  formatPromotionEndDate,
  formatPromotionStartDate,
  getPromotionStatus,
  getPromotionTitle,
  matchesPromotionDateRange,
  matchesPromotionSearch,
} from "./promotion";

const window = {
  startDate: "2027-01-10T23:00:00.000Z",
  endDate: "2027-01-13T23:00:00.000Z",
};

const samplePromotion: FleetOwnerPromotion = {
  id: "018f47a2-7b3c-7d4e-8f90-1234567890d1",
  ownerId: "018f47a2-7b3c-7d4e-8f90-1234567890d2",
  carId: "018f47a2-7b3c-7d4e-8f90-1234567890d3",
  name: "Easter sale",
  discountValue: 15,
  startDate: window.startDate,
  endDate: window.endDate,
  isActive: true,
  createdAt: "2027-01-01T10:00:00.000Z",
  updatedAt: "2027-01-01T10:00:00.000Z",
  car: {
    id: "018f47a2-7b3c-7d4e-8f90-1234567890d3",
    make: "Toyota",
    model: "Camry",
    year: 2022,
    registrationNumber: "KJA-123AB",
  },
};

describe("promotion display", () => {
  it("derives lifecycle status from the API window", () => {
    expect(getPromotionStatus({ ...window, isActive: false }, "2027-01-11T12:00:00.000Z")).toBe(
      "inactive",
    );
    expect(getPromotionStatus({ ...window, isActive: true }, "2027-01-10T12:00:00.000Z")).toBe(
      "upcoming",
    );
    expect(getPromotionStatus({ ...window, isActive: true }, "2027-01-11T12:00:00.000Z")).toBe(
      "active",
    );
    expect(getPromotionStatus({ ...window, isActive: true }, "2027-01-14T12:00:00.000Z")).toBe(
      "expired",
    );
  });

  it("shows the API's exclusive end as an inclusive Lagos date", () => {
    expect(formatPromotionDateRange(window)).toBe("11–13 Jan 2027");
    expect(formatPromotionStartDate(window.startDate)).toBe("11 Jan 2027");
    expect(formatPromotionEndDate(window.endDate)).toBe("13 Jan 2027");
  });

  it("formats promotion title and included car labels", () => {
    expect(getPromotionTitle({ name: null })).toBe("Promotion");
    expect(getPromotionTitle({ name: "   " })).toBe("Promotion");
    expect(getPromotionTitle({ name: "Easter sale" })).toBe("Easter sale");
    expect(formatPromotionCarLabel(null)).toBe("All cars");
    expect(formatPromotionCarLabel(samplePromotion.car)).toBe("Toyota Camry 2022");
    expect(formatPromotionCarLabel(samplePromotion.car, { includeRegistration: true })).toBe(
      "Toyota Camry 2022 (KJA-123AB)",
    );
  });

  it("matches promotion search across name, car, registration, and discount", () => {
    expect(matchesPromotionSearch(samplePromotion, "")).toBe(true);
    expect(matchesPromotionSearch(samplePromotion, "easter")).toBe(true);
    expect(matchesPromotionSearch(samplePromotion, "camry")).toBe(true);
    expect(matchesPromotionSearch(samplePromotion, "kja-123")).toBe(true);
    expect(matchesPromotionSearch(samplePromotion, "15%")).toBe(true);
    expect(matchesPromotionSearch(samplePromotion, "mercedes")).toBe(false);
    expect(matchesPromotionSearch({ ...samplePromotion, car: null }, "all cars")).toBe(true);
  });

  it("matches overlapping Lagos calendar date ranges", () => {
    // Promotion covers 2027-01-11 through 2027-01-13 in Africa/Lagos
    expect(matchesPromotionDateRange(window, null, null)).toBe(true);
    expect(matchesPromotionDateRange(window, "2027-01-12", "2027-01-15")).toBe(true);
    expect(matchesPromotionDateRange(window, "2027-01-01", "2027-01-11")).toBe(true);
    expect(matchesPromotionDateRange(window, "2027-01-13", "2027-01-20")).toBe(true);
    expect(matchesPromotionDateRange(window, "2027-01-14", "2027-01-20")).toBe(false);
    expect(matchesPromotionDateRange(window, "2027-01-01", "2027-01-10")).toBe(false);
    expect(matchesPromotionDateRange(window, "2027-01-12", null)).toBe(true);
    expect(matchesPromotionDateRange(window, "2027-01-14", null)).toBe(false);
  });
});
