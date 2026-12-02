import { cn } from "cn";

import { StatusBadge, type StatusBadgeTone } from "~/components/status-badge";
import { FleetStatCard } from "../fleet-stat-card";

export type DashboardOverviewStats = {
  readonly activeBookings: number;
  readonly carsCount: number;
  readonly chauffeursCount: number | null;
  readonly maintenanceCarsCount: number | null;
  readonly pendingChauffeurInvites: number | null;
  readonly totalBookings: number;
};

const DOT_COLOR_BY_TONE: Readonly<Record<Extract<StatusBadgeTone, "success" | "warning">, string>> =
  {
    success: "bg-emerald-500",
    warning: "bg-amber-500",
  };

function DashboardStatPill({
  label,
  tone,
}: {
  readonly label: string;
  readonly tone: Extract<StatusBadgeTone, "success" | "warning">;
}) {
  return (
    <StatusBadge
      tone={tone}
      className="h-6 w-fit gap-1.5 rounded-full px-2.5 text-xs leading-4 font-medium ring-0"
    >
      <span
        className={cn("size-1.5 shrink-0 rounded-full", DOT_COLOR_BY_TONE[tone])}
        aria-hidden="true"
      />
      {label}
    </StatusBadge>
  );
}

type DashboardStatCardsProps = {
  readonly isOwnerDriver: boolean;
  readonly overview: DashboardOverviewStats;
};

export function DashboardStatCards({ isOwnerDriver, overview }: DashboardStatCardsProps) {
  const maintenanceLabel =
    overview.maintenanceCarsCount !== null && overview.maintenanceCarsCount > 0
      ? `${overview.maintenanceCarsCount} in maintenance`
      : null;
  const activeBookingsLabel =
    overview.activeBookings > 0
      ? `${overview.activeBookings} active ${overview.activeBookings === 1 ? "booking" : "bookings"}`
      : null;
  const pendingInvitesLabel =
    overview.pendingChauffeurInvites !== null && overview.pendingChauffeurInvites > 0
      ? `${overview.pendingChauffeurInvites} pending ${overview.pendingChauffeurInvites === 1 ? "invite" : "invites"}`
      : null;

  return (
    <section aria-labelledby="dashboard-overview-heading">
      <h3 id="dashboard-overview-heading" className="sr-only">
        Fleet overview
      </h3>
      <div
        className={cn(
          "grid grid-cols-1 gap-4",
          isOwnerDriver ? "md:grid-cols-2" : "md:grid-cols-3",
        )}
      >
        <FleetStatCard
          label="Fleet vehicles"
          value={overview.carsCount.toLocaleString("en-NG")}
          badge={
            maintenanceLabel ? <DashboardStatPill label={maintenanceLabel} tone="warning" /> : null
          }
        />
        <FleetStatCard
          label="Bookings"
          value={overview.totalBookings.toLocaleString("en-NG")}
          badge={
            activeBookingsLabel ? (
              <DashboardStatPill label={activeBookingsLabel} tone="success" />
            ) : null
          }
        />
        {!isOwnerDriver ? (
          <FleetStatCard
            label="Chauffeurs"
            value={
              overview.chauffeursCount === null
                ? "—"
                : overview.chauffeursCount.toLocaleString("en-NG")
            }
            badge={
              pendingInvitesLabel ? (
                <DashboardStatPill label={pendingInvitesLabel} tone="warning" />
              ) : null
            }
          />
        ) : null}
      </div>
    </section>
  );
}
