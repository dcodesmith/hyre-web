import { z } from "zod";
import {
  parseFleetDateRange,
  parseFleetPage,
  toLagosDayEndIso,
  toLagosDayStartIso,
  truncateFleetSearchQuery,
} from "../fleet-list-url";

export const CHAUFFEUR_PAGE_SIZE = 20;

export const CHAUFFEUR_LIST_STATUSES = ["ACTIVE", "INACTIVE", "INVITED", "EXPIRED"] as const;
export type ChauffeurListStatus = (typeof CHAUFFEUR_LIST_STATUSES)[number];

const chauffeurListStatusSchema = z.enum(CHAUFFEUR_LIST_STATUSES);

export type FleetChauffeursView = {
  readonly q: string;
  readonly status: ChauffeurListStatus | null;
  readonly from: string | null;
  readonly to: string | null;
  readonly page: number;
};

export function parseFleetChauffeursView(searchParams: URLSearchParams): FleetChauffeursView {
  const q = truncateFleetSearchQuery(searchParams.get("q") ?? "");
  const parsedStatus = chauffeurListStatusSchema.safeParse(searchParams.get("status"));
  const { from, to } = parseFleetDateRange(searchParams);

  return {
    q,
    status: parsedStatus.success ? parsedStatus.data : null,
    from,
    to,
    page: parseFleetPage(searchParams.get("page")),
  };
}

export function serializeFleetChauffeursView(
  view: FleetChauffeursView,
  options?: { readonly invite?: boolean },
) {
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
  if (options?.invite) {
    searchParams.set("invite", "1");
  }

  return searchParams;
}

export function fleetChauffeursPath(
  view: FleetChauffeursView,
  options?: { readonly invite?: boolean },
) {
  const path = "/fleet-owner/chauffeurs";
  const search = serializeFleetChauffeursView(view, options).toString();
  return search ? `${path}?${search}` : path;
}

export function toApiChauffeurSearchParams(view: FleetChauffeursView) {
  const searchParams = new URLSearchParams({
    page: String(view.page),
    limit: String(CHAUFFEUR_PAGE_SIZE),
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

export function hasActiveChauffeurFilters(view: FleetChauffeursView) {
  return view.q.trim().length > 0 || view.status !== null || view.from !== null || view.to !== null;
}

export function sameChauffeurView(left: FleetChauffeursView, right: FleetChauffeursView) {
  return (
    serializeFleetChauffeursView(left).toString() === serializeFleetChauffeursView(right).toString()
  );
}

export function resolveChauffeurPendingView({
  baseLoaded,
  loaded,
  navigationIdle,
  pending,
  requested,
  sawPendingNavigation,
}: {
  readonly baseLoaded: FleetChauffeursView | null;
  readonly loaded: FleetChauffeursView;
  readonly navigationIdle: boolean;
  readonly pending: FleetChauffeursView | null;
  readonly requested: FleetChauffeursView;
  readonly sawPendingNavigation: boolean;
}) {
  const requestInFlight =
    pending !== null && !navigationIdle && sameChauffeurView(pending, requested);
  const sawThisNavigation = requestInFlight || sawPendingNavigation;
  const matchesLoaded = pending !== null && sameChauffeurView(pending, loaded);
  const loadedChanged = baseLoaded !== null && !sameChauffeurView(baseLoaded, loaded);
  const settledAway =
    pending !== null && navigationIdle && (sawThisNavigation || loadedChanged) && !matchesLoaded;

  if (matchesLoaded || settledAway) {
    return { active: loaded, pending: null, sawPendingNavigation: false };
  }

  return { active: pending ?? loaded, pending, sawPendingNavigation: sawThisNavigation };
}
