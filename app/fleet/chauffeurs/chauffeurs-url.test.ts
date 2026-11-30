import { describe, expect, it } from "vitest";

import {
  fleetChauffeursPath,
  hasActiveChauffeurFilters,
  parseFleetChauffeursView,
  resolveChauffeurPendingView,
  toApiChauffeurSearchParams,
} from "./chauffeurs-url";

describe("fleet chauffeurs URL state", () => {
  it("parses search, status, date range, and page with safe defaults", () => {
    expect(
      parseFleetChauffeursView(
        new URLSearchParams("q=ada&status=ACTIVE&from=2026-11-01&to=2026-11-30&page=3"),
      ),
    ).toEqual({
      q: "ada",
      status: "ACTIVE",
      from: "2026-11-01",
      to: "2026-11-30",
      page: 3,
    });

    expect(
      parseFleetChauffeursView(new URLSearchParams("status=UNKNOWN&from=bad&page=-1")),
    ).toEqual({
      q: "",
      status: null,
      from: null,
      to: null,
      page: 1,
    });
  });

  it("serializes paths cleanly and converts date bounds to Lagos ISO timestamps for the API", () => {
    const empty = { q: "", status: null, from: null, to: null, page: 1 } as const;
    expect(fleetChauffeursPath(empty)).toBe("/fleet-owner/chauffeurs");
    expect(fleetChauffeursPath(empty, { invite: true })).toBe("/fleet-owner/chauffeurs?invite=1");
    expect(hasActiveChauffeurFilters(empty)).toBe(false);

    const filtered = {
      q: "  ada ",
      status: "INVITED",
      from: "2026-11-01",
      to: "2026-11-30",
      page: 2,
    } as const;
    expect(hasActiveChauffeurFilters(filtered)).toBe(true);
    expect(fleetChauffeursPath(filtered)).toBe(
      "/fleet-owner/chauffeurs?q=++ada+&status=INVITED&from=2026-11-01&to=2026-11-30&page=2",
    );
    expect(toApiChauffeurSearchParams(filtered).toString()).toBe(
      "page=2&limit=20&q=ada&status=INVITED&from=2026-11-01T00%3A00%3A00%2B01%3A00&to=2026-11-30T23%3A59%3A59.999%2B01%3A00",
    );
  });

  it("keeps a pending page while navigating and adopts the redirected page once it settles", () => {
    const loaded = { q: "", status: null, from: null, to: null, page: 1 } as const;
    const requested = { ...loaded, page: 9 } as const;

    expect(
      resolveChauffeurPendingView({
        baseLoaded: loaded,
        loaded,
        navigationIdle: true,
        pending: requested,
        requested: loaded,
        sawPendingNavigation: false,
      }),
    ).toMatchObject({ active: requested, pending: requested, sawPendingNavigation: false });

    const inFlight = resolveChauffeurPendingView({
      baseLoaded: loaded,
      loaded,
      navigationIdle: false,
      pending: requested,
      requested,
      sawPendingNavigation: false,
    });
    expect(inFlight).toMatchObject({
      active: requested,
      pending: requested,
      sawPendingNavigation: true,
    });

    const redirected = { ...loaded, page: 2 } as const;
    expect(
      resolveChauffeurPendingView({
        baseLoaded: loaded,
        loaded: redirected,
        navigationIdle: true,
        pending: requested,
        requested: redirected,
        sawPendingNavigation: inFlight.sawPendingNavigation,
      }),
    ).toEqual({ active: redirected, pending: null, sawPendingNavigation: false });

    // Also adopts a redirected view if React batches away the intermediate loading render.
    expect(
      resolveChauffeurPendingView({
        baseLoaded: loaded,
        loaded: redirected,
        navigationIdle: true,
        pending: requested,
        requested: redirected,
        sawPendingNavigation: false,
      }),
    ).toEqual({ active: redirected, pending: null, sawPendingNavigation: false });
  });
});
