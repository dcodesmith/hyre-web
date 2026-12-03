import { RouterContextProvider } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { getFleetBookings, getFleetDashboardOverview } = vi.hoisted(() => ({
  getFleetBookings: vi.fn(),
  getFleetDashboardOverview: vi.fn(),
}));

vi.mock("cloudflare:workers", () => ({
  env: { API_ORIGIN: "https://api.invalid" },
}));

vi.mock("~/api/fleet/bookings/bookings.server", () => ({
  getFleetBookings,
}));

vi.mock("~/api/fleet/dashboard/dashboard.server", () => ({
  getFleetDashboardOverview,
}));

import { ApiRequestError } from "~/api/api.server";
import { HTTP_STATUS } from "~/api/http-status";
import type { Route } from "./+types/fleet-owner.bookings";
import { headers, loader } from "./fleet-owner.bookings";

const PATH = "/fleet-owner/bookings";
const booking = {
  id: "018f47a2-7b3c-7d4e-8f90-123456789401",
  bookingReference: "TD-1001",
};

const overview = {
  totalBookings: 24,
  completedBookings: 19,
  activeBookings: 3,
  cancelledBookings: 2,
  carsCount: 4,
  ownerDriverTrips: 2,
  chauffeurTrips: 17,
  totalEarnings: 1200000,
  pendingPayoutAmount: 150000,
};

function list(page: number, totalPages: number, items = page > totalPages ? [] : [booking]) {
  return {
    items,
    meta: { page, limit: 20, total: totalPages === 0 ? 0 : 21, totalPages },
  };
}

function loaderArgs(url: string): { args: Route.LoaderArgs; request: Request } {
  const request = new Request(url);
  return {
    request,
    args: {
      request,
      url: new URL(request.url),
      pattern: PATH,
      params: {},
      context: new RouterContextProvider(),
    },
  };
}

function expectRedirect(result: unknown, location: string) {
  expect(result).toBeInstanceOf(Response);
  if (!(result instanceof Response)) {
    throw new Error("Expected a redirect response");
  }
  expect(result.status).toBe(302);
  expect(result.headers.get("location")).toBe(location);
  expect(result.headers.get("cache-control")).toBe("private, no-store");
}

