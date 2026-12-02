import { type ColumnDef, tableFeatures, useTable } from "@tanstack/react-table";
import { CarIcon, EllipsisIcon, RotateCcwIcon } from "lucide-react";
import { useMemo } from "react";
import type { FleetBooking } from "~/api/fleet/bookings/schema";
import { Button } from "~/components/ui/button";
import { Card, CardContent } from "~/components/ui/card";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "~/components/ui/table";
import { MAX_SEARCH_QUERY_LENGTH } from "../fleet-list-url";
import {
  FleetDateRangeFilter,
  FleetPaginationFooter,
  FleetStatusFilter,
} from "../fleet-table-controls";
import {
  formatBookingAmount,
  formatBookingCarTitle,
  formatBookingChauffeur,
  formatBookingDateTime,
  formatBookingTypeLabel,
} from "./booking";
import { BOOKING_STATUS_OPTIONS, BookingStatusBadge } from "./booking-status-badge";
import { BookingsMobileList } from "./bookings-mobile-list";
import { BOOKING_PAGE_SIZE, type FleetBookingsView } from "./bookings-url";

const bookingsTableFeatures = tableFeatures({});

type BookingsTableFeatures = typeof bookingsTableFeatures;

type BookingsTableProps = {
  readonly bookings: FleetBooking[];
  readonly hasAnyFilter: boolean;
  readonly onClearFilters: () => void;
  readonly onSelectBooking: (booking: FleetBooking, trigger: HTMLElement) => void;
  readonly onUpdateView: (nextView: FleetBookingsView) => void;
  readonly total: number;
  readonly totalPages: number;
  readonly view: FleetBookingsView;
};

