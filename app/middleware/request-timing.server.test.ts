import { describe, expect, it } from "vitest";

import {
  beginApiTiming,
  beginRequestTiming,
  extractTraceId,
  finishRequestTiming,
  formatServerTiming,
  sanitizePathForLog,
  summarizeIntervals,
} from "./request-timing.server";

describe("summarizeIntervals", () => {
  it("merges overlapping parallel API calls into wall-clock duration", () => {
    expect(
      summarizeIntervals([
        [10, 110],
        [20, 140],
      ]),
    ).toEqual({
      apiCalls: 2,
      apiDurationMs: 130,
    });
  });

  it("sums sequential waterfall calls without double counting gaps", () => {
    expect(
      summarizeIntervals([
        [10, 110],
        [130, 210],
      ]),
    ).toEqual({
      apiCalls: 2,
      apiDurationMs: 180,
    });
  });

  it("handles unsorted and empty interval lists", () => {
    expect(summarizeIntervals([])).toEqual({ apiCalls: 0, apiDurationMs: 0 });
    expect(
      summarizeIntervals([
        [50, 90],
        [10, 60],
      ]),
    ).toEqual({ apiCalls: 2, apiDurationMs: 80 });
  });
});

describe("request timing slots", () => {
  it("isolates concurrent requests even when they share the same x-request-id", () => {
    const reqA = new Request("https://hyre.example/search", {
      headers: { "x-request-id": "shared-id-1234", "x-hyre-timing-slot": "spoofed" },
    });
    const reqB = new Request("https://hyre.example/search", {
      headers: { "x-request-id": "shared-id-1234" },
    });

    const slotA = beginRequestTiming(reqA);
    const slotB = beginRequestTiming(reqB);

    expect(slotA).not.toBe("spoofed");
    expect(slotA).not.toBe(slotB);

    const finishA1 = beginApiTiming(reqA, 0);
    const finishB1 = beginApiTiming(reqB, 0);
    const finishA2 = beginApiTiming(reqA, 10);
    finishA1(120);
    finishB1(45);
    finishA2(150);

    expect(finishRequestTiming(slotA, 200)).toEqual({ apiCalls: 2, apiDurationMs: 150 });
    expect(finishRequestTiming(slotB, 200)).toEqual({ apiCalls: 1, apiDurationMs: 45 });
    expect(finishRequestTiming(slotA, 200)).toEqual({ apiCalls: 0, apiDurationMs: 0 });
  });

  it("includes still-in-flight API calls up to the response boundary", () => {
    const request = new Request("https://hyre.example/cars/wrong-slug--0123456789abcdef");
    const slotId = beginRequestTiming(request);

    const finishCar = beginApiTiming(request, 10);
    const finishAddons = beginApiTiming(request, 15);
    finishCar(60);

    expect(finishRequestTiming(slotId, 80)).toEqual({
      apiCalls: 2,
      apiDurationMs: 70,
    });

    // Late completion after the slot closes is a safe no-op.
    finishAddons(120);
    expect(finishRequestTiming(slotId, 130)).toEqual({ apiCalls: 0, apiDurationMs: 0 });
  });
});

describe("extractTraceId", () => {
  it("extracts lowercase trace IDs from valid W3C traceparent headers", () => {
    expect(extractTraceId("00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01")).toBe(
      "4bf92f3577b34da6a3ce929d0e0e4736",
    );
    expect(extractTraceId("00-4BF92F3577B34DA6A3CE929D0E0E4736-00F067AA0BA902B7-01")).toBe(
      "4bf92f3577b34da6a3ce929d0e0e4736",
    );
  });

  it("rejects invalid, all-zero, or version-ff traceparent values", () => {
    expect(extractTraceId(null)).toBeUndefined();
    expect(extractTraceId("00-trace-parent")).toBeUndefined();
    expect(extractTraceId(`00-${"0".repeat(32)}-00f067aa0ba902b7-01`)).toBeUndefined();
    expect(
      extractTraceId(`00-4bf92f3577b34da6a3ce929d0e0e4736-${"0".repeat(16)}-01`),
    ).toBeUndefined();
    expect(
      extractTraceId("ff-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01"),
    ).toBeUndefined();
  });
});

describe("sanitizePathForLog", () => {
  it("strips query strings and normalizes dynamic path identifiers", () => {
    expect(sanitizePathForLog("/")).toBe("/");
    expect(sanitizePathForLog("/api/cars/search?bookingType=DAY&q=secret")).toBe(
      "/api/cars/search",
    );
    expect(sanitizePathForLog("/api/cars/by-ref/0123456789abcdef?from=2026-12-05")).toBe(
      "/api/cars/by-ref/:id",
    );
    expect(sanitizePathForLog("/api/cars/018f47a2-7b3c-7d4e-8f90-1234567890ae")).toBe(
      "/api/cars/:id",
    );
    expect(sanitizePathForLog("/cars/2024-black-toyota-prado--0123456789abcdef")).toBe(
      "/cars/:slug",
    );
    expect(sanitizePathForLog("/cars/2024-black-toyota-prado--0123456789abcdef.data")).toBe(
      "/cars/:slug.data",
    );
    expect(sanitizePathForLog("/cars/ada%40example.com--0123456789abcdef")).toBe("/cars/:slug");
    expect(sanitizePathForLog("/cars/ada%40example.com--0123456789abcdef.data")).toBe(
      "/cars/:slug.data",
    );
    expect(sanitizePathForLog("/fleet-owner/cars/new")).toBe("/fleet-owner/cars/new");
    expect(sanitizePathForLog("/admin/cars")).toBe("/admin/cars");
    expect(sanitizePathForLog("/bookings/018f47a2-7b3c-7d4e-8f90-1234567890ae.data")).toBe(
      "/bookings/:id.data",
    );
    expect(sanitizePathForLog("/r/ABCD1234")).toBe("/r/:code");
    expect(sanitizePathForLog("/r/ABCD1234.data")).toBe("/r/:code.data");
    expect(sanitizePathForLog("/api/payments/status/ext-tx-ref-999")).toBe(
      "/api/payments/status/:id",
    );
    expect(sanitizePathForLog("/bookings/12345")).toBe("/bookings/:id");
  });
});

describe("formatServerTiming", () => {
  it("formats edge-cache, app-only, single-call, and multi-call Server-Timing values", () => {
    expect(formatServerTiming({ durationMs: 4.12, edgeCacheHit: true })).toBe(
      'app;dur=4.1;desc="edge-cache"',
    );
    expect(formatServerTiming({ durationMs: 12.34 })).toBe("app;dur=12.3");
    expect(formatServerTiming({ durationMs: 145.2, apiDurationMs: 120.4, apiCalls: 1 })).toBe(
      "api;dur=120.4, app;dur=145.2",
    );
    expect(formatServerTiming({ durationMs: 210.8, apiDurationMs: 165.1, apiCalls: 3 })).toBe(
      'api;dur=165.1;desc="3 calls", app;dur=210.8',
    );
  });
});
