import { useCallback, useRef, useState } from "react";
import { useNavigation, useSearchParams } from "react-router";
import type { FleetBooking } from "~/api/fleet/bookings/schema";
import { FleetEmptyCard } from "../fleet-empty-card";
import { truncateFleetSearchQuery } from "../fleet-list-url";
import type { FleetBookingSummaryView } from "./booking";
import { BookingDetailsSheet } from "./booking-details-sheet";
import { BookingSummaryCards } from "./booking-summary-cards";
import { BookingsTable } from "./bookings-table";
import {
  type FleetBookingsView,
  hasActiveBookingFilters,
  serializeFleetBookingsView,
} from "./bookings-url";

type FleetBookingsPageProps = {
  readonly bookings: FleetBooking[];
  readonly summary: FleetBookingSummaryView | null;
  readonly total: number;
  readonly totalPages: number;
  readonly view: FleetBookingsView;
};

export function FleetBookingsPage({
  bookings,
  summary,
  total,
  totalPages,
  view,
}: FleetBookingsPageProps) {
  const [, setSearchParams] = useSearchParams();
  const navigation = useNavigation();
  const [selectedBookingId, setSelectedBookingId] = useState<string | null>(null);
  const [searchDraft, setSearchDraft] = useState<string | null>(null);
  const detailsTriggerRef = useRef<HTMLElement | null>(null);

  if (searchDraft !== null && searchDraft === view.q) {
    setSearchDraft(null);
  }

  const activeView = searchDraft === null ? view : { ...view, q: searchDraft };
  const isPending = navigation.state !== "idle";
  const hasAnyFilter = hasActiveBookingFilters(activeView);
  const selectedBooking =
    selectedBookingId === null
      ? null
      : (bookings.find((booking) => booking.id === selectedBookingId) ?? null);

  const updateView = (nextView: FleetBookingsView) => {
    const nextQuery = truncateFleetSearchQuery(nextView.q);
    setSearchDraft(nextQuery === view.q ? null : nextQuery);
    setSearchParams(serializeFleetBookingsView(nextView), {
      replace: true,
      preventScrollReset: true,
    });
  };

  const handleSelectBooking = useCallback((booking: FleetBooking, trigger: HTMLElement) => {
    detailsTriggerRef.current = trigger;
    setSelectedBookingId(booking.id);
  }, []);

  const clearFilters = () => {
    updateView({
      q: "",
      status: null,
      from: null,
      to: null,
      page: 1,
    });
  };

  return (
    <section aria-labelledby="fleet-bookings-heading" aria-busy={isPending} className="space-y-6">
      <div>
        <h2
          id="fleet-bookings-heading"
          className="text-2xl leading-8 font-semibold tracking-tight text-foreground md:text-[30px] md:leading-none"
        >
          Bookings
        </h2>
        <p className="mt-0.5 text-sm leading-5 text-muted-foreground">
          Review trips and assign chauffeurs to confirmed bookings.
        </p>
      </div>

      <BookingSummaryCards summary={summary} />

      {total > 0 || hasAnyFilter ? (
        <BookingsTable
          bookings={bookings}
          hasAnyFilter={hasAnyFilter}
          onClearFilters={clearFilters}
          onSelectBooking={handleSelectBooking}
          onUpdateView={updateView}
          total={total}
          totalPages={totalPages}
          view={activeView}
        />
      ) : (
        <div className="space-y-4">
          <div>
            <h3 className="text-lg leading-6 font-semibold text-foreground">Recent bookings</h3>
            <p className="mt-0.5 text-sm leading-5 text-muted-foreground">
              Track and manage trips across your fleet.
            </p>
          </div>
          <FleetEmptyCard title="Nothing to see yet" description="Your bookings will appear here" />
        </div>
      )}

      <BookingDetailsSheet
        booking={selectedBooking}
        onCloseAutoFocus={(event) => {
          if (detailsTriggerRef.current?.isConnected) {
            event.preventDefault();
            detailsTriggerRef.current.focus();
          }
        }}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedBookingId(null);
          }
        }}
      />
    </section>
  );
}
