import { useCallback, useRef, useState } from "react";
import { useNavigation, useSearchParams } from "react-router";
import { FleetEmptyCard } from "../fleet-empty-card";
import type { FleetPayoutRow, FleetPayoutSummaryView } from "./payout";
import { PayoutDetailsSheet } from "./payout-details-sheet";
import { PayoutSummaryCards } from "./payout-summary-cards";
import { PayoutsTable } from "./payouts-table";
import {
  type FleetPayoutsView,
  hasActivePayoutFilters,
  serializeFleetPayoutsView,
} from "./payouts-url";

type FleetPayoutsPageProps = {
  readonly payouts: FleetPayoutRow[];
  readonly summary: FleetPayoutSummaryView;
  readonly total: number;
  readonly view: FleetPayoutsView;
};

export function FleetPayoutsPage({ payouts, summary, total, view }: FleetPayoutsPageProps) {
  const [, setSearchParams] = useSearchParams();
  const navigation = useNavigation();
  const [selectedPayoutId, setSelectedPayoutId] = useState<string | null>(null);
  const [searchValue, setSearchValue] = useState(view.q);
  const [syncedQuery, setSyncedQuery] = useState(view.q);
  const detailsTriggerRef = useRef<HTMLElement | null>(null);

  if (syncedQuery !== view.q) {
    setSyncedQuery(view.q);
    setSearchValue(view.q);
  }

  const isPending = navigation.state !== "idle";
  const hasAnyFilter = hasActivePayoutFilters(view);
  const selectedPayout =
    selectedPayoutId === null
      ? null
      : (payouts.find((payout) => payout.id === selectedPayoutId) ?? null);

  const updateView = (nextView: FleetPayoutsView) => {
    setSearchParams(serializeFleetPayoutsView(nextView), {
      replace: true,
      preventScrollReset: true,
    });
  };

  const handleSearchChange = (value: string) => {
    setSearchValue(value);
    updateView({ ...view, q: value, page: 1 });
  };

  const handleSelectPayout = useCallback((payout: FleetPayoutRow, trigger: HTMLElement) => {
    detailsTriggerRef.current = trigger;
    setSelectedPayoutId(payout.id);
  }, []);

  const clearFilters = () => {
    setSearchValue("");
    updateView({
      q: "",
      status: null,
      from: null,
      to: null,
      page: 1,
    });
  };

  return (
    <section aria-labelledby="payouts-heading" aria-busy={isPending} className="space-y-6">
      <div>
        <h2
          id="payouts-heading"
          className="text-2xl leading-8 font-semibold tracking-tight text-foreground md:text-[30px] md:leading-none"
        >
          Payout Transactions
        </h2>
        <p className="mt-0.5 text-sm leading-5 text-muted-foreground">
          Track recent disbursements and payout status.
        </p>
      </div>

      <PayoutSummaryCards summary={summary} />

      {total > 0 || hasAnyFilter ? (
        <PayoutsTable
          hasAnyFilter={hasAnyFilter}
          onClearFilters={clearFilters}
          onSearchChange={handleSearchChange}
          onSelectPayout={handleSelectPayout}
          onUpdateView={updateView}
          payouts={payouts}
          searchValue={searchValue}
          total={total}
          view={view}
        />
      ) : (
        <div className="space-y-4">
          <div>
            <h3 className="text-lg leading-6 font-semibold text-foreground">Recent transactions</h3>
            <p className="mt-0.5 text-sm leading-5 text-muted-foreground">
              Transactions initiated in the last 30 days.
            </p>
          </div>
          <FleetEmptyCard
            title="Nothing to see yet"
            description="Your transactions will appear here"
          />
        </div>
      )}

      <PayoutDetailsSheet
        payout={selectedPayout}
        onCloseAutoFocus={(event) => {
          if (detailsTriggerRef.current?.isConnected) {
            event.preventDefault();
            detailsTriggerRef.current.focus();
          }
        }}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedPayoutId(null);
          }
        }}
      />
    </section>
  );
}
