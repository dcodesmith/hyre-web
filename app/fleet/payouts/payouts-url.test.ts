import { describe, expect, it } from "vitest";

import {
  fleetPayoutsPath,
  hasActivePayoutFilters,
  parseFleetPayoutsView,
  serializeFleetPayoutsView,
  toApiPayoutSearchParams,
} from "./payouts-url";

describe("fleet payouts URL", () => {
  it("parses valid filters and pagination", () => {
    expect(
      parseFleetPayoutsView(
        new URLSearchParams("q=provider-2&status=PAID_OUT&from=2026-08-01&to=2026-08-15&page=3"),
      ),
    ).toEqual({
      q: "provider-2",
      status: "PAID_OUT",
      from: "2026-08-01",
      to: "2026-08-15",
      page: 3,
    });
  });

  it("normalizes invalid values and inverted date ranges", () => {
    expect(
      parseFleetPayoutsView(
        new URLSearchParams("status=UNKNOWN&from=2026-08-20&to=2026-08-10&page=-2"),
      ),
    ).toEqual({
      q: "",
      status: null,
      from: "2026-08-20",
      to: "2026-08-20",
      page: 1,
    });
  });

  it("round trips browser state and serializes Lagos date bounds for the API", () => {
    const view = {
      q: "provider-2",
      status: "PROCESSING" as const,
      from: "2026-08-01",
      to: "2026-08-15",
      page: 2,
    };

    expect(parseFleetPayoutsView(serializeFleetPayoutsView(view))).toEqual(view);
    expect(hasActivePayoutFilters(view)).toBe(true);
    expect(hasActivePayoutFilters({ q: "  ", status: null, from: null, to: null, page: 1 })).toBe(
      false,
    );
    expect(Object.fromEntries(toApiPayoutSearchParams(view))).toEqual({
      page: "2",
      limit: "20",
      q: "provider-2",
      status: "PROCESSING",
      from: "2026-08-01T00:00:00+01:00",
      to: "2026-08-15T23:59:59.999+01:00",
    });
    expect(fleetPayoutsPath(view)).toBe(
      "/fleet-owner/payout-transactions?q=provider-2&status=PROCESSING&from=2026-08-01&to=2026-08-15&page=2",
    );
  });
});
