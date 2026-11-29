import type { FleetPayout, FleetPayoutSummary, PayoutStatus } from "~/api/fleet/dashboard/schema";
import { SERVICE_TIMEZONE } from "~/time/timezone";

export const PAYOUT_STATUSES = [
  "PAID_OUT",
  "PENDING_DISBURSEMENT",
  "PENDING_APPROVAL",
  "PROCESSING",
  "FAILED",
  "REVERSED",
] as const satisfies readonly PayoutStatus[];

export type FleetPayoutRow = Omit<FleetPayout, "processedAt" | "completedAt" | "notes">;

export type FleetPayoutSummaryView = Pick<
  FleetPayoutSummary,
  "totalPaidOut" | "pendingPayouts" | "failedPayouts" | "lastPayoutAt"
> & {
  readonly paidOutCount: number;
  readonly pendingCount: number;
  readonly failedCount: number;
};

const payoutDateFormatter = new Intl.DateTimeFormat("en-NG", {
  timeZone: SERVICE_TIMEZONE,
  day: "numeric",
  month: "short",
  year: "numeric",
});

const payoutDateTimeFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: SERVICE_TIMEZONE,
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

export function getPayoutDisplayAmount(
  payout: Pick<FleetPayoutRow, "amountPaid" | "amountToPay" | "status">,
) {
  if (payout.status === "PAID_OUT" && payout.amountPaid > 0) {
    return payout.amountPaid;
  }

  return payout.amountToPay;
}

export function getPayoutTransactionType() {
  return "Bank transfer";
}

export function formatPayoutReference(reference: string | null) {
  const trimmed = reference?.trim();
  return trimmed ? trimmed : "—";
}

export function formatPayoutDate(value: string | null) {
  return value ? payoutDateFormatter.format(new Date(value)) : "—";
}

export function formatPayoutDateTime(value: string | null) {
  if (!value) {
    return "—";
  }

  const parts = payoutDateTimeFormatter.formatToParts(new Date(value));
  const byType = new Map(parts.map((part) => [part.type, part.value]));
  const day = byType.get("day");
  const month = byType.get("month");
  const year = byType.get("year");
  const hour = byType.get("hour");
  const minute = byType.get("minute");
  const dayPeriod = byType.get("dayPeriod")?.replaceAll(".", "").toUpperCase();

  if (!day || !month || !year || !hour || !minute || !dayPeriod) {
    return payoutDateTimeFormatter.format(new Date(value));
  }

  return `${day} ${month} ${year}, ${hour}:${minute}${dayPeriod}`;
}
