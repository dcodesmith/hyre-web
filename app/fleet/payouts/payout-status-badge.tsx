import type { PayoutStatus } from "~/api/fleet/dashboard/schema";
import { StatusBadge, type StatusBadgeTone } from "~/components/status-badge";
import type { FleetStatusOption } from "../fleet-table-controls";
import { PAYOUT_STATUSES } from "./payout";

const payoutStatusConfig: Readonly<
  Record<PayoutStatus, { readonly label: string; readonly tone: StatusBadgeTone }>
> = {
  PAID_OUT: { label: "Successful", tone: "success" },
  PENDING_DISBURSEMENT: { label: "Pending", tone: "warning" },
  PENDING_APPROVAL: { label: "Pending approval", tone: "warning" },
  PROCESSING: { label: "Processing", tone: "warning" },
  FAILED: { label: "Failed", tone: "danger" },
  REVERSED: { label: "Reversed", tone: "muted" },
};

export const PAYOUT_STATUS_OPTIONS: readonly FleetStatusOption<PayoutStatus>[] =
  PAYOUT_STATUSES.map((status) => ({
    value: status,
    label: payoutStatusConfig[status].label,
  }));

export function getPayoutStatusLabel(status: PayoutStatus) {
  return payoutStatusConfig[status].label;
}

export function PayoutStatusBadge({ status }: { readonly status: PayoutStatus }) {
  const config = payoutStatusConfig[status];

  return (
    <StatusBadge
      tone={config.tone}
      className="h-6 shrink-0 rounded-full px-2.5 text-xs leading-4 font-medium"
    >
      {config.label}
    </StatusBadge>
  );
}
