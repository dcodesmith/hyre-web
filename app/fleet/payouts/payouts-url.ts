import { type PayoutStatus, payoutStatusSchema } from "~/api/fleet/dashboard/schema";
import {
  MAX_FLEET_SEARCH_LENGTH,
  parseFleetDateRange,
  parseFleetPage,
  toLagosDayEndIso,
  toLagosDayStartIso,
  truncateFleetSearchQuery,
} from "../fleet-list-url";

export const PAYOUT_PAGE_SIZE = 20;
export const MAX_PAYOUT_SEARCH_LENGTH = MAX_FLEET_SEARCH_LENGTH;

export type FleetPayoutsView = {
  readonly q: string;
  readonly status: PayoutStatus | null;
  readonly from: string | null;
  readonly to: string | null;
  readonly page: number;
};

export function parseFleetPayoutsView(searchParams: URLSearchParams): FleetPayoutsView {
  const q = truncateFleetSearchQuery(searchParams.get("q") ?? "");
  const parsedStatus = payoutStatusSchema.safeParse(searchParams.get("status"));
  const { from, to } = parseFleetDateRange(searchParams);

  return {
    q,
    status: parsedStatus.success ? parsedStatus.data : null,
    from,
    to,
    page: parseFleetPage(searchParams.get("page")),
  };
}

export function serializeFleetPayoutsView(view: FleetPayoutsView) {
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

export function fleetPayoutsPath(view: FleetPayoutsView) {
  const path = "/fleet-owner/payout-transactions";
  const search = serializeFleetPayoutsView(view).toString();
  return search ? `${path}?${search}` : path;
}

export function toApiPayoutSearchParams(view: FleetPayoutsView) {
  const searchParams = new URLSearchParams({
    page: String(view.page),
    limit: String(PAYOUT_PAGE_SIZE),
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

export function hasActivePayoutFilters(view: FleetPayoutsView) {
  return view.q.trim().length > 0 || view.status !== null || view.from !== null || view.to !== null;
}
