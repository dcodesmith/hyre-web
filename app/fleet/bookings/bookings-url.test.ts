import { describe, expect, it } from "vitest";
import { formatBookingAmount, formatBookingDateTime } from "./booking";
import {
  fleetBookingsPath,
  hasActiveBookingFilters,
  parseFleetBookingsView,
  toApiBookingsSearchParams,
} from "./bookings-url";

describe("fleet bookings URL and formatting helpers", () => {
  it("parses and serializes valid booking list filters", () => {
    const view = parseFleetBookingsView(
      new URLSearchParams("q=Highlander&status=CONFIRMED&from=2026-11-12&to=2026-11-15&page=2"),
    );

    expect(view).toEqual({
      q: "Highlander",
      status: "CONFIRMED",
      from: "2026-11-12",
      to: "2026-11-15",
      page: 2,
    });
    expect(hasActiveBookingFilters(view)).toBe(true);
    expect(fleetBookingsPath(view)).toBe(
      "/fleet-owner/bookings?q=Highlander&status=CONFIRMED&from=2026-11-12&to=2026-11-15&page=2",
    );
    expect(toApiBookingsSearchParams(view).toString()).toBe(
      "page=2&limit=20&q=Highlander&status=CONFIRMED&from=2026-11-12T00%3A00%3A00%2B01%3A00&to=2026-11-15T23%3A59%3A59.999%2B01%3A00",
    );
  });

  it("drops invalid status and clamps swapped date ranges", () => {
    const view = parseFleetBookingsView(
      new URLSearchParams("status=INVALID&from=2026-11-20&to=2026-11-10&page=0"),
    );

    expect(view).toEqual({
      q: "",
      status: null,
      from: "2026-11-20",
      to: "2026-11-20",
      page: 1,
    });
    expect(hasActiveBookingFilters(view)).toBe(true);
    expect(fleetBookingsPath({ q: "", status: null, from: null, to: null, page: 1 })).toBe(
      "/fleet-owner/bookings",
    );
  });

  it("formats booking dates in Africa/Lagos and falls back when amount is absent", () => {
    expect(formatBookingDateTime("2026-11-12T09:00:00.000Z", "2026-11-15T20:00:00.000Z")).toBe(
      "Nov 12-15 2026, 10:00AM",
    );
    expect(formatBookingDateTime("2026-11-12T09:00:00.000Z", "2026-11-12T17:00:00.000Z")).toBe(
      "Nov 12 2026, 10:00AM",
    );
    expect(formatBookingAmount({ amount: 129000, currency: "NGN" })).toBe("₦129,000");
    expect(formatBookingAmount({ amount: undefined, currency: undefined })).toBe("—");
  });
});
