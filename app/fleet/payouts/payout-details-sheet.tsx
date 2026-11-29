import { Link } from "react-router";
import { Button } from "~/components/ui/button";
import { formatCurrency } from "~/money/currency";
import { FleetDetailList, FleetDetailRow, FleetSheet } from "../fleet-sheet";
import {
  type FleetPayoutRow,
  formatPayoutDateTime,
  formatPayoutReference,
  getPayoutDisplayAmount,
  getPayoutTransactionType,
} from "./payout";
import { PayoutStatusBadge } from "./payout-status-badge";

type PayoutDetailsSheetProps = {
  readonly onCloseAutoFocus?: (event: Event) => void;
  readonly onOpenChange: (open: boolean) => void;
  readonly payout: FleetPayoutRow | null;
};

function PayoutDetailsContent({ payout }: { readonly payout: FleetPayoutRow }) {
  const reference = formatPayoutReference(payout.payoutProviderReference);

  return (
    <div className="mt-8 flex flex-col gap-14">
      <FleetDetailList>
        <FleetDetailRow
          label="Amount"
          value={formatCurrency(getPayoutDisplayAmount(payout), payout.currency)}
          valueClassName="tabular-nums"
        />
        <FleetDetailRow
          label="Date"
          value={formatPayoutDateTime(payout.initiatedAt)}
          valueClassName="tabular-nums"
        />
        <FleetDetailRow
          label="Transaction reference"
          value={<span title={payout.payoutProviderReference ?? undefined}>{reference}</span>}
        />
        <FleetDetailRow label="Transaction type" value={getPayoutTransactionType()} />
        <FleetDetailRow
          label="Transaction status"
          value={<PayoutStatusBadge status={payout.status} />}
        />
      </FleetDetailList>

      {payout.bookingId ? (
        <Button asChild className="h-12 w-full rounded-md">
          <Link to={`/fleet-owner/bookings/${payout.bookingId}`}>View booking</Link>
        </Button>
      ) : null}
    </div>
  );
}

export function PayoutDetailsSheet({
  onCloseAutoFocus,
  onOpenChange,
  payout,
}: PayoutDetailsSheetProps) {
  return (
    <FleetSheet
      open={payout !== null}
      onOpenChange={onOpenChange}
      onCloseAutoFocus={onCloseAutoFocus}
      title="Transaction details"
      description="Review payout amount, date, reference, transaction type, and status."
    >
      {payout ? <PayoutDetailsContent key={payout.id} payout={payout} /> : null}
    </FleetSheet>
  );
}
