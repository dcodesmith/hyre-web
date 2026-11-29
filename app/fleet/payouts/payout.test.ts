import { describe, expect, it } from "vitest";
import {
  formatPayoutDateTime,
  formatPayoutReference,
  getPayoutDisplayAmount,
  getPayoutTransactionType,
} from "./payout";

describe("payout helpers", () => {
  it("formats payout timestamps in Lagos time", () => {
    expect(formatPayoutDateTime("2026-11-20T21:00:00.000Z")).toBe("20 Nov 2026, 10:00PM");
    expect(formatPayoutDateTime("2026-08-01T10:00:00.000Z")).toBe("1 Aug 2026, 11:00AM");
    expect(formatPayoutDateTime(null)).toBe("—");
  });

  it("picks amountPaid for completed payouts and amountToPay otherwise", () => {
    expect(
      getPayoutDisplayAmount({ status: "PAID_OUT", amountToPay: 50_000, amountPaid: 49_500 }),
    ).toBe(49_500);
    expect(getPayoutDisplayAmount({ status: "PAID_OUT", amountToPay: 50_000, amountPaid: 0 })).toBe(
      50_000,
    );
    expect(
      getPayoutDisplayAmount({ status: "PROCESSING", amountToPay: 41_000, amountPaid: 0 }),
    ).toBe(41_000);
    expect(getPayoutDisplayAmount({ status: "FAILED", amountToPay: 25_000, amountPaid: 0 })).toBe(
      25_000,
    );
  });

  it("formats provider references and transaction type", () => {
    expect(formatPayoutReference("FDG4RUUQU78919")).toBe("FDG4RUUQU78919");
    expect(formatPayoutReference("  ")).toBe("—");
    expect(formatPayoutReference(null)).toBe("—");
    expect(getPayoutTransactionType()).toBe("Bank transfer");
  });
});
