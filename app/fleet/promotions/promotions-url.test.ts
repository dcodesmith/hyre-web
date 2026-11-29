import { describe, expect, it } from "vitest";
import {
  fromCalendarDateString,
  parsePromotionsView,
  serializePromotionsView,
  toCalendarDateString,
} from "./promotions-url";

describe("promotions URL contract", () => {
  it("returns defaults for empty or invalid search params", () => {
    const view = parsePromotionsView(
      new URLSearchParams("status=bogus&from=not-a-date&to=9999&page=-3&create=0"),
    );

    expect(view).toEqual({
      q: "",
      status: null,
      from: null,
      to: null,
      page: 1,
      create: false,
    });
  });

  it("parses valid filters, clamps reversed date ranges, and preserves multi-word search spacing", () => {
    const view = parsePromotionsView(
      new URLSearchParams(
        "q=Easter+sale+&status=upcoming&from=2026-11-25&to=2026-11-20&page=2&create=1",
      ),
    );

    expect(view).toEqual({
      q: "Easter sale ",
      status: "upcoming",
      from: "2026-11-25",
      to: "2026-11-25",
      page: 2,
      create: true,
    });
  });

  it("omits default values when serializing", () => {
    expect(
      serializePromotionsView({
        q: "",
        status: null,
        from: null,
        to: null,
        page: 1,
        create: false,
      }).toString(),
    ).toBe("");

    expect(
      serializePromotionsView({
        q: "Easter",
        status: "active",
        from: "2026-11-20",
        to: "2026-11-25",
        page: 3,
        create: true,
      }).toString(),
    ).toBe("q=Easter&status=active&from=2026-11-20&to=2026-11-25&page=3&create=1");
  });

  it("truncates overlong search queries instead of clearing them", () => {
    const overlong = "a".repeat(125);
    const parsed = parsePromotionsView(new URLSearchParams({ q: overlong }));
    expect(parsed.q).toBe("a".repeat(100));

    const serialized = serializePromotionsView({
      q: overlong,
      status: null,
      from: null,
      to: null,
      page: 1,
      create: false,
    });
    expect(serialized.get("q")).toBe("a".repeat(100));

    const boundaryEmoji = `${"a".repeat(99)}🚗`;
    expect(parsePromotionsView(new URLSearchParams({ q: boundaryEmoji })).q).toBe("a".repeat(99));
    expect(
      serializePromotionsView({
        q: boundaryEmoji,
        status: null,
        from: null,
        to: null,
        page: 1,
        create: false,
      }).get("q"),
    ).toBe("a".repeat(99));
  });

  it("round-trips calendar date strings without timezone drift", () => {
    const date = fromCalendarDateString("2026-11-20");
    expect(toCalendarDateString(date)).toBe("2026-11-20");
  });
});
