import { FileClockIcon, FileX2Icon, ReceiptTextIcon } from "lucide-react";
import { FleetStatCard } from "../fleet-stat-card";
import type { FleetBookingSummaryView } from "./booking";

const countFormatter = new Intl.NumberFormat("en-NG");

type BookingSummaryCardsProps = {
  readonly summary: FleetBookingSummaryView;
};

export function BookingSummaryCards({ summary }: BookingSummaryCardsProps) {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
      <FleetStatCard
        icon={<ReceiptTextIcon className="size-[18px]" strokeWidth={1.75} aria-hidden="true" />}
        label="Total bookings"
        value={countFormatter.format(summary.totalBookings)}
      />
      <FleetStatCard
        icon={<FileClockIcon className="size-[18px]" strokeWidth={1.75} aria-hidden="true" />}
        label="Completed bookings"
        value={countFormatter.format(summary.completedBookings)}
      />
      <FleetStatCard
        icon={<FileX2Icon className="size-[18px]" strokeWidth={1.75} aria-hidden="true" />}
        label="Cancelled bookings"
        value={countFormatter.format(summary.cancelledBookings)}
      />
    </div>
  );
}
