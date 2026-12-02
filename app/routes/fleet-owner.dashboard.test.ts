import { RouterContextProvider } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fleetOwnerContext } from "~/fleet/fleet-owner-context";

const dashboardMocks = vi.hoisted(() => ({
  getFleetCars: vi.fn(),
  getFleetDashboardOverview: vi.fn(),
  getFleetOwnerChauffeurs: vi.fn(),
  getFleetPayoutSummary: vi.fn(),
  getFleetPayouts: vi.fn(),
}));

vi.mock("~/api/fleet/dashboard/dashboard.server", () => ({
  getFleetDashboardOverview: dashboardMocks.getFleetDashboardOverview,
  getFleetPayoutSummary: dashboardMocks.getFleetPayoutSummary,
  getFleetPayouts: dashboardMocks.getFleetPayouts,
}));

vi.mock("~/api/fleet/cars/cars.server", () => ({
  getFleetCars: dashboardMocks.getFleetCars,
}));

vi.mock("~/api/chauffeurs/fleet-owner-chauffeurs.server", () => ({
  getFleetOwnerChauffeurs: dashboardMocks.getFleetOwnerChauffeurs,
}));

import { loader, shouldRevalidate } from "./fleet-owner.dashboard";

function createContext(isOwnerDriver = false) {
  const context = new RouterContextProvider();
  context.set(fleetOwnerContext, {
    user: {
      id: "owner-1",
      email: "lydia@example.com",
      name: "Lydia Onyeogaziri",
      roles: ["fleetOwner"],
    },
    onboarding: {
      status: "VERIFIED",
      accountType: "BUSINESS",
      isOwnerDriver,
      emailVerified: true,
      phone: { number: "+2348012345678", verified: true },
      identity: {
        status: "SUCCEEDED",
        legalName: "Lydia Onyeogaziri",
        businessName: "Lydia Fleet Ltd",
      },
      bank: {
        bankName: "GTBank",
        accountName: "Lydia Fleet Ltd",
        accountNumber: "0123454821",
        verified: true,
      },
      documents: { driversLicense: null, lasdri: null },
      requiredActions: [],
      steps: {
        contact: "VERIFIED",
        identity: "VERIFIED",
        payout: "VERIFIED",
        driving: "SKIPPED",
        submission: "VERIFIED",
      },
      nextAction: "COMPLETE",
    },
  });
  return context;
}

const emptyStatus = { count: 0, amountToPay: 0, amountPaid: 0 };

