import { type FleetBookingStatus, fleetBookingStatusSchema } from "~/api/fleet/bookings/schema";
import {
  parseFleetDateRange,
  parseFleetPage,
  toLagosDayEndIso,
  toLagosDayStartIso,
  truncateFleetSearchQuery,
} from "../fleet-list-url";

export const BOOKING_PAGE_SIZE = 20;

export type FleetBookingsView = {
  readonly q: string;
  readonly status: FleetBookingStatus | null;
  readonly from: string | null;
  readonly to: string | null;
  readonly page: number;
};

export function parseFleetBookingsView(searchParams: URLSearchParams): FleetBookingsView {
  const q = truncateFleetSearchQuery(searchParams.get("q") ?? "");
  const parsedStatus = fleetBookingStatusSchema.safeParse(searchParams.get("status"));
  const { from, to } = parseFleetDateRange(searchParams);

  return {
    q,
    status: parsedStatus.success ? parsedStatus.data : null,
    from,
    to,
    page: parseFleetPage(searchParams.get("page")),
  };
}

export function serializeFleetBookingsView(view: FleetBookingsView) {
  const searchParams = new URLSearchParams();
  const query = truncateFleetSearchQuery(view.q);

  if (query.length > 0) {
    searchParams.set("q", query);
  }
  if (view.status) {
    searchParams.set("status", view.status);
  }
  if (view.from) {
    searchParams.set("from", view.from);
  }
  if (view.to) {
    searchParams.set("to", view.to);
  }
  if (view.page > 1) {
    searchParams.set("page", String(view.page));
  }

  return searchParams;
}

export function fleetBookingsPath(view: FleetBookingsView) {
  const path = "/fleet-owner/bookings";
  const search = serializeFleetBookingsView(view).toString();
  return search ? `${path}?${search}` : path;
}

export function toApiBookingsSearchParams(view: FleetBookingsView) {
  const searchParams = new URLSearchParams({
    page: String(view.page),
    limit: String(BOOKING_PAGE_SIZE),
  });
  const query = truncateFleetSearchQuery(view.q).trim();

  if (query.length > 0) {
    searchParams.set("q", query);
  }
  if (view.status) {
    searchParams.set("status", view.status);
  }
  if (view.from) {
    searchParams.set("from", toLagosDayStartIso(view.from));
  }
  if (view.to) {
    searchParams.set("to", toLagosDayEndIso(view.to));
  }

  return searchParams;
}

export function hasActiveBookingFilters(view: FleetBookingsView) {
  return view.q.trim().length > 0 || view.status !== null || view.from !== null || view.to !== null;
}
