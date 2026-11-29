import {
  type ColumnDef,
  createPaginatedRowModel,
  functionalUpdate,
  type PaginationState,
  rowPaginationFeature,
  tableFeatures,
  useTable,
} from "@tanstack/react-table";
import { EllipsisIcon, RotateCcwIcon } from "lucide-react";
import { useMemo } from "react";
import type { FleetOwnerPromotion } from "~/api/fleet/promotions/schema";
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
  formatPromotionCarLabel,
  formatPromotionEndDate,
  formatPromotionStartDate,
  getPromotionStatus,
  getPromotionTitle,
  matchesPromotionDateRange,
  matchesPromotionSearch,
  PROMOTION_STATUSES,
} from "./promotion";
import { getPromotionStatusLabel, PromotionStatusBadge } from "./promotion-status-badge";
import { PromotionsMobileList } from "./promotions-mobile-list";
import { PROMOTIONS_PAGE_SIZE, type PromotionsView } from "./promotions-url";

const PROMOTION_STATUS_OPTIONS = PROMOTION_STATUSES.map((status) => ({
  value: status,
  label: getPromotionStatusLabel(status),
}));

const promotionsTableFeatures = tableFeatures({
  rowPaginationFeature,
  paginatedRowModel: createPaginatedRowModel(),
});

type PromotionsTableFeatures = typeof promotionsTableFeatures;

type PromotionsTableProps = {
  readonly now: string;
  readonly onClearFilters: () => void;
  readonly onSelectPromotion: (promotion: FleetOwnerPromotion, trigger: HTMLElement) => void;
  readonly onUpdateView: (nextView: PromotionsView) => void;
  readonly promotions: FleetOwnerPromotion[];
  readonly view: PromotionsView;
};

export function PromotionsTable({
  now,
  onClearFilters,
  onSelectPromotion,
  onUpdateView,
  promotions,
  view,
}: PromotionsTableProps) {
  const filteredPromotions = useMemo(
    () =>
      promotions.filter((promotion) => {
        if (!matchesPromotionSearch(promotion, view.q)) {
          return false;
        }
        if (view.status && getPromotionStatus(promotion, now) !== view.status) {
          return false;
        }
        if (!matchesPromotionDateRange(promotion, view.from, view.to)) {
          return false;
        }
        return true;
      }),
    [now, promotions, view.from, view.q, view.status, view.to],
  );

  const pageCount = Math.max(Math.ceil(filteredPromotions.length / PROMOTIONS_PAGE_SIZE), 1);
  const safePageIndex = Math.min(view.page - 1, pageCount - 1);
  const pagination: PaginationState = {
    pageIndex: safePageIndex,
    pageSize: PROMOTIONS_PAGE_SIZE,
  };

  const columns = useMemo<ColumnDef<PromotionsTableFeatures, FleetOwnerPromotion>[]>(
    () => [
      {
        id: "name",
        header: "Promotion name",
        cell: ({ row }) => (
          <span className="text-foreground">{getPromotionTitle(row.original)}</span>
        ),
      },
      {
        id: "carsIncluded",
        header: "Cars included",
        cell: ({ row }) => formatPromotionCarLabel(row.original.car),
      },
      {
        id: "discount",
        header: "Discount",
        cell: ({ row }) => <span className="tabular-nums">{row.original.discountValue}%</span>,
      },
      {
        id: "status",
        header: "Status",
        cell: ({ row }) => <PromotionStatusBadge status={getPromotionStatus(row.original, now)} />,
      },
      {
        id: "startDate",
        header: "Start date",
        cell: ({ row }) => (
          <span className="tabular-nums">{formatPromotionStartDate(row.original.startDate)}</span>
        ),
      },
      {
        id: "endDate",
        header: "End date",
        cell: ({ row }) => (
          <span className="tabular-nums">{formatPromotionEndDate(row.original.endDate)}</span>
        ),
      },
      {
        id: "actions",
        header: () => <span className="sr-only">Actions</span>,
        cell: ({ row }) => {
          const title = getPromotionTitle(row.original);
          return (
            <div className="flex justify-end">
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={`View details for ${title}`}
                onClick={(event) => onSelectPromotion(row.original, event.currentTarget)}
              >
                <EllipsisIcon className="size-4" aria-hidden="true" />
              </Button>
            </div>
          );
        },
      },
    ],
    [now, onSelectPromotion],
  );

  const table = useTable({
    features: promotionsTableFeatures,
    data: filteredPromotions,
    columns,
    autoResetPageIndex: false,
    state: { pagination },
    onPaginationChange: (updater) => {
      const next = functionalUpdate(updater, pagination);
      onUpdateView({ ...view, page: next.pageIndex + 1 });
    },
  });

  const rows = table.getRowModel().rows;
  const pagePromotions = rows.map((row) => row.original);
  const activeSheetFilterCount = (view.status ? 1 : 0) + (view.from || view.to ? 1 : 0);
  const hasAnyFilter = view.q.length > 0 || activeSheetFilterCount > 0;

  return (
    <>
      <PromotionsMobileList
        activeSheetFilterCount={activeSheetFilterCount}
        canNext={table.getCanNextPage()}
        canPrevious={table.getCanPreviousPage()}
        hasAnyFilter={hasAnyFilter}
        now={now}
        onClearFilters={onClearFilters}
        onNext={() => table.nextPage()}
        onPrevious={() => table.previousPage()}
        onSelectPromotion={onSelectPromotion}
        onUpdateView={onUpdateView}
        pageIndex={safePageIndex}
        pageSize={PROMOTIONS_PAGE_SIZE}
        promotions={pagePromotions}
        statusOptions={PROMOTION_STATUS_OPTIONS}
        totalFiltered={filteredPromotions.length}
        view={view}
      />

      <Card className="hidden rounded-lg py-7 [--card-spacing:--spacing(8)] md:flex">
        <CardContent className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="w-full max-w-[320px]">
              <Label htmlFor="desktop-promotions-search" className="sr-only">
                Search promotions
              </Label>
              <Input
                id="desktop-promotions-search"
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
                options={PROMOTION_STATUS_OPTIONS}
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

          <div className="overflow-hidden rounded-lg border">
            <Table>
              <caption className="sr-only">Promotions for your fleet</caption>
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
                          No promotions match your filters.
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
            canNext={table.getCanNextPage()}
            canPrevious={table.getCanPreviousPage()}
            onNext={() => table.nextPage()}
            onPrevious={() => table.previousPage()}
            pageIndex={safePageIndex}
            pageSize={PROMOTIONS_PAGE_SIZE}
            rowCount={rows.length}
            totalCount={filteredPromotions.length}
          />
        </CardContent>
      </Card>
    </>
  );
}