describe("fleet-owner.dashboard route", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    dashboardMocks.getFleetDashboardOverview.mockResolvedValue({
      data: {
        totalBookings: 120,
        completedBookings: 100,
        activeBookings: 5,
        cancelledBookings: 15,
        carsCount: 3,
        ownerDriverTrips: 0,
        chauffeurTrips: 100,
        totalEarnings: 4_870_000,
        pendingPayoutAmount: 4_560_432,
      },
    });
    dashboardMocks.getFleetPayoutSummary.mockResolvedValue({
      data: {
        totalPaidOut: 4_870_000,
        pendingPayouts: 4_560_432,
        failedPayouts: 0,
        lastPayoutAt: "2026-11-28T10:00:00.000Z",
        statusBreakdown: {
          PENDING_APPROVAL: { count: 1, amountToPay: 1_000_000, amountPaid: 0 },
          PENDING_DISBURSEMENT: { count: 2, amountToPay: 3_560_432, amountPaid: 0 },
          PROCESSING: emptyStatus,
          PAID_OUT: { count: 12, amountToPay: 4_870_000, amountPaid: 4_870_000 },
          FAILED: emptyStatus,
          REVERSED: emptyStatus,
        },
      },
    });
    dashboardMocks.getFleetCars.mockResolvedValue({
      data: [
        { id: "c1", status: "AVAILABLE" },
        { id: "c2", status: "BOOKED" },
        { id: "c3", status: "MAINTENANCE" },
        { id: "c4", status: "IN_MAINTENANCE" },
      ],
    });
    dashboardMocks.getFleetPayouts.mockResolvedValue({
      data: {
        page: 1,
        limit: 1,
        total: 12,
        items: [
          {
            id: "018f47a2-7b3c-7d4e-8f90-1234567894f3",
            amountToPay: 250_000,
            amountPaid: 241_000,
            currency: "NGN",
            status: "PAID_OUT",
            payoutProviderReference: "ref-1",
            initiatedAt: "2026-11-28T09:00:00.000Z",
            processedAt: "2026-11-28T09:30:00.000Z",
            completedAt: "2026-11-28T10:00:00.000Z",
            notes: null,
            bookingId: null,
            extensionId: null,
          },
        ],
      },
    });
    dashboardMocks.getFleetOwnerChauffeurs
      .mockResolvedValueOnce({ data: { items: [], meta: { total: 15 } } })
      .mockResolvedValueOnce({ data: { items: [], meta: { total: 4 } } });
  });

  it("loads overview, payout summary, maintenance count, and chauffeur counts in parallel", async () => {
    const result = await loader({
      context: createContext(false),
      params: {},
      request: new Request("https://tripdly.com/fleet-owner"),
      url: new URL("https://tripdly.com/fleet-owner"),
      pattern: "/fleet-owner",
    });

    expect(result).toEqual({
      isOwnerDriver: false,
      overview: {
        totalBookings: 120,
        completedBookings: 100,
        activeBookings: 5,
        carsCount: 4,
        totalEarnings: 4_870_000,
        maintenanceCarsCount: 2,
        chauffeursCount: 15,
        pendingChauffeurInvites: 4,
      },
      payoutSummary: {
        pendingPayouts: 4_560_432,
        pendingPayoutCount: 3,
        lastPayoutAmount: 241_000,
        lastPayoutAt: "2026-11-28T10:00:00.000Z",
        totalPaidOut: 4_870_000,
        bankAccountLabel: "GTBank ****4821",
      },
    });
    expect(dashboardMocks.getFleetOwnerChauffeurs).toHaveBeenCalledTimes(2);
  });

  it("skips chauffeur queries for owner-driver accounts", async () => {
    const result = await loader({
      context: createContext(true),
      params: {},
      request: new Request("https://tripdly.com/fleet-owner"),
      url: new URL("https://tripdly.com/fleet-owner"),
      pattern: "/fleet-owner",
    });

    expect(result.isOwnerDriver).toBe(true);
    expect(result.overview.chauffeursCount).toBeNull();
    expect(result.overview.pendingChauffeurInvites).toBeNull();
    expect(dashboardMocks.getFleetOwnerChauffeurs).not.toHaveBeenCalled();
  });

  it("degrades gracefully when supplementary requests fail", async () => {
    dashboardMocks.getFleetCars.mockRejectedValueOnce(new Error("boom"));
    dashboardMocks.getFleetPayouts.mockRejectedValueOnce(new Error("boom"));
    dashboardMocks.getFleetOwnerChauffeurs.mockReset();
    dashboardMocks.getFleetOwnerChauffeurs.mockRejectedValue(new Error("boom"));

    const result = await loader({
      context: createContext(false),
      params: {},
      request: new Request("https://tripdly.com/fleet-owner"),
      url: new URL("https://tripdly.com/fleet-owner"),
      pattern: "/fleet-owner",
    });

    expect(result.overview.carsCount).toBe(3);
    expect(result.overview.maintenanceCarsCount).toBeNull();
    expect(result.overview.chauffeursCount).toBeNull();
    expect(result.overview.pendingChauffeurInvites).toBeNull();
    expect(result.payoutSummary.lastPayoutAmount).toBeNull();
  });

  it("skips revalidation when only the dashboard range search param changes", () => {
    expect(
      shouldRevalidate({
        currentUrl: new URL("https://tripdly.com/fleet-owner"),
        nextUrl: new URL("https://tripdly.com/fleet-owner?range=7d"),
        defaultShouldRevalidate: true,
        currentParams: {},
        nextParams: {},
      }),
    ).toBe(false);
  });
});
