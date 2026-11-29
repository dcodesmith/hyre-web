import { type ColumnDef, tableFeatures, useTable } from "@tanstack/react-table";
import { EllipsisIcon, RotateCcwIcon } from "lucide-react";
import { useMemo } from "react";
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
import { formatCurrency } from "~/money/currency";
import {
  FleetDateRangeFilter,
  FleetPaginationFooter,
  FleetStatusFilter,
} from "../fleet-table-controls";
import {
  type FleetPayoutRow,
  formatPayoutDateTime,
  formatPayoutReference,
  getPayoutDisplayAmount,
  getPayoutTransactionType,
} from "./payout";
import { PAYOUT_STATUS_OPTIONS, PayoutStatusBadge } from "./payout-status-badge";
import { PayoutsMobileList } from "./payouts-mobile-list";
import { type FleetPayoutsView, MAX_PAYOUT_SEARCH_LENGTH, PAYOUT_PAGE_SIZE } from "./payouts-url";

const payoutsTableFeatures = tableFeatures({});

type PayoutsTableFeatures = typeof payoutsTableFeatures;

type PayoutsTableProps = {
  readonly hasAnyFilter: boolean;
  readonly onClearFilters: () => void;
  readonly onSearchChange: (value: string) => void;
  readonly onSelectPayout: (payout: FleetPayoutRow, trigger: HTMLElement) => void;
  readonly onUpdateView: (nextView: FleetPayoutsView) => void;
  readonly payouts: FleetPayoutRow[];
  readonly searchValue: string;
  readonly total: number;
  readonly view: FleetPayoutsView;
};

export function PayoutsTable({
  hasAnyFilter,
  onClearFilters,
  onSearchChange,
  onSelectPayout,
  onUpdateView,
  payouts,
  searchValue,
  total,
  view,
}: PayoutsTableProps) {
  const columns = useMemo<ColumnDef<PayoutsTableFeatures, FleetPayoutRow>[]>(
    () => [
      {
        id: "amount",
        header: "Amount",
        cell: ({ row }) => (
          <span className="tabular-nums text-foreground">
            {formatCurrency(getPayoutDisplayAmount(row.original), row.original.currency)}
          </span>
        ),
      },
      {
        id: "date",
        header: "Date",
        cell: ({ row }) => (
          <span className="tabular-nums text-foreground">
            {formatPayoutDateTime(row.original.initiatedAt)}
          </span>
        ),
      },
      {
        id: "reference",
        header: "Transaction reference",
        cell: ({ row }) => {
          const reference = formatPayoutReference(row.original.payoutProviderReference);
          return (
            <span
              className="block max-w-48 truncate text-foreground"
              title={row.original.payoutProviderReference ?? undefined}
            >
              {reference}
            </span>
          );
        },
      },
      {
        id: "type",
        header: "Transaction type",
        cell: () => <span className="text-foreground">{getPayoutTransactionType()}</span>,
      },
      {
        id: "status",
        header: "Transaction status",
        cell: ({ row }) => <PayoutStatusBadge status={row.original.status} />,
      },
      {
        id: "actions",
        header: () => <span className="sr-only">Actions</span>,
        cell: ({ row }) => {
          const reference = formatPayoutReference(row.original.payoutProviderReference);
          return (
            <div className="flex justify-end">
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={`View details for transaction ${reference}`}
                onClick={(event) => onSelectPayout(row.original, event.currentTarget)}
              >
                <EllipsisIcon className="size-4" aria-hidden="true" />
              </Button>
            </div>
          );
        },
      },
    ],
    [onSelectPayout],
  );

  const table = useTable({
    features: payoutsTableFeatures,
    data: payouts,
    columns,
  });

  const rows = table.getRowModel().rows;
  const totalPages = Math.max(1, Math.ceil(total / PAYOUT_PAGE_SIZE));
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
      <PayoutsMobileList
        activeSheetFilterCount={activeSheetFilterCount}
        canNext={canNext}
        canPrevious={canPrevious}
        hasAnyFilter={hasAnyFilter}
        onClearFilters={onClearFilters}
        onNext={handleNext}
        onPrevious={handlePrevious}
        onSearchChange={onSearchChange}
        onSelectPayout={onSelectPayout}
        onUpdateView={onUpdateView}
        payouts={payouts}
        searchValue={searchValue}
        total={total}
        view={view}
      />

      <Card className="hidden rounded-lg py-6 [--card-spacing:--spacing(6)] md:flex">
        <CardContent className="space-y-4">
          <div>
            <h3 className="text-lg leading-6 font-semibold text-foreground">Recent transactions</h3>
            <p className="mt-0.5 text-sm leading-5 text-muted-foreground">
              Transactions initiated in the last 30 days.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="w-full max-w-[320px]">
              <Label htmlFor="desktop-payouts-search" className="sr-only">
                Search transactions
              </Label>
              <Input
                id="desktop-payouts-search"
                type="search"
                maxLength={MAX_PAYOUT_SEARCH_LENGTH}
                value={searchValue}
                onChange={(event) => onSearchChange(event.target.value)}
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
                options={PAYOUT_STATUS_OPTIONS}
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
              <caption className="sr-only">
                Fleet payout transactions initiated in the last 30 days
              </caption>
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
                      <div className="flex flex-col items-center gap-2">
                        <p className="text-sm text-muted-foreground">
                          No transactions match your filters.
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
            pageSize={PAYOUT_PAGE_SIZE}
            rowCount={rows.length}
            totalCount={total}
          />
        </CardContent>
      </Card>
    </>
  );
}
