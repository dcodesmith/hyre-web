import { EllipsisIcon, RotateCcwIcon } from "lucide-react";
import type { FleetOwnerChauffeur } from "~/api/chauffeurs/schema";
import { Button } from "~/components/ui/button";
import { Card, CardContent } from "~/components/ui/card";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import {
  Table,
  TableBody,
  TableCaption,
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
import { formatChauffeurInvitedDate } from "./chauffeur-details-sheet";
import { ChauffeurIdentity, ChauffeurMobileList } from "./chauffeur-mobile-list";
import { CHAUFFEUR_STATUS_OPTIONS, ChauffeurStatusBadge } from "./chauffeur-status-badge";
import { CHAUFFEUR_PAGE_SIZE, type FleetChauffeursView } from "./chauffeurs-url";

type ChauffeurListProps = {
  readonly chauffeurs: readonly FleetOwnerChauffeur[];
  readonly hasAnyFilter: boolean;
  readonly onClearFilters: () => void;
  readonly onSelectChauffeur: (chauffeur: FleetOwnerChauffeur, trigger: HTMLElement) => void;
  readonly onUpdateView: (nextView: FleetChauffeursView) => void;
  readonly total: number;
  readonly totalPages: number;
  readonly view: FleetChauffeursView;
};

export function ChauffeurList({
  chauffeurs,
  hasAnyFilter,
  onClearFilters,
  onSelectChauffeur,
  onUpdateView,
  total,
  totalPages,
  view,
}: ChauffeurListProps) {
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
      <ChauffeurMobileList
        activeSheetFilterCount={activeSheetFilterCount}
        canNext={canNext}
        canPrevious={canPrevious}
        chauffeurs={chauffeurs}
        hasAnyFilter={hasAnyFilter}
        onClearFilters={onClearFilters}
        onNext={handleNext}
        onPrevious={handlePrevious}
        onSelectChauffeur={onSelectChauffeur}
        onUpdateView={onUpdateView}
        total={total}
        view={view}
      />

      <Card className="hidden rounded-lg py-7 [--card-spacing:--spacing(8)] md:flex">
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="w-full max-w-[320px]">
              <Label htmlFor="desktop-chauffeurs-search" className="sr-only">
                Search chauffeurs
              </Label>
              <Input
                id="desktop-chauffeurs-search"
                type="text"
                role="searchbox"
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
                options={CHAUFFEUR_STATUS_OPTIONS}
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
              <TableCaption className="sr-only">
                Chauffeurs invited to your Tripdly fleet
              </TableCaption>
              <TableHeader>
                <TableRow>
                  <TableHead
                    scope="col"
                    className="h-10 px-4 text-xs font-semibold text-foreground"
                  >
                    Chauffeur
                  </TableHead>
                  <TableHead
                    scope="col"
                    className="h-10 px-4 text-xs font-semibold text-foreground"
                  >
                    Phone number
                  </TableHead>
                  <TableHead
                    scope="col"
                    className="h-10 px-4 text-xs font-semibold text-foreground"
                  >
                    Status
                  </TableHead>
                  <TableHead
                    scope="col"
                    className="h-10 px-4 text-xs font-semibold text-foreground"
                  >
                    Invitation date
                  </TableHead>
                  <TableHead scope="col" className="h-10 px-4 text-right text-xs font-semibold">
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {chauffeurs.length > 0 ? (
                  chauffeurs.map((chauffeur) => (
                    <TableRow key={chauffeur.id} className="h-14">
                      <TableCell className="px-4 py-2 text-sm text-foreground">
                        <ChauffeurIdentity chauffeur={chauffeur} />
                      </TableCell>
                      <TableCell className="px-4 py-2 text-sm tabular-nums text-foreground">
                        {chauffeur.phoneNumber}
                      </TableCell>
                      <TableCell className="px-4 py-2 text-sm text-foreground">
                        <ChauffeurStatusBadge chauffeur={chauffeur} />
                      </TableCell>
                      <TableCell className="px-4 py-2 text-sm tabular-nums text-foreground">
                        {formatChauffeurInvitedDate(chauffeur.invitedAt)}
                      </TableCell>
                      <TableCell className="px-4 py-2 text-right">
                        <div className="flex justify-end">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`View details for ${chauffeur.name}`}
                            onClick={(event) => onSelectChauffeur(chauffeur, event.currentTarget)}
                          >
                            <EllipsisIcon className="size-4" aria-hidden="true" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={5} className="h-28 text-center">
                      <div className="flex flex-col items-center gap-2">
                        <p className="text-sm text-muted-foreground">
                          No chauffeurs match your filters.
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
            pageSize={CHAUFFEUR_PAGE_SIZE}
            rowCount={chauffeurs.length}
            totalCount={total}
          />
        </CardContent>
      </Card>
    </>
  );
}
