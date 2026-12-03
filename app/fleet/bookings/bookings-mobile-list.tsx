import { EllipsisVerticalIcon } from "lucide-react";
import type { FleetBooking } from "~/api/fleet/bookings/schema";
import { Button } from "~/components/ui/button";
import { Card, CardContent } from "~/components/ui/card";
import { Field, FieldLabel } from "~/components/ui/field";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { MAX_SEARCH_QUERY_LENGTH } from "../fleet-list-url";
import {
  FleetDateRangeFilter,
  FleetMobileFilterSheet,
  FleetPaginationFooter,
  FleetStatusFilter,
} from "../fleet-table-controls";
import { formatBookingAmount, formatBookingCarTitle, formatBookingTypeLabel } from "./booking";
import { BOOKING_STATUS_OPTIONS, BookingStatusBadge } from "./booking-status-badge";
import { BOOKING_PAGE_SIZE, type FleetBookingsView } from "./bookings-url";

type BookingsMobileListProps = {
  readonly activeSheetFilterCount: number;
  readonly bookings: readonly FleetBooking[];
  readonly canNext: boolean;
  readonly canPrevious: boolean;
  readonly hasAnyFilter: boolean;
  readonly onClearFilters: () => void;
  readonly onNext: () => void;
  readonly onPrevious: () => void;
  readonly onSelectBooking: (booking: FleetBooking, trigger: HTMLElement) => void;
  readonly onUpdateView: (nextView: FleetBookingsView) => void;
  readonly total: number;
  readonly view: FleetBookingsView;
};

export function BookingsMobileList({
  activeSheetFilterCount,
  bookings,
  canNext,
  canPrevious,
  hasAnyFilter,
  onClearFilters,
  onNext,
  onPrevious,
  onSelectBooking,
  onUpdateView,
  total,
  view,
}: BookingsMobileListProps) {
  return (
    <div className="space-y-4 md:hidden">
      <div>
        <h3 className="text-lg leading-6 font-semibold text-foreground">Recent bookings</h3>
        <p className="mt-0.5 text-sm leading-5 text-muted-foreground">
          Track and manage trips across your fleet.
        </p>
      </div>

      <div className="flex items-center gap-2">
        <div className="flex-1">
          <Label htmlFor="mobile-bookings-search" className="sr-only">
            Search bookings
          </Label>
          <Input
            id="mobile-bookings-search"
            type="search"
            maxLength={MAX_SEARCH_QUERY_LENGTH}
            value={view.q}
            onChange={(event) => onUpdateView({ ...view, q: event.target.value, page: 1 })}
            placeholder="Search..."
            className="h-10 rounded-sm px-3"
          />
        </div>

        <FleetMobileFilterSheet
          activeFilterCount={activeSheetFilterCount}
          ariaLabel="Filter bookings"
          title="Filter bookings"
          description="Filter fleet bookings by status or booking date range."
          onClear={() => onUpdateView({ ...view, status: null, from: null, to: null, page: 1 })}
        >
          <Field>
            <FieldLabel>Status</FieldLabel>
            <FleetStatusFilter
              options={BOOKING_STATUS_OPTIONS}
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

      {bookings.length > 0 ? (
        <ul className="space-y-4">
          {bookings.map((booking) => {
            const carTitle = formatBookingCarTitle(booking.car);

            return (
              <li
                key={booking.id}
                className="flex items-start justify-between gap-2 rounded-lg border border-border bg-card p-4"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="truncate text-sm leading-5 font-semibold text-foreground">
                    {carTitle}
                  </p>
                  <p className="flex flex-wrap items-center gap-x-1.5 text-xs leading-5 text-muted-foreground">
                    <span>{booking.bookingReference}</span>
                    <span aria-hidden="true">•</span>
                    <span>{formatBookingTypeLabel(booking.type)}</span>
                  </p>
                  <p className="text-sm leading-5 font-semibold tabular-nums text-foreground">
                    {formatBookingAmount(booking)}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <BookingStatusBadge status={booking.status} />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    className="-mr-1.5"
                    aria-label={`View details for booking ${booking.bookingReference}`}
                    onClick={(event) => onSelectBooking(booking, event.currentTarget)}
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
            <p className="text-sm text-muted-foreground">No bookings match your filters.</p>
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
        pageSize={BOOKING_PAGE_SIZE}
        rowCount={bookings.length}
        totalCount={total}
      />
    </div>
  );
}