export function BookingsTable({
  bookings,
  hasAnyFilter,
  onClearFilters,
  onSelectBooking,
  onUpdateView,
  total,
  totalPages,
  view,
}: BookingsTableProps) {
  const columns = useMemo<ColumnDef<BookingsTableFeatures, FleetBooking>[]>(
    () => [
      {
        id: "car",
        header: "Car & Booking ref.",
        cell: ({ row }) => {
          const booking = row.original;
          const carTitle = formatBookingCarTitle(booking.car);

          return (
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-[4px] bg-muted">
                {booking.car.image ? (
                  <img
                    src={booking.car.image}
                    alt=""
                    width={32}
                    height={32}
                    className="size-full object-cover"
                  />
                ) : (
                  <CarIcon className="size-4 text-muted-foreground" aria-hidden="true" />
                )}
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm leading-5 font-semibold text-foreground">
                  {carTitle}
                </p>
                <p className="truncate text-xs leading-4 text-muted-foreground">
                  {booking.bookingReference}
                </p>
              </div>
            </div>
          );
        },
      },
      {
        id: "amount",
        header: "Amount",
        cell: ({ row }) => (
          <span className="whitespace-nowrap tabular-nums text-foreground">
            {formatBookingAmount(row.original)}
          </span>
        ),
      },
      {
        id: "type",
        header: "Booking type",
        cell: ({ row }) => (
          <span className="whitespace-nowrap text-foreground">
            {formatBookingTypeLabel(row.original.type)}
          </span>
        ),
      },
      {
        id: "status",
        header: "Status",
        cell: ({ row }) => <BookingStatusBadge status={row.original.status} />,
      },
      {
        id: "bookingDate",
        header: "Booking date",
        cell: ({ row }) => (
          <span className="whitespace-nowrap tabular-nums text-foreground">
            {formatBookingDateTime(row.original.startDate, row.original.endDate)}
          </span>
        ),
      },
      {
        id: "chauffeur",
        header: "Chauffeur",
        cell: ({ row }) => (
          <span className="block max-w-40 truncate text-foreground">
            {formatBookingChauffeur(row.original)}
          </span>
        ),
      },
      {
        id: "actions",
        header: () => <span className="sr-only">Actions</span>,
        cell: ({ row }) => (
          <div className="flex justify-end">
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={`View details for booking ${row.original.bookingReference}`}
              onClick={(event) => onSelectBooking(row.original, event.currentTarget)}
            >
              <EllipsisIcon className="size-4" aria-hidden="true" />
            </Button>
          </div>
        ),
      },
    ],
    [onSelectBooking],
  );

  const table = useTable({
    features: bookingsTableFeatures,
    data: bookings,
    columns,
  });

  const rows = table.getRowModel().rows;
  const canPrevious = view.page > 1;
  const canNext = view.page < totalPages;
  const activeSheetFilterCount = (view.status ? 1 : 0) + (view.from || view.to ? 1 : 0);

  const handlePrevious = () => {
    if (canPrevious) {
      onUpdateView({ ...view, page: view.page - 1 });
    }
  };

  const handleNext = () => {
    if (canNext) {
      onUpdateView({ ...view, page: view.page + 1 });
    }
  };

  return (
    <>
      <BookingsMobileList
        activeSheetFilterCount={activeSheetFilterCount}
        bookings={bookings}
        canNext={canNext}
        canPrevious={canPrevious}
        hasAnyFilter={hasAnyFilter}
        onClearFilters={onClearFilters}
        onNext={handleNext}
        onPrevious={handlePrevious}
        onSelectBooking={onSelectBooking}
        onUpdateView={onUpdateView}
        total={total}
        view={view}
      />

      <Card className="hidden rounded-lg py-6 [--card-spacing:--spacing(6)] md:flex">
        <CardContent className="space-y-4">
          <div>
            <h3 className="text-lg leading-6 font-semibold text-foreground">Recent bookings</h3>
            <p className="mt-0.5 text-sm leading-5 text-muted-foreground">
              Track and manage trips across your fleet.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="w-full max-w-[320px]">
              <Label htmlFor="desktop-bookings-search" className="sr-only">
                Search bookings
              </Label>
              <Input
                id="desktop-bookings-search"
                type="search"
                maxLength={MAX_SEARCH_QUERY_LENGTH}
                value={view.q}
                onChange={(event) => onUpdateView({ ...view, q: event.target.value, page: 1 })}
                placeholder="Search..."
                className="h-10 rounded-sm px-3"
              />
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <FleetDateRangeFilter
                from={view.from}
                to={view.to}
                onSelectRange={(from, to) => onUpdateView({ ...view, from, to, page: 1 })}
              />
              <FleetStatusFilter
                options={BOOKING_STATUS_OPTIONS}
                status={view.status}
                onChange={(status) => onUpdateView({ ...view, status, page: 1 })}
              />
              {hasAnyFilter ? (
                <Button type="button" variant="ghost" size="sm" onClick={onClearFilters}>
                  Reset
                  <RotateCcwIcon className="size-3.5" aria-hidden="true" />
                </Button>
              ) : null}
            </div>
          </div>

          <div className="overflow-hidden rounded-md border">
            <Table>
              <caption className="sr-only">Fleet bookings</caption>
              <TableHeader>
                {table.getHeaderGroups().map((headerGroup) => (
                  <TableRow key={headerGroup.id}>
                    {headerGroup.headers.map((header) => (
                      <TableHead
                        key={header.id}
                        className="h-10 px-4 text-xs font-semibold text-foreground"
                      >
                        {header.isPlaceholder ? null : <table.FlexRender header={header} />}
                      </TableHead>
                    ))}
                  </TableRow>
                ))}
              </TableHeader>
              <TableBody>
                {rows.length > 0 ? (
                  rows.map((row) => (
                    <TableRow key={row.id} className="h-14">
                      {row.getAllCells().map((cell) => (
                        <TableCell key={cell.id} className="px-4 py-3 text-sm text-foreground">
                          <table.FlexRender cell={cell} />
                        </TableCell>
                      ))}
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={columns.length} className="h-28 text-center">
                      <div className="flex flex-col items-center gap-3 py-4">
                        <p className="text-sm text-muted-foreground">
                          No bookings match your filters.
                        </p>
                        {hasAnyFilter ? (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={onClearFilters}
                          >
                            Clear filters
                          </Button>
                        ) : null}
                      </div>
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>

          <FleetPaginationFooter
            canNext={canNext}
            canPrevious={canPrevious}
            onNext={handleNext}
            onPrevious={handlePrevious}
            pageIndex={view.page - 1}
            pageSize={BOOKING_PAGE_SIZE}
            rowCount={rows.length}
            totalCount={total}
          />
        </CardContent>
      </Card>
    </>
  );
}
