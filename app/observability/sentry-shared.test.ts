import { describe, expect, it } from "vitest";

import {
  isValidSentryDsn,
  parseSentryDsnOrigin,
  sanitizeSentryEvent,
  sanitizeUrlWithoutQuery,
} from "./sentry-shared";

describe("parseSentryDsnOrigin & isValidSentryDsn", () => {
  it("accepts valid US and regional Sentry HTTPS DSNs", () => {
    expect(parseSentryDsnOrigin("https://publicKey@o123456.ingest.sentry.io/987654")).toBe(
      "https://o123456.ingest.sentry.io",
    );
    expect(parseSentryDsnOrigin("  https://abc123@o99.ingest.de.sentry.io/42  ")).toBe(
      "https://o99.ingest.de.sentry.io",
    );
    expect(parseSentryDsnOrigin("https://abc123@ingest.us.sentry.io/1")).toBe(
      "https://ingest.us.sentry.io",
    );
    expect(parseSentryDsnOrigin("https://abc123@sentry.io/1")).toBe("https://sentry.io");
    expect(isValidSentryDsn("https://abc123@o123.ingest.sentry.io/456")).toBe(true);
  });

  it("rejects empty, malformed, non-HTTPS, and non-Sentry DSNs", () => {
    for (const bad of [
      undefined,
      "",
      "   ",
      "not-a-url",
      "http://abc123@o123.ingest.sentry.io/456",
      "https://o123.ingest.sentry.io/456",
      "https://abc123@o123.ingest.sentry.io/",
      "https://abc123@o123.ingest.sentry.io/not-a-project-id",
      "https://abc123@evil.example.com/456",
      "https://abc123@sentry.io.evil.com/456",
    ]) {
      expect(parseSentryDsnOrigin(bad)).toBeUndefined();
      expect(isValidSentryDsn(bad)).toBe(false);
    }
  });
});

describe("sanitizeUrlWithoutQuery", () => {
  it("strips query parameters, fragments, and dynamic path segments from absolute and relative URLs", () => {
    expect(sanitizeUrlWithoutQuery("https://tripdly.com/bookings/guest?token=secret#top")).toBe(
      "https://tripdly.com/bookings/guest",
    );
    expect(sanitizeUrlWithoutQuery("/verify?code=123456#step-2")).toBe("/verify");
    expect(sanitizeUrlWithoutQuery("https://tripdly.com/r/REF123?utm_source=x")).toBe(
      "https://tripdly.com/r/:code",
    );
    expect(sanitizeUrlWithoutQuery("https://tripdly.com/cars/toyota-camry--0123456789abcdef")).toBe(
      "https://tripdly.com/cars/:slug",
    );
    expect(sanitizeUrlWithoutQuery("/api/payments/status/pay_abc?attempt=1")).toBe(
      "/api/payments/status/:id",
    );
    expect(
      sanitizeUrlWithoutQuery(
        "https://tripdly.com/bookings/550e8400-e29b-41d4-a716-446655440000?tab=receipt",
      ),
    ).toBe("https://tripdly.com/bookings/:id");
    expect(sanitizeUrlWithoutQuery("   ")).toBeUndefined();
    expect(sanitizeUrlWithoutQuery(undefined)).toBeUndefined();
  });
});

describe("sanitizeSentryEvent", () => {
  it("removes user, breadcrumbs, cookies, bodies, query strings, dynamic URL segments, and sensitive headers", () => {
    const cleaned = sanitizeSentryEvent({
      event_id: "evt-1",
      message: "Boom",
      user: { id: "user-1", email: "user@example.com", ip_address: "1.2.3.4" },
      breadcrumbs: [{ message: "clicked pay" }],
      request: {
        method: "POST",
        url: "https://tripdly.com/bookings/550e8400-e29b-41d4-a716-446655440000?token=secret#frag",
        query_string: "token=secret",
        cookies: { session: "abc" },
        data: { phone: "+2348000000000" },
        headers: {
          Authorization: "Bearer secret",
          Cookie: "session=abc",
          "Set-Cookie": "session=abc",
          "X-Edge-Client-Secret": "edge-secret",
          "X-API-Key": "api-secret",
          "x-request-id": "req-123",
          Accept: "application/json",
        },
      },
    });

    expect(cleaned).not.toBeNull();
    expect(cleaned).not.toHaveProperty("user");
    expect(cleaned).not.toHaveProperty("breadcrumbs");
    expect(cleaned?.request).toEqual({
      method: "POST",
      url: "https://tripdly.com/bookings/:id",
      headers: {
        "x-request-id": "req-123",
        Accept: "application/json",
      },
    });
  });
});
