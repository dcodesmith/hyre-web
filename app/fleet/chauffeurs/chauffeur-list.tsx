import { CalendarIcon, EllipsisIcon, EllipsisVerticalIcon, PhoneIcon } from "lucide-react";
import type { FleetOwnerChauffeur } from "~/api/chauffeurs/schema";
import { Avatar, AvatarFallback, AvatarImage } from "~/components/ui/avatar";
import { Button } from "~/components/ui/button";
import { Card, CardContent } from "~/components/ui/card";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "~/components/ui/table";
import { FleetPaginationFooter } from "../fleet-table-controls";
import { formatChauffeurInvitedDate } from "./chauffeur-details-sheet";
import { ChauffeurStatusBadge } from "./chauffeur-status-badge";
import { CHAUFFEUR_PAGE_SIZE } from "./chauffeurs-url";

function initials(name: string) {
  return name
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function ChauffeurIdentity({ chauffeur }: { readonly chauffeur: FleetOwnerChauffeur }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <Avatar className="size-8 shrink-0">
        {chauffeur.image ? (
          <AvatarImage src={chauffeur.image} alt="" width={32} height={32} />
        ) : null}
        <AvatarFallback className="text-xs font-medium">{initials(chauffeur.name)}</AvatarFallback>
      </Avatar>
      <div className="min-w-0">
        <p className="truncate text-sm leading-5 font-medium text-foreground">{chauffeur.name}</p>
        <p className="truncate text-xs leading-4 text-muted-foreground">{chauffeur.email}</p>
      </div>
    </div>
  );
}

type ChauffeurListProps = {
  readonly chauffeurs: readonly FleetOwnerChauffeur[];
  readonly onNextPage: () => void;
  readonly onPreviousPage: () => void;
  readonly onSelectChauffeur: (chauffeur: FleetOwnerChauffeur, trigger: HTMLElement) => void;
  readonly page: number;
  readonly total: number;
  readonly totalPages: number;
};

export function ChauffeurList({
  chauffeurs,
  onNextPage,
  onPreviousPage,
  onSelectChauffeur,
  page,
  total,
  totalPages,
}: ChauffeurListProps) {
  const canPrevious = page > 1;
  const canNext = page < totalPages;
  const pageIndex = page - 1;

  return (
    <>
      <div className="space-y-4 md:hidden">
        <div className="space-y-4">
          {chauffeurs.map((chauffeur) => (
            <Card key={chauffeur.id} className="rounded-lg py-0">
              <CardContent className="space-y-2.5 p-4">
                <div className="flex items-start justify-between gap-3">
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
                </div>

                <div className="space-y-1 text-xs leading-5 text-foreground">
                  <p className="flex items-center gap-1.5 tabular-nums">
                    <PhoneIcon
                      className="size-3.5 shrink-0 text-muted-foreground"
                      aria-hidden="true"
                    />
                    <span>{chauffeur.phoneNumber}</span>
                  </p>
                  <p className="flex items-center gap-1.5 tabular-nums text-muted-foreground">
                    <CalendarIcon className="size-3.5 shrink-0" aria-hidden="true" />
                    <span>Invited {formatChauffeurInvitedDate(chauffeur.invitedAt)}</span>
                  </p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        <FleetPaginationFooter
          canNext={canNext}
          canPrevious={canPrevious}
          onNext={onNextPage}
          onPrevious={onPreviousPage}
          pageIndex={pageIndex}
          pageSize={CHAUFFEUR_PAGE_SIZE}
          rowCount={chauffeurs.length}
          totalCount={total}
        />
      </div>

      <Card className="hidden rounded-lg py-6 [--card-spacing:--spacing(6)] md:flex">
        <CardContent className="space-y-4">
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
                    Phone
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
                    Invited
                  </TableHead>
                  <TableHead scope="col" className="h-10 px-4 text-right text-xs font-semibold">
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {chauffeurs.map((chauffeur) => (
                  <TableRow key={chauffeur.id} className="h-14">
                    <TableCell className="px-4 py-3 text-sm text-foreground">
                      <ChauffeurIdentity chauffeur={chauffeur} />
                    </TableCell>
                    <TableCell className="px-4 py-3 text-sm tabular-nums text-foreground">
                      {chauffeur.phoneNumber}
                    </TableCell>
                    <TableCell className="px-4 py-3 text-sm text-foreground">
                      <ChauffeurStatusBadge chauffeur={chauffeur} />
                    </TableCell>
                    <TableCell className="px-4 py-3 text-sm tabular-nums text-foreground">
                      {formatChauffeurInvitedDate(chauffeur.invitedAt)}
                    </TableCell>
                    <TableCell className="px-4 py-3 text-right">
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
                ))}
              </TableBody>
            </Table>
          </div>

          <FleetPaginationFooter
            canNext={canNext}
            canPrevious={canPrevious}
            onNext={onNextPage}
            onPrevious={onPreviousPage}
            pageIndex={pageIndex}
            pageSize={CHAUFFEUR_PAGE_SIZE}
            rowCount={chauffeurs.length}
            totalCount={total}
          />
        </CardContent>
      </Card>
    </>
  );
}
