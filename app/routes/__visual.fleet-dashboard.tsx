import { useSearchParams } from "react-router";

import type { DashboardRange } from "~/api/fleet/dashboard/schema";
import { parseFleetDashboardView } from "~/fleet/dashboard/dashboard-url";
import { FleetDashboardPage } from "~/fleet/dashboard/fleet-dashboard-page";

const FILLED_EARNINGS_7D = {
  range: {
    from: "2026-11-23T00:00:00.000Z",
    to: "2026-11-29T23:59:59.000Z",
    groupBy: "day" as const,
  },
  totals: {
    net: 3_075_000,
    gross: 3_150_000,
    fees: 75_000,
    rides: 100,
  },
  series: [
    { bucketStart: "2026-11-23T00:00:00.000Z", net: 450_000, rides: 14 },
    { bucketStart: "2026-11-24T00:00:00.000Z", net: 170_000, rides: 7 },
    { bucketStart: "2026-11-25T00:00:00.000Z", net: 800_000, rides: 24 },
    { bucketStart: "2026-11-26T00:00:00.000Z", net: 85_000, rides: 4 },
    { bucketStart: "2026-11-27T00:00:00.000Z", net: 450_000, rides: 16 },
    { bucketStart: "2026-11-28T00:00:00.000Z", net: 220_000, rides: 9 },
    { bucketStart: "2026-11-29T00:00:00.000Z", net: 900_000, rides: 26 },
  ],
};

const FILLED_EARNINGS_30D = {
  range: {
    from: "2026-11-02T00:00:00.000Z",
    to: "2026-11-29T23:59:59.000Z",
    groupBy: "week" as const,
  },
  totals: {
    net: 3_420_000,
    gross: 4_870_000,
    fees: 185_000,
    rides: 120,
  },
  series: [
    { bucketStart: "2026-11-02T00:00:00.000Z", net: 780_000, rides: 26 },
    { bucketStart: "2026-11-09T00:00:00.000Z", net: 920_000, rides: 32 },
    { bucketStart: "2026-11-16T00:00:00.000Z", net: 640_000, rides: 22 },
    { bucketStart: "2026-11-23T00:00:00.000Z", net: 1_080_000, rides: 40 },
  ],
};

const EMPTY_EARNINGS = {
  range: {
    from: "2026-11-23T00:00:00.000Z",
    to: "2026-11-29T23:59:59.000Z",
    groupBy: "day" as const,
  },
  totals: {
    net: 0,
    gross: 0,
    fees: 0,
    rides: 0,
  },
  series: [],
};

export default function FleetDashboardVisualFixture() {
  const [searchParams, setSearchParams] = useSearchParams();
  const isEmpty = searchParams.get("state") === "empty";
  const isOwnerDriver = searchParams.get("role") === "owner-driver";
  const view = searchParams.has("range")
    ? parseFleetDashboardView(searchParams)
    : isEmpty
      ? parseFleetDashboardView(new URLSearchParams())
      : { range: "7d" as const };

  const handleRangeChange = (range: DashboardRange) => {
    const next = new URLSearchParams(searchParams);
    next.set("range", range);
    setSearchParams(next, { replace: true, preventScrollReset: true });
  };

  return (
    <FleetDashboardPage
      earnings={
        isEmpty ? EMPTY_EARNINGS : view.range === "30d" ? FILLED_EARNINGS_30D : FILLED_EARNINGS_7D
      }
      isOwnerDriver={isOwnerDriver}
      onRangeChange={handleRangeChange}
      ownerName="Lydia Onyeogaziri"
      overview={
        isEmpty
          ? {
              carsCount: 0,
              maintenanceCarsCount: 0,
              totalBookings: 0,
              activeBookings: 0,
              completedBookings: 0,
              totalEarnings: 0,
              chauffeursCount: isOwnerDriver ? null : 0,
              pendingChauffeurInvites: isOwnerDriver ? null : 0,
            }
          : {
              carsCount: 34,
              maintenanceCarsCount: 2,
              totalBookings: 120,
              activeBookings: 5,
              completedBookings: 100,
              totalEarnings: 4_870_000,
              chauffeursCount: isOwnerDriver ? null : 15,
              pendingChauffeurInvites: isOwnerDriver ? null : 4,
            }
      }
      payoutSummary={
        isEmpty
          ? {
              pendingPayouts: 0,
              pendingPayoutCount: 0,
              lastPayoutAmount: 0,
              lastPayoutAt: null,
              totalPaidOut: 0,
              bankAccountLabel: "GTBank ****4821",
            }
          : {
              pendingPayouts: 4_560_432,
              pendingPayoutCount: 3,
              lastPayoutAmount: 241_000,
              lastPayoutAt: "2026-11-28T10:00:00.000Z",
              totalPaidOut: 4_870_000,
              bankAccountLabel: "GTBank ****4821",
            }
      }
      view={view}
    />
  );
}
