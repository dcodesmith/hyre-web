import {
  Outlet,
  type ShouldRevalidateFunctionArgs,
  useOutletContext,
  useRevalidator,
} from "react-router";

import { getFleetOwnerChauffeurs } from "~/api/chauffeurs/fleet-owner-chauffeurs.server";
import { getFleetCars } from "~/api/fleet/cars/cars.server";
import {
  getFleetDashboardOverview,
  getFleetPayoutSummary,
  getFleetPayouts,
} from "~/api/fleet/dashboard/dashboard.server";
import { Button } from "~/components/ui/button";
import { formatDashboardBankAccount } from "~/fleet/dashboard/dashboard";
import { fleetOwnerContext } from "~/fleet/fleet-owner-context";
import { getPayoutDisplayAmount } from "~/fleet/payouts/payout";
import type { Route } from "./+types/fleet-owner.dashboard";
import type { FleetOwnerOutletContext } from "./fleet-owner";

const NO_STORE = { "Cache-Control": "private, no-store" };
const LATEST_PAID_OUT_SEARCH = new URLSearchParams({
  status: "PAID_OUT",
  from: "2020-01-01T00:00:00.000Z",
  limit: "1",
});
const CHAUFFEURS_TOTAL_SEARCH = new URLSearchParams({ limit: "1" });
const CHAUFFEURS_INVITED_SEARCH = new URLSearchParams({ status: "INVITED", limit: "1" });

export function headers() {
  return NO_STORE;
}

export function shouldRevalidate({
  currentUrl,
  nextUrl,
  defaultShouldRevalidate,
}: ShouldRevalidateFunctionArgs) {
  if (currentUrl.pathname === nextUrl.pathname && currentUrl.search !== nextUrl.search) {
    return false;
  }

  return defaultShouldRevalidate;
}

export async function loader({ context, request }: Route.LoaderArgs) {
  const { onboarding } = context.get(fleetOwnerContext);
  const isOwnerDriver = onboarding.isOwnerDriver === true;

  const [
    overviewResponse,
    payoutSummaryResponse,
    carsResponse,
    latestPaidOutResponse,
    chauffeursResponse,
    invitedChauffeursResponse,
  ] = await Promise.all([
    getFleetDashboardOverview({ request }),
    getFleetPayoutSummary({ request }),
    getFleetCars({ request }).catch(() => null),
    getFleetPayouts({ request, searchParams: LATEST_PAID_OUT_SEARCH }).catch(() => null),
    isOwnerDriver
      ? Promise.resolve(null)
      : getFleetOwnerChauffeurs({ request, searchParams: CHAUFFEURS_TOTAL_SEARCH }).catch(
          () => null,
        ),
    isOwnerDriver
      ? Promise.resolve(null)
      : getFleetOwnerChauffeurs({ request, searchParams: CHAUFFEURS_INVITED_SEARCH }).catch(
          () => null,
        ),
  ]);

  const dashboardOverview = overviewResponse.data;
  let maintenanceCarsCount: number | null = null;

  if (carsResponse) {
    maintenanceCarsCount = 0;
    for (const car of carsResponse.data) {
      if (car.status !== "AVAILABLE" && car.status !== "BOOKED") {
        maintenanceCarsCount += 1;
      }
    }
  }

  const { statusBreakdown } = payoutSummaryResponse.data;
  const paidOutCount = statusBreakdown.PAID_OUT.count;
  const latestPaidOut = latestPaidOutResponse?.data.items[0] ?? null;
  const lastPayoutAmount =
    latestPaidOut !== null ? getPayoutDisplayAmount(latestPaidOut) : paidOutCount === 0 ? 0 : null;

  return {
    isOwnerDriver,
    overview: {
      totalBookings: dashboardOverview.totalBookings,
      completedBookings: dashboardOverview.completedBookings,
      activeBookings: dashboardOverview.activeBookings,
      carsCount: carsResponse?.data.length ?? dashboardOverview.carsCount,
      totalEarnings: dashboardOverview.totalEarnings,
      maintenanceCarsCount,
      chauffeursCount: isOwnerDriver ? null : (chauffeursResponse?.data.meta.total ?? null),
      pendingChauffeurInvites: isOwnerDriver
        ? null
        : (invitedChauffeursResponse?.data.meta.total ?? null),
    },
    payoutSummary: {
      pendingPayouts: payoutSummaryResponse.data.pendingPayouts,
      pendingPayoutCount:
        statusBreakdown.PENDING_APPROVAL.count +
        statusBreakdown.PENDING_DISBURSEMENT.count +
        statusBreakdown.PROCESSING.count,
      lastPayoutAmount,
      lastPayoutAt: payoutSummaryResponse.data.lastPayoutAt,
      totalPaidOut: payoutSummaryResponse.data.totalPaidOut,
      bankAccountLabel: formatDashboardBankAccount(onboarding.bank),
    },
  };
}

export type FleetDashboardOutletContext = Awaited<ReturnType<typeof loader>> & {
  readonly user: FleetOwnerOutletContext["user"];
};

export default function FleetOwnerDashboardLayout({ loaderData }: Route.ComponentProps) {
  const { user } = useOutletContext<FleetOwnerOutletContext>();

  return <Outlet context={{ ...loaderData, user }} />;
}

export function ErrorBoundary() {
  const revalidator = useRevalidator();

  return (
    <div
      role="alert"
      className="mx-auto flex min-h-80 max-w-lg flex-col items-center justify-center text-center"
    >
      <h2 className="text-xl font-semibold">Unable to load your dashboard</h2>
      <p className="mt-2 text-sm text-muted-foreground">Please try again.</p>
      <Button
        type="button"
        className="mt-5"
        disabled={revalidator.state !== "idle"}
        onClick={() => revalidator.revalidate()}
      >
        {revalidator.state === "idle" ? "Retry" : "Retrying…"}
      </Button>
    </div>
  );
}
