import { FileClockIcon, FileX2Icon, ReceiptTextIcon } from "lucide-react";
import { formatCurrency } from "~/money/currency";
import { FleetStatCard } from "../fleet-stat-card";
import type { FleetPayoutSummaryView } from "./payout";

type PayoutSummaryCardsProps = {
  readonly summary: FleetPayoutSummaryView;
};

export function PayoutSummaryCards({ summary }: PayoutSummaryCardsProps) {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
      <FleetStatCard
        icon={<ReceiptTextIcon className="size-[18px]" strokeWidth={1.75} aria-hidden="true" />}
        label="Total transactions"
        value={formatCurrency(summary.totalPaidOut)}
        caption={`${summary.paidOutCount} completed`}
      />
      <FleetStatCard
        icon={<FileClockIcon className="size-[18px]" strokeWidth={1.75} aria-hidden="true" />}
        label="Pending transactions"
        value={formatCurrency(summary.pendingPayouts)}
        caption={`${summary.pendingCount} pending`}
      />
      <FleetStatCard
        icon={<FileX2Icon className="size-[18px]" strokeWidth={1.75} aria-hidden="true" />}
        label="Failed transactions"
        value={formatCurrency(summary.failedPayouts)}
        caption={`${summary.failedCount} failed`}
      />
    </div>
  );
}
