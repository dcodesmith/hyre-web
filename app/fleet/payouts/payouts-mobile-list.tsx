import { EllipsisVerticalIcon } from "lucide-react";
import { Button } from "~/components/ui/button";
import { Card, CardContent } from "~/components/ui/card";
import { Field, FieldLabel } from "~/components/ui/field";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { formatCurrency } from "~/money/currency";
import {
  FleetDateRangeFilter,
  FleetMobileFilterSheet,
  FleetPaginationFooter,
  FleetStatusFilter,
} from "../fleet-table-controls";
import {
  type FleetPayoutRow,
  formatPayoutDateTime,
  formatPayoutReference,
  getPayoutDisplayAmount,
} from "./payout";
import { PAYOUT_STATUS_OPTIONS, PayoutStatusBadge } from "./payout-status-badge";
import { type FleetPayoutsView, MAX_PAYOUT_SEARCH_LENGTH, PAYOUT_PAGE_SIZE } from "./payouts-url";

type PayoutsMobileListProps = {
  readonly activeSheetFilterCount: number;
  readonly canNext: boolean;
  readonly canPrevious: boolean;
  readonly hasAnyFilter: boolean;
  readonly onClearFilters: () => void;
  readonly onNext: () => void;
  readonly onPrevious: () => void;
  readonly onSearchChange: (value: string) => void;
  readonly onSelectPayout: (payout: FleetPayoutRow, trigger: HTMLElement) => void;
  readonly onUpdateView: (nextView: FleetPayoutsView) => void;
  readonly payouts: readonly FleetPayoutRow[];
  readonly searchValue: string;
  readonly total: number;
  readonly view: FleetPayoutsView;
};

export function PayoutsMobileList({
  activeSheetFilterCount,
  canNext,
  canPrevious,
  hasAnyFilter,
  onClearFilters,
  onNext,
  onPrevious,
  onSearchChange,
  onSelectPayout,
  onUpdateView,
  payouts,
  searchValue,
  total,
  view,
}: PayoutsMobileListProps) {
  return (
    <div className="space-y-4 md:hidden">
      <div>
        <h3 className="text-lg leading-6 font-semibold text-foreground">Recent transactions</h3>
        <p className="mt-0.5 text-sm leading-5 text-muted-foreground">
          Transactions initiated in the last 30 days.
        </p>
      </div>

      <div className="flex items-center gap-2">
        <div className="flex-1">
          <Label htmlFor="mobile-payouts-search" className="sr-only">
            Search transactions
          </Label>
          <Input
            id="mobile-payouts-search"
            type="search"
            maxLength={MAX_PAYOUT_SEARCH_LENGTH}
            value={searchValue}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder="Search..."
            className="h-10 rounded-sm px-3"
          />
        </div>

        <FleetMobileFilterSheet
          activeFilterCount={activeSheetFilterCount}
          ariaLabel="Filter transactions"
          title="Filter transactions"
          description="Filter payout transactions by status or date range."
          onClear={() => onUpdateView({ ...view, status: null, from: null, to: null, page: 1 })}
        >
          <Field>
            <FieldLabel>Status</FieldLabel>
            <FleetStatusFilter
              options={PAYOUT_STATUS_OPTIONS}
              status={view.status}
              onChange={(status) => onUpdateView({ ...view, status, page: 1 })}
            />
          </Field>
          <FleetDateRangeFilter
            inline
            from={view.from}
            to={view.to}
            onSelectRange={(from, to) => onUpdateView({ ...view, from, to, page: 1 })}
          />
        </FleetMobileFilterSheet>
      </div>

      {payouts.length > 0 ? (
        <ul className="-mx-4 divide-y divide-border border-b border-border sm:-mx-6">
          {payouts.map((payout) => {
            const amountLabel = formatCurrency(getPayoutDisplayAmount(payout), payout.currency);
            const reference = formatPayoutReference(payout.payoutProviderReference);

            return (
              <li
                key={payout.id}
                className="flex items-start justify-between gap-3 bg-background px-4 py-3 sm:px-6"
              >
                <div className="min-w-0 space-y-0.5">
                  <p className="text-sm leading-5 font-semibold tabular-nums text-foreground">
                    {amountLabel}
                  </p>
                  <p className="text-xs leading-4 tabular-nums text-muted-foreground">
                    {formatPayoutDateTime(payout.initiatedAt)}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <PayoutStatusBadge status={payout.status} />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    className="-mr-1.5"
                    aria-label={`View details for transaction ${reference}`}
                    onClick={(event) => onSelectPayout(payout, event.currentTarget)}
                  >
                    <EllipsisVerticalIcon className="size-4" aria-hidden="true" />
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <Card className="rounded-lg py-0">
          <CardContent className="flex flex-col items-center gap-3 px-4 py-10 text-center">
            <p className="text-sm text-muted-foreground">No transactions match your filters.</p>
            {hasAnyFilter ? (
              <Button type="button" variant="outline" size="sm" onClick={onClearFilters}>
                Clear filters
              </Button>
            ) : null}
          </CardContent>
        </Card>
      )}

      <FleetPaginationFooter
        canNext={canNext}
        canPrevious={canPrevious}
        onNext={onNext}
        onPrevious={onPrevious}
        pageIndex={view.page - 1}
        pageSize={PAYOUT_PAGE_SIZE}
        rowCount={payouts.length}
        totalCount={total}
      />
    </div>
  );
}
