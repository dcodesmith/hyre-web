import { EllipsisVerticalIcon } from "lucide-react";
import type { FleetOwnerChauffeur } from "~/api/chauffeurs/schema";
import { Avatar, AvatarFallback, AvatarImage } from "~/components/ui/avatar";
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
import { CHAUFFEUR_STATUS_OPTIONS, ChauffeurStatusBadge } from "./chauffeur-status-badge";
import { CHAUFFEUR_PAGE_SIZE, type FleetChauffeursView } from "./chauffeurs-url";

function singleInitial(name: string) {
  return name.trim().charAt(0).toUpperCase() || "?";
}

export function ChauffeurIdentity({ chauffeur }: { readonly chauffeur: FleetOwnerChauffeur }) {
  return (
    <div className="flex min-w-0 items-center gap-2">
      <Avatar className="size-8 shrink-0">
        {chauffeur.image ? (
          <AvatarImage src={chauffeur.image} alt="" width={32} height={32} />
        ) : null}
        <AvatarFallback className="text-xs font-medium text-foreground">
          {singleInitial(chauffeur.name)}
        </AvatarFallback>
      </Avatar>
      <div className="min-w-0">
        <p className="truncate text-sm leading-5 font-semibold text-foreground">{chauffeur.name}</p>
        <p className="truncate text-xs leading-4 text-muted-foreground">{chauffeur.email}</p>
      </div>
    </div>
  );
}

type ChauffeurMobileListProps = {
  readonly activeSheetFilterCount: number;
  readonly canNext: boolean;
  readonly canPrevious: boolean;
  readonly chauffeurs: readonly FleetOwnerChauffeur[];
  readonly hasAnyFilter: boolean;
  readonly onClearFilters: () => void;
  readonly onNext: () => void;
  readonly onPrevious: () => void;
  readonly onSelectChauffeur: (chauffeur: FleetOwnerChauffeur, trigger: HTMLElement) => void;
  readonly onUpdateView: (nextView: FleetChauffeursView) => void;
  readonly total: number;
  readonly view: FleetChauffeursView;
};

export function ChauffeurMobileList({
  activeSheetFilterCount,
  canNext,
  canPrevious,
  chauffeurs,
  hasAnyFilter,
  onClearFilters,
  onNext,
  onPrevious,
  onSelectChauffeur,
  onUpdateView,
  total,
  view,
}: ChauffeurMobileListProps) {
  return (
    <div className="space-y-6 md:hidden">
      <div className="flex items-center gap-2">
        <div className="flex-1">
          <Label htmlFor="mobile-chauffeurs-search" className="sr-only">
            Search chauffeurs
          </Label>
          <Input
            id="mobile-chauffeurs-search"
            type="text"
            role="searchbox"
            maxLength={MAX_SEARCH_QUERY_LENGTH}
            value={view.q}
            onChange={(event) => onUpdateView({ ...view, q: event.target.value, page: 1 })}
            placeholder="Search..."
            className="h-10 rounded-sm px-3"
          />
        </div>

        <FleetMobileFilterSheet
          activeFilterCount={activeSheetFilterCount}
          ariaLabel="Filter chauffeurs"
          title="Filter chauffeurs"
          description="Filter chauffeurs by status or invitation date range."
          onClear={() => onUpdateView({ ...view, status: null, from: null, to: null, page: 1 })}
        >
          <Field>
            <FieldLabel>Status</FieldLabel>
            <FleetStatusFilter
              options={CHAUFFEUR_STATUS_OPTIONS}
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

      {chauffeurs.length > 0 ? (
        <ul className="-mx-4 divide-y divide-border border-b border-border sm:-mx-6">
          {chauffeurs.map((chauffeur) => (
            <li
              key={chauffeur.id}
              className="flex items-center justify-between gap-3 bg-background px-4 py-3 sm:px-6"
            >
              <ChauffeurIdentity chauffeur={chauffeur} />
              <div className="flex shrink-0 items-center gap-1">
                <ChauffeurStatusBadge chauffeur={chauffeur} />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  className="-mr-1.5"
                  aria-label={`View details for ${chauffeur.name}`}
                  onClick={(event) => onSelectChauffeur(chauffeur, event.currentTarget)}
                >
                  <EllipsisVerticalIcon className="size-4" aria-hidden="true" />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <Card className="rounded-lg py-0">
          <CardContent className="flex flex-col items-center gap-3 px-4 py-10 text-center">
            <p className="text-sm text-muted-foreground">No chauffeurs match your filters.</p>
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
        pageSize={CHAUFFEUR_PAGE_SIZE}
        rowCount={chauffeurs.length}
        totalCount={total}
      />
    </div>
  );
}
