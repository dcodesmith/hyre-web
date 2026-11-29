import { CalendarIcon, CarIcon, EllipsisVerticalIcon } from "lucide-react";
import type { FleetOwnerPromotion } from "~/api/fleet/promotions/schema";
import { Button } from "~/components/ui/button";
import { Card, CardContent } from "~/components/ui/card";
import { Field, FieldLabel } from "~/components/ui/field";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { MAX_FLEET_SEARCH_LENGTH } from "../fleet-list-url";
import {
  FleetDateRangeFilter,
  FleetMobileFilterSheet,
  FleetPaginationFooter,
  FleetStatusFilter,
  type FleetStatusOption,
} from "../fleet-table-controls";
import {
  formatPromotionCarLabel,
  formatPromotionDateRange,
  getPromotionStatus,
  getPromotionTitle,
  type PromotionStatus,
} from "./promotion";
import { PromotionStatusBadge } from "./promotion-status-badge";
import type { PromotionsView } from "./promotions-url";

type PromotionsMobileListProps = {
  readonly activeSheetFilterCount: number;
  readonly canNext: boolean;
  readonly canPrevious: boolean;
  readonly hasAnyFilter: boolean;
  readonly now: string;
  readonly onClearFilters: () => void;
  readonly onNext: () => void;
  readonly onPrevious: () => void;
  readonly onSelectPromotion: (promotion: FleetOwnerPromotion, trigger: HTMLElement) => void;
  readonly onUpdateView: (nextView: PromotionsView) => void;
  readonly pageIndex: number;
  readonly pageSize: number;
  readonly promotions: readonly FleetOwnerPromotion[];
  readonly statusOptions: readonly FleetStatusOption<PromotionStatus>[];
  readonly totalFiltered: number;
  readonly view: PromotionsView;
};

export function PromotionsMobileList({
  activeSheetFilterCount,
  canNext,
  canPrevious,
  hasAnyFilter,
  now,
  onClearFilters,
  onNext,
  onPrevious,
  onSelectPromotion,
  onUpdateView,
  pageIndex,
  pageSize,
  promotions,
  statusOptions,
  totalFiltered,
  view,
}: PromotionsMobileListProps) {
  return (
    <div className="space-y-4 md:hidden">
      <div className="flex items-center gap-2.5">
        <div className="flex-1">
          <Label htmlFor="mobile-promotions-search" className="sr-only">
            Search promotions
          </Label>
          <Input
            id="mobile-promotions-search"
            type="search"
            maxLength={MAX_FLEET_SEARCH_LENGTH}
            value={view.q}
            onChange={(event) => onUpdateView({ ...view, q: event.target.value, page: 1 })}
            placeholder="Search..."
            className="h-10 rounded-sm px-3"
          />
        </div>

        <FleetMobileFilterSheet
          activeFilterCount={activeSheetFilterCount}
          ariaLabel="Filter promotions"
          title="Filter promotions"
          description="Filter promotions by status or active date range."
          onClear={() => onUpdateView({ ...view, status: null, from: null, to: null, page: 1 })}
        >
          <Field>
            <FieldLabel>Status</FieldLabel>
            <FleetStatusFilter
              options={statusOptions}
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

      {promotions.length > 0 ? (
        <div className="space-y-4">
          {promotions.map((promotion) => {
            const title = getPromotionTitle(promotion);
            const status = getPromotionStatus(promotion, now);

            return (
              <Card key={promotion.id} className="rounded-lg py-0">
                <CardContent className="space-y-1.5 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <p className="min-w-0 truncate text-sm leading-5 font-semibold text-foreground">
                      {title} - {promotion.discountValue}% off
                    </p>
                    <div className="flex shrink-0 items-center gap-1">
                      <PromotionStatusBadge status={status} />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        className="-mr-1.5"
                        aria-label={`View details for ${title}`}
                        onClick={(event) => onSelectPromotion(promotion, event.currentTarget)}
                      >
                        <EllipsisVerticalIcon className="size-4" aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                  <p className="flex items-center gap-1.5 text-xs leading-5 text-foreground">
                    <CalendarIcon
                      className="size-3.5 shrink-0 text-muted-foreground"
                      aria-hidden="true"
                    />
                    <span>{formatPromotionDateRange(promotion)}</span>
                  </p>
                  <p className="flex items-center gap-1.5 text-xs leading-5 text-foreground">
                    <CarIcon
                      className="size-3.5 shrink-0 text-muted-foreground"
                      aria-hidden="true"
                    />
                    <span className="truncate">{formatPromotionCarLabel(promotion.car)}</span>
                  </p>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        <Card className="rounded-lg py-0">
          <CardContent className="flex flex-col items-center gap-3 px-4 py-10 text-center">
            <p className="text-sm text-muted-foreground">No promotions match your filters.</p>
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
        pageIndex={pageIndex}
        pageSize={pageSize}
        rowCount={promotions.length}
        totalCount={totalFiltered}
      />
    </div>
  );
}
