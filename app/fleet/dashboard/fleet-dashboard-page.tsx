import { useNavigation } from "react-router";

import type { DashboardRange } from "~/api/fleet/dashboard/schema";
import { getOwnerFirstName } from "./dashboard";
import { type DashboardEarningsData, DashboardEarningsSection } from "./dashboard-earnings-section";
import {
  type DashboardPayoutCardData,
  DashboardPayoutsCard,
  DashboardQuickActionsCard,
} from "./dashboard-payouts-card";
import { type DashboardOverviewStats, DashboardStatCards } from "./dashboard-stat-cards";
import { DEFAULT_DASHBOARD_RANGE, type FleetDashboardView } from "./dashboard-url";

type FleetDashboardOverview = DashboardOverviewStats & {
  readonly completedBookings: number;
  readonly totalEarnings: number;
};

type FleetDashboardPageProps = {
  readonly earnings: DashboardEarningsData;
  readonly isOwnerDriver: boolean;
  readonly onRangeChange?: (range: DashboardRange) => void;
  readonly ownerName: string | null | undefined;
  readonly overview: FleetDashboardOverview;
  readonly payoutSummary: DashboardPayoutCardData;
  readonly view: FleetDashboardView;
};

export function FleetDashboardPage({
  earnings,
  isOwnerDriver,
  onRangeChange,
  ownerName,
  overview,
  payoutSummary,
  view,
}: FleetDashboardPageProps) {
  const navigation = useNavigation();
  const isUpdating =
    navigation.state !== "idle" && navigation.location?.pathname === "/fleet-owner";
  const firstName = getOwnerFirstName(ownerName);
  const hasHistoricalEarnings =
    overview.totalEarnings > 0 ||
    overview.completedBookings > 0 ||
    view.range !== DEFAULT_DASHBOARD_RANGE;

  return (
    <div className="space-y-6">
      <header className="space-y-0.5">
        <h2 className="text-2xl leading-8 font-semibold tracking-tight text-foreground md:text-[30px] md:leading-none md:tracking-normal">
          <span className="md:hidden">Dashboard</span>
          <span className="hidden md:inline">Hello {firstName}</span>
        </h2>
        <p className="text-sm leading-5 text-muted-foreground">
          Here’s how your fleet is doing today
        </p>
      </header>

      <div className="space-y-6 md:space-y-4">
        <div className="grid grid-cols-1 gap-6 md:gap-4 lg:grid-cols-2">
          <DashboardPayoutsCard payoutSummary={payoutSummary} />
          <DashboardQuickActionsCard />
        </div>

        <DashboardStatCards isOwnerDriver={isOwnerDriver} overview={overview} />

        <DashboardEarningsSection
          earnings={earnings}
          hasHistoricalEarnings={hasHistoricalEarnings}
          isUpdating={isUpdating}
          onRangeChange={onRangeChange}
          view={view}
        />
      </div>
    </div>
  );
}
