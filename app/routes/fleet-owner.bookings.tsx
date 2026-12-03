import { redirect, useRevalidator } from "react-router";
import { ApiRequestError } from "~/api/api.server";
import { getFleetBookings } from "~/api/fleet/bookings/bookings.server";
import { getFleetDashboardOverview } from "~/api/fleet/dashboard/dashboard.server";
import { HTTP_STATUS } from "~/api/http-status";
import { Button } from "~/components/ui/button";
import {
  fleetBookingsPath,
  parseFleetBookingsView,
  toApiBookingsSearchParams,
} from "~/fleet/bookings/bookings-url";
import { FleetBookingsPage } from "~/fleet/bookings/fleet-bookings-page";
import { buildPageMetadata } from "~/seo/metadata";
import type { Route } from "./+types/fleet-owner.bookings";

const NO_STORE = { "Cache-Control": "private, no-store" };

export const meta = () =>
  buildPageMetadata({
    title: "Fleet Bookings | Tripdly",
    description: "Review trips and assign chauffeurs to confirmed bookings for your Tripdly fleet.",
    path: "/fleet-owner/bookings",
    index: false,
  });

export function headers() {
  return NO_STORE;
}

export async function loader({ request }: Route.LoaderArgs) {
  const searchParams = new URL(request.url).searchParams;
  const view = parseFleetBookingsView(searchParams);

  if (
    (searchParams.has("status") && searchParams.get("status") !== view.status) ||
    (searchParams.has("from") && searchParams.get("from") !== view.from) ||
    (searchParams.has("to") && searchParams.get("to") !== view.to) ||
    (searchParams.has("q") && searchParams.get("q") !== view.q)
  ) {
    throw redirect(fleetBookingsPath(view), { headers: NO_STORE });
  }

  const [bookingsResponse, overviewResponse] = await Promise.all([
    getFleetBookings({ request, searchParams: toApiBookingsSearchParams(view) }),
    getFleetDashboardOverview({ request }).catch((error: unknown) => {
      if (error instanceof Response) {
        throw error;
      }
      if (
        error instanceof ApiRequestError &&
        (error.kind === "aborted" ||
          error.status === HTTP_STATUS.UNAUTHORIZED ||
          error.status === HTTP_STATUS.FORBIDDEN)
      ) {
        throw error;
      }
      return null;
    }),
  ]);
  const totalPages = Math.max(1, bookingsResponse.data.meta.totalPages);

  if (view.page > totalPages) {
    throw redirect(fleetBookingsPath({ ...view, page: totalPages }), { headers: NO_STORE });
  }

  return {
    bookings: bookingsResponse.data.items,
    summary: overviewResponse
      ? {
          totalBookings: overviewResponse.data.totalBookings,
          completedBookings: overviewResponse.data.completedBookings,
          cancelledBookings: overviewResponse.data.cancelledBookings,
        }
      : null,
    total: bookingsResponse.data.meta.total,
    totalPages,
    view,
  };
}

export default function FleetOwnerBookingsRoute({ loaderData }: Route.ComponentProps) {
  return <FleetBookingsPage {...loaderData} />;
}

export function ErrorBoundary() {
  const revalidator = useRevalidator();

  return (
    <div
      role="alert"
      className="mx-auto flex min-h-80 max-w-lg flex-col items-center justify-center text-center"
    >
      <h2 className="text-xl font-semibold">Unable to load bookings</h2>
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
