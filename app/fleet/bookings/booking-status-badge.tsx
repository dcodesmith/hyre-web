import type { FleetBookingStatus } from "~/api/fleet/bookings/schema";
import { StatusBadge, type StatusBadgeTone } from "~/components/status-badge";
import type { FleetStatusOption } from "../fleet-table-controls";
import { FLEET_BOOKING_STATUSES } from "./booking";

const bookingStatusConfig: Readonly<
  Record<FleetBookingStatus, { readonly label: string; readonly tone: StatusBadgeTone }>
> = {
  PENDING: { label: "Pending", tone: "warning" },
  CONFIRMED: { label: "Confirmed", tone: "info" },
  ACTIVE: { label: "Active", tone: "info" },
  COMPLETED: { label: "Completed", tone: "success" },
  CANCELLED: { label: "Cancelled", tone: "danger" },
  REJECTED: { label: "Rejected", tone: "danger" },
  EXPIRED: { label: "Expired", tone: "muted" },
};

export const BOOKING_STATUS_OPTIONS: readonly FleetStatusOption<FleetBookingStatus>[] =
  FLEET_BOOKING_STATUSES.map((status) => ({
    value: status,
    label: bookingStatusConfig[status].label,
  }));

export function BookingStatusBadge({ status }: { readonly status: FleetBookingStatus }) {
  const config = bookingStatusConfig[status];

  return (
    <StatusBadge
      tone={config.tone}
      className="h-6 shrink-0 rounded-full px-2.5 text-xs leading-4 font-medium"
    >
      {config.label}
    </StatusBadge>
  );
}
