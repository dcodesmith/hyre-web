import type { DashboardGroupBy } from "~/api/fleet/dashboard/schema";
import type { FleetOwnerOnboarding } from "~/api/fleet/onboarding/schema";
import { formatCurrency } from "~/money/currency";
import { SERVICE_TIMEZONE } from "~/time/timezone";

export type EarningsSeriesPoint = {
  readonly bucketStart: string;
  readonly net: number;
  readonly rides: number;
};

export type EarningsChartBucket = {
  readonly axisLabel: string;
  readonly bucketStart: string;
  readonly net: number;
  readonly rides: number;
  readonly tooltipLabel: string;
};

const dayFormatter = new Intl.DateTimeFormat("en-NG", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

const weekdayFormatter = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  timeZone: "UTC",
});

const dayTooltipFormatter = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

const shortMonthFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  timeZone: "UTC",
});

const monthFormatter = new Intl.DateTimeFormat("en-NG", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

const dashboardPayoutDateFormatter = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
  timeZone: SERVICE_TIMEZONE,
});

const zeroCurrencyFormatter = new Intl.NumberFormat("en-NG", {
  style: "currency",
  currency: "NGN",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export const EMPTY_DASHBOARD_PLACEHOLDER = "———";

export function getOwnerFirstName(ownerName: string | null | undefined) {
  const firstToken = ownerName?.trim().split(/\s+/)[0];
  return firstToken && firstToken.length > 0 ? firstToken : "there";
}

export function formatDashboardCurrency(value: number) {
  if (value === 0) {
    return zeroCurrencyFormatter.format(0);
  }

  return formatCurrency(value);
}

export function formatDashboardPayoutDate(value: string | null) {
  if (!value) {
    return EMPTY_DASHBOARD_PLACEHOLDER;
  }

  return dashboardPayoutDateFormatter.format(new Date(value)).replace(",", "");
}

export function formatDashboardBankAccount(bank: FleetOwnerOnboarding["bank"]) {
  if (!bank) {
    return EMPTY_DASHBOARD_PLACEHOLDER;
  }

  const bankName = bank.bankName.trim();
  const digits = bank.accountNumber.replaceAll(/\D/g, "");
  const last4 = digits.slice(-4);

  if (bankName && last4.length > 0) {
    return `${bankName} ****${last4}`;
  }

  return bankName || EMPTY_DASHBOARD_PLACEHOLDER;
}

export function formatEarningsBucket(bucketStart: string, groupBy: DashboardGroupBy) {
  const date = new Date(bucketStart);

  if (groupBy === "month") {
    return monthFormatter.format(date);
  }

  const formattedDate = dayFormatter.format(date);
  return groupBy === "week" ? `Week of ${formattedDate}` : formattedDate;
}

function getUtcBucketStart(date: Date, groupBy: DashboardGroupBy) {
  const bucket = new Date(date);
  bucket.setUTCHours(0, 0, 0, 0);

  if (groupBy === "month") {
    bucket.setUTCDate(1);
    return bucket;
  }

  if (groupBy === "week") {
    const day = bucket.getUTCDay();
    const diff = day === 0 ? -6 : 1 - day;
    bucket.setUTCDate(bucket.getUTCDate() + diff);
  }

  return bucket;
}

function addUtcBucketStep(date: Date, groupBy: DashboardGroupBy) {
  const next = new Date(date);

  if (groupBy === "month") {
    next.setUTCMonth(next.getUTCMonth() + 1);
    return next;
  }

  next.setUTCDate(next.getUTCDate() + (groupBy === "week" ? 7 : 1));
  return next;
}

function formatChartAxisLabel(bucketStart: string, groupBy: DashboardGroupBy) {
  const date = new Date(bucketStart);

  if (groupBy === "day") {
    return weekdayFormatter.format(date);
  }

  if (groupBy === "month") {
    return shortMonthFormatter.format(date);
  }

  return dayFormatter.format(date);
}

function formatChartTooltipLabel(bucketStart: string, groupBy: DashboardGroupBy) {
  if (groupBy === "day") {
    return dayTooltipFormatter.format(new Date(bucketStart)).replace(",", "");
  }

  return formatEarningsBucket(bucketStart, groupBy);
}

export function buildEarningsChartSeries({
  range,
  series,
}: {
  readonly range: {
    readonly from: string;
    readonly groupBy: DashboardGroupBy;
    readonly to: string;
  };
  readonly series: readonly EarningsSeriesPoint[];
}): EarningsChartBucket[] {
  const normalizedSeries = series.map((item) => ({
    ...item,
    bucketStart: new Date(item.bucketStart).toISOString(),
  }));
  const seriesByBucket = new Map(normalizedSeries.map((item) => [item.bucketStart, item]));
  const endBucket = getUtcBucketStart(new Date(range.to), range.groupBy);
  let startBucket = getUtcBucketStart(new Date(range.from), range.groupBy);

  if (range.groupBy === "day") {
    const sevenDayStart = new Date(endBucket);
    sevenDayStart.setUTCDate(sevenDayStart.getUTCDate() - 6);
    if (startBucket < sevenDayStart && !seriesByBucket.has(startBucket.toISOString())) {
      startBucket = sevenDayStart;
    }
  }

  const bucketKeys = new Set<string>();
  const cursor = new Date(startBucket);
  let guard = 0;

  while (cursor <= endBucket && guard < 60) {
    bucketKeys.add(cursor.toISOString());
    cursor.setTime(addUtcBucketStep(cursor, range.groupBy).getTime());
    guard += 1;
  }

  for (const item of normalizedSeries) {
    bucketKeys.add(item.bucketStart);
  }

  return Array.from(bucketKeys)
    .sort((a, b) => a.localeCompare(b))
    .map((bucketStart) => {
      const point = seriesByBucket.get(bucketStart);

      return {
        axisLabel: formatChartAxisLabel(bucketStart, range.groupBy),
        bucketStart,
        net: point?.net ?? 0,
        rides: point?.rides ?? 0,
        tooltipLabel: formatChartTooltipLabel(bucketStart, range.groupBy),
      };
    });
}

const NICE_STEP_MULTIPLIERS = [1, 2, 2.5, 5, 10] as const;

export function computeChartScale(maxValue: number, segments = 5) {
  if (maxValue <= 0) {
    const fallbackMax = 100_000;
    const step = fallbackMax / segments;
    return {
      maxTick: fallbackMax,
      ticks: Array.from({ length: segments + 1 }, (_, index) => fallbackMax - step * index),
    };
  }

  const rawStep = maxValue / segments;
  const magnitude = 10 ** Math.floor(Math.log10(rawStep));
  const normalized = rawStep / magnitude;
  const multiplier = NICE_STEP_MULTIPLIERS.find((candidate) => candidate >= normalized) ?? 10;
  const step = multiplier * magnitude;
  const maxTick = step * segments;

  return {
    maxTick,
    ticks: Array.from({ length: segments + 1 }, (_, index) => Math.round(maxTick - step * index)),
  };
}

export function formatChartTickFull(value: number) {
  return value.toLocaleString("en-NG");
}

export function formatChartTickCompact(value: number) {
  if (value === 0) {
    return "0";
  }

  if (value >= 1_000_000) {
    const millions = value / 1_000_000;
    return `${Number.isInteger(millions) ? millions : Number(millions.toFixed(1))}M`;
  }

  if (value >= 1_000) {
    const thousands = value / 1_000;
    return `${Number.isInteger(thousands) ? thousands : Number(thousands.toFixed(1))}k`;
  }

  return String(value);
}
