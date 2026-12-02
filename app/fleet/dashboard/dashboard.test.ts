import { describe, expect, it } from "vitest";

import {
  buildEarningsChartSeries,
  computeChartScale,
  EMPTY_DASHBOARD_PLACEHOLDER,
  formatChartTickCompact,
  formatChartTickFull,
  formatDashboardBankAccount,
  formatDashboardCurrency,
  formatDashboardPayoutDate,
  formatEarningsBucket,
  getOwnerFirstName,
} from "./dashboard";

describe("fleet dashboard display", () => {
  it("extracts the owner's first name with a friendly fallback", () => {
    expect(getOwnerFirstName("Lydia Onyeogaziri")).toBe("Lydia");
    expect(getOwnerFirstName("  Ada  ")).toBe("Ada");
    expect(getOwnerFirstName(null)).toBe("there");
    expect(getOwnerFirstName("   ")).toBe("there");
  });

  it("formats zero currency with two decimals and positive amounts via formatCurrency", () => {
    expect(formatDashboardCurrency(0)).toBe("₦0.00");
    expect(formatDashboardCurrency(4_560_432)).toBe("₦4,560,432");
    expect(formatDashboardCurrency(241_000.5)).toBe("₦241,000.50");
  });

  it("formats payout dates in Lagos time and falls back to placeholder", () => {
    expect(formatDashboardPayoutDate(null)).toBe(EMPTY_DASHBOARD_PLACEHOLDER);
    expect(formatDashboardPayoutDate("2026-11-28T10:00:00.000Z")).toBe("Sat 28 Nov");
  });

  it("masks bank account numbers cleanly", () => {
    expect(formatDashboardBankAccount(null)).toBe(EMPTY_DASHBOARD_PLACEHOLDER);
    expect(
      formatDashboardBankAccount({
        bankName: "GTBank",
        accountName: "Lydia Onyeogaziri",
        accountNumber: "0123454821",
        verified: true,
      }),
    ).toBe("GTBank ****4821");
  });

  it("formats API earnings buckets by grouping", () => {
    const bucketStart = "2026-08-24T00:00:00.000Z";

    expect(formatEarningsBucket(bucketStart, "day")).toBe("24 Aug");
    expect(formatEarningsBucket(bucketStart, "week")).toBe("Week of 24 Aug");
    expect(formatEarningsBucket(bucketStart, "month")).toBe("August 2026");
  });

  it("zero-fills daily earnings series across a 7-day window", () => {
    const buckets = buildEarningsChartSeries({
      range: {
        from: "2026-11-22T12:00:00.000Z",
        to: "2026-11-29T12:00:00.000Z",
        groupBy: "day",
      },
      series: [
        { bucketStart: "2026-11-23T00:00:00.000Z", net: 450_000, rides: 4 },
        { bucketStart: "2026-11-25T00:00:00.000Z", net: 800_000, rides: 9 },
      ],
    });

    expect(buckets).toHaveLength(7);
    expect(buckets.map((bucket) => bucket.axisLabel)).toEqual([
      "Mon",
      "Tue",
      "Wed",
      "Thu",
      "Fri",
      "Sat",
      "Sun",
    ]);
    expect(buckets[0]).toMatchObject({ net: 450_000, rides: 4, tooltipLabel: "Mon 23 Nov" });
    expect(buckets[1]).toMatchObject({ net: 0, rides: 0, tooltipLabel: "Tue 24 Nov" });
    expect(buckets[2]).toMatchObject({ net: 800_000, rides: 9, tooltipLabel: "Wed 25 Nov" });
  });

  it("normalizes non-canonical bucketStart timestamps without splitting buckets", () => {
    const buckets = buildEarningsChartSeries({
      range: {
        from: "2026-11-23T00:00:00Z",
        to: "2026-11-29T23:59:59Z",
        groupBy: "day",
      },
      series: [{ bucketStart: "2026-11-23T00:00:00Z", net: 450_000, rides: 4 }],
    });

    expect(buckets).toHaveLength(7);
    expect(buckets[0]).toMatchObject({
      bucketStart: "2026-11-23T00:00:00.000Z",
      net: 450_000,
      rides: 4,
    });
  });

  it("zero-fills monthly earnings series cleanly", () => {
    const buckets = buildEarningsChartSeries({
      range: {
        from: "2026-09-01T00:00:00.000Z",
        to: "2026-11-30T00:00:00.000Z",
        groupBy: "month",
      },
      series: [{ bucketStart: "2026-10-01T00:00:00.000Z", net: 500_000, rides: 12 }],
    });

    expect(buckets.map((bucket) => bucket.axisLabel)).toEqual(["Sep", "Oct", "Nov"]);
    expect(buckets[1]).toMatchObject({ net: 500_000, rides: 12, tooltipLabel: "October 2026" });
  });

  it("computes nice chart scales and full/compact tick labels", () => {
    const scale = computeChartScale(900_000);
    expect(scale.maxTick).toBe(1_000_000);
    expect(scale.ticks).toEqual([1_000_000, 800_000, 600_000, 400_000, 200_000, 0]);
    expect(scale.ticks.map(formatChartTickFull)).toEqual([
      "1,000,000",
      "800,000",
      "600,000",
      "400,000",
      "200,000",
      "0",
    ]);
    expect(scale.ticks.map(formatChartTickCompact)).toEqual([
      "1M",
      "800k",
      "600k",
      "400k",
      "200k",
      "0",
    ]);
  });
});
