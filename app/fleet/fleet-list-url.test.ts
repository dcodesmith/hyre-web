import { describe, expect, it } from "vitest";
import {
  formatCalendarDateLabel,
  fromCalendarDateString,
  MAX_FLEET_SEARCH_LENGTH,
  parseFleetDateRange,
  parseFleetPage,
  toCalendarDateString,
  toLagosDayEndIso,
  toLagosDayStartIso,
  truncateFleetSearchQuery,
} from "./fleet-list-url";

describe("fleet-list-url", () => {
  it("truncates search queries without splitting UTF-16 surrogate pairs", () => {
    const withTrailingEmoji = `${"a".repeat(MAX_FLEET_SEARCH_LENGTH - 1)}🚗`;
    const truncated = truncateFleetSearchQuery(withTrailingEmoji);

    expect(truncated).toBe("a".repeat(MAX_FLEET_SEARCH_LENGTH - 1));
    expect(truncated.length).toBe(MAX_FLEET_SEARCH_LENGTH - 1);
  });

  it("parses and normalizes calendar date ranges", () => {
    expect(parseFleetDateRange(new URLSearchParams("from=2026-08-20&to=2026-08-10"))).toEqual({
      from: "2026-08-20",
      to: "2026-08-20",
    });

    expect(parseFleetDateRange(new URLSearchParams("from=not-a-date&to=2026-08-15"))).toEqual({
      from: null,
      to: "2026-08-15",
    });
  });

  it("parses positive page numbers and falls back to 1", () => {
    expect(parseFleetPage("3")).toBe(3);
    expect(parseFleetPage("0")).toBe(1);
    expect(parseFleetPage("-5")).toBe(1);
    expect(parseFleetPage("abc")).toBe(1);
    expect(parseFleetPage(null)).toBe(1);
  });

  it("round-trips calendar date strings and formats Lagos bounds", () => {
    const date = fromCalendarDateString("2026-11-20");

    expect(toCalendarDateString(date)).toBe("2026-11-20");
    expect(formatCalendarDateLabel("2026-11-20")).toBe("20 Nov 2026");
    expect(toLagosDayStartIso("2026-11-20")).toBe("2026-11-20T00:00:00+01:00");
    expect(toLagosDayEndIso("2026-11-20")).toBe("2026-11-20T23:59:59.999+01:00");
  });
});