describe("fleet-owner bookings route", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getFleetBookings.mockResolvedValue({ data: list(1, 1) });
    getFleetDashboardOverview.mockResolvedValue({ data: overview });
  });

  it("returns private no-store headers from the route", () => {
    expect(headers()).toEqual({ "Cache-Control": "private, no-store" });
  });

  it("loads the requested page, filters, and overview summary in parallel", async () => {
    getFleetBookings.mockResolvedValueOnce({ data: list(2, 3) });
    const { args, request } = loaderArgs(
      `https://tripdly.com${PATH}?q=Toyota&status=CONFIRMED&from=2026-11-01&to=2026-11-30&page=2`,
    );

    await expect(loader(args)).resolves.toEqual({
      bookings: [booking],
      summary: {
        totalBookings: 24,
        completedBookings: 19,
        cancelledBookings: 2,
      },
      total: 21,
      totalPages: 3,
      view: {
        q: "Toyota",
        status: "CONFIRMED",
        from: "2026-11-01",
        to: "2026-11-30",
        page: 2,
      },
    });
    expect(getFleetBookings).toHaveBeenCalledWith({
      request,
      searchParams: new URLSearchParams({
        page: "2",
        limit: "20",
        q: "Toyota",
        status: "CONFIRMED",
        from: "2026-11-01T00:00:00+01:00",
        to: "2026-11-30T23:59:59.999+01:00",
      }),
    });
    expect(getFleetDashboardOverview).toHaveBeenCalledWith({ request });
  });

  it("canonicalizes invalid filter params with a redirect", async () => {
    const result = await loader(
      loaderArgs(`https://tripdly.com${PATH}?status=BOGUS&from=bad-date`).args,
    ).catch((error: unknown) => error);

    expectRedirect(result, PATH);
    expect(getFleetBookings).not.toHaveBeenCalled();
  });

  it("falls back to page 1 when the page query is not a positive integer", async () => {
    for (const page of ["abc", "0", "-2", "1.5"]) {
      getFleetBookings.mockClear();
      const { args, request } = loaderArgs(`https://tripdly.com${PATH}?page=${page}`);

      await expect(loader(args)).resolves.toMatchObject({
        totalPages: 1,
        view: { page: 1 },
      });
      expect(getFleetBookings).toHaveBeenCalledWith({
        request,
        searchParams: new URLSearchParams({ page: "1", limit: "20" }),
      });
    }
  });

  it("redirects an out-of-range page to the last available page while preserving filters", async () => {
    getFleetBookings.mockResolvedValueOnce({ data: list(9, 2, []) });

    const result = await loader(
      loaderArgs(`https://tripdly.com${PATH}?status=COMPLETED&page=9`).args,
    ).catch((error: unknown) => error);

    expectRedirect(result, `${PATH}?status=COMPLETED&page=2`);
  });

  it("redirects an empty result set back to the first page", async () => {
    getFleetBookings.mockResolvedValueOnce({ data: list(3, 0, []) });

    const result = await loader(loaderArgs(`https://tripdly.com${PATH}?page=3`).args).catch(
      (error: unknown) => error,
    );

    expectRedirect(result, PATH);
  });

  it("treats an empty first page as one page without redirecting", async () => {
    getFleetBookings.mockResolvedValueOnce({ data: list(1, 0, []) });

    await expect(loader(loaderArgs(`https://tripdly.com${PATH}`).args)).resolves.toEqual({
      bookings: [],
      summary: {
        totalBookings: 24,
        completedBookings: 19,
        cancelledBookings: 2,
      },
      total: 0,
      totalPages: 1,
      view: {
        q: "",
        status: null,
        from: null,
        to: null,
        page: 1,
      },
    });
  });

  it("keeps bookings available with a null summary when overview fails", async () => {
    getFleetDashboardOverview.mockRejectedValueOnce(
      new ApiRequestError("http", HTTP_STATUS.INTERNAL_SERVER_ERROR, {
        type: "INTERNAL_SERVER_ERROR",
        title: "Overview error",
        status: HTTP_STATUS.INTERNAL_SERVER_ERROR,
        detail: "overview down",
      }),
    );

    await expect(loader(loaderArgs(`https://tripdly.com${PATH}`).args)).resolves.toMatchObject({
      bookings: [booking],
      summary: null,
      total: 21,
      totalPages: 1,
    });
  });

  it.each([
    [HTTP_STATUS.UNAUTHORIZED, "http" as const],
    [HTTP_STATUS.FORBIDDEN, "http" as const],
    [HTTP_STATUS.CLIENT_CLOSED_REQUEST, "aborted" as const],
  ])("rethrows overview auth or abort error (%s)", async (status, kind) => {
    const error = new ApiRequestError(kind, status, {
      type: "OVERVIEW_ERROR",
      title: "Overview error",
      status,
      detail: "auth or abort",
    });
    getFleetDashboardOverview.mockRejectedValueOnce(error);

    await expect(loader(loaderArgs(`https://tripdly.com${PATH}`).args)).rejects.toBe(error);
  });

  it("rethrows when the bookings request itself fails", async () => {
    const error = new ApiRequestError("http", HTTP_STATUS.INTERNAL_SERVER_ERROR, {
      type: "BOOKINGS_ERROR",
      title: "Bookings error",
      status: HTTP_STATUS.INTERNAL_SERVER_ERROR,
      detail: "bookings down",
    });
    getFleetBookings.mockRejectedValueOnce(error);

    await expect(loader(loaderArgs(`https://tripdly.com${PATH}`).args)).rejects.toBe(error);
  });
});
