import { ArrowLeftIcon, CheckCircle2Icon } from "lucide-react";
import { useState } from "react";
import { Link, useFetcher } from "react-router";
import type { FleetBooking, FleetBookingDetail } from "~/api/fleet/bookings/schema";
import { Alert, AlertDescription } from "~/components/ui/alert";
import { Avatar, AvatarFallback, AvatarImage } from "~/components/ui/avatar";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { Skeleton } from "~/components/ui/skeleton";
import type { FleetBookingAssignmentActionData } from "../fleet-owner-booking-detail";
import { FleetDetailList, FleetDetailRow, FleetSheet } from "../fleet-sheet";
import {
  formatBookingAmount,
  formatBookingCarTitle,
  formatBookingChauffeur,
  formatBookingDateTime,
  formatBookingTypeLabel,
} from "./booking";
import { BookingStatusBadge } from "./booking-status-badge";

type BookingDetailLoaderData =
  | (FleetBookingDetail & { readonly isOwnerDriver: boolean })
  | { readonly error: string };

type BookingDetailsSheetProps = {
  readonly booking: FleetBooking | null;
  readonly onCloseAutoFocus?: (event: Event) => void;
  readonly onOpenChange: (open: boolean) => void;
};

type SheetStep = "details" | "assign";

function singleInitial(name: string | null) {
  return name?.trim().charAt(0).toUpperCase() || "C";
}

function ChauffeurSelectionStep({
  assignFetcher,
  booking,
  detailFetcher,
  hasSubmitted,
  onSubmitted,
}: {
  readonly assignFetcher: ReturnType<typeof useFetcher<FleetBookingAssignmentActionData>>;
  readonly booking: FleetBooking;
  readonly detailFetcher: ReturnType<typeof useFetcher<BookingDetailLoaderData>>;
  readonly hasSubmitted: boolean;
  readonly onSubmitted: () => void;
}) {
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(booking.chauffeur?.id ?? null);

  const isLoading = detailFetcher.state !== "idle";
  const detail =
    detailFetcher.data &&
    "booking" in detailFetcher.data &&
    detailFetcher.data.booking.id === booking.id
      ? detailFetcher.data
      : undefined;
  const detailError =
    detailFetcher.data && "error" in detailFetcher.data ? detailFetcher.data.error : undefined;
  const chauffeurs = detail?.assignableChauffeurs ?? [];
  const normalizedSearch = search.trim().toLowerCase();
  const filteredChauffeurs =
    normalizedSearch.length === 0
      ? chauffeurs
      : chauffeurs.filter((chauffeur) => {
          const name = chauffeur.name?.toLowerCase() ?? "";
          const email = chauffeur.email?.toLowerCase() ?? "";
          return name.includes(normalizedSearch) || email.includes(normalizedSearch);
        });

  const activeSelectedId = chauffeurs.some((chauffeur) => chauffeur.id === selectedId)
    ? selectedId
    : null;
  const isSubmitting = assignFetcher.state !== "idle";
  const error =
    hasSubmitted && assignFetcher.state === "idle" ? assignFetcher.data?.error : undefined;

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!activeSelectedId || isSubmitting) {
      return;
    }
    onSubmitted();
    assignFetcher.submit(
      { chauffeurId: activeSelectedId },
      { method: "post", action: `/fleet-owner/bookings/${booking.id}` },
    );
  };

  return (
    <form onSubmit={handleSubmit} className="mt-6 flex flex-1 flex-col justify-between gap-8">
      <div className="space-y-6">
        <div>
          <Label htmlFor="assign-chauffeur-search" className="sr-only">
            Search chauffeurs
          </Label>
          <Input
            id="assign-chauffeur-search"
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search..."
            className="h-10 rounded-sm px-3"
          />
        </div>

        {isLoading ? (
          <div
            role="status"
            className="space-y-4"
            aria-busy="true"
            aria-label="Loading available chauffeurs"
          >
            {["row-1", "row-2", "row-3", "row-4"].map((key) => (
              <div key={key} className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <Skeleton className="size-9 rounded-full" />
                  <div className="space-y-1.5">
                    <Skeleton className="h-4 w-28" />
                    <Skeleton className="h-3 w-40" />
                  </div>
                </div>
                <Skeleton className="size-5 rounded-full" />
              </div>
            ))}
          </div>
        ) : !detail ? (
          <div className="rounded-lg border border-dashed p-4 text-center text-sm">
            <p className="text-muted-foreground">
              {detailError ?? "Unable to load available chauffeurs."}
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-3"
              onClick={() => detailFetcher.load(`/fleet-owner/bookings/${booking.id}?sheet=1`)}
            >
              Retry
            </Button>
          </div>
        ) : chauffeurs.length === 0 ? (
          <div className="rounded-lg border border-dashed p-4 text-sm">
            <p className="font-medium text-foreground">No chauffeur is available for this time.</p>
            <p className="mt-1 text-muted-foreground">
              Only approved, active chauffeurs free during this booking window are shown.
            </p>
            {!detail.isOwnerDriver ? (
              <Button asChild variant="link" className="mt-2 h-auto p-0">
                <Link to="/fleet-owner/chauffeurs">Manage chauffeurs</Link>
              </Button>
            ) : null}
          </div>
        ) : filteredChauffeurs.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            No chauffeurs match &ldquo;{search.trim()}&rdquo;.
          </p>
        ) : (
          <fieldset className="space-y-4">
            <legend className="sr-only">Available chauffeurs</legend>
            {filteredChauffeurs.map((chauffeur) => {
              const displayName = chauffeur.name?.trim() || "Chauffeur";
              const isSelected = activeSelectedId === chauffeur.id;

              return (
                <label
                  key={chauffeur.id}
                  className="flex cursor-pointer items-center justify-between gap-3 py-0.5"
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <Avatar className="size-9 shrink-0">
                      {chauffeur.image ? (
                        <AvatarImage src={chauffeur.image} alt="" width={36} height={36} />
                      ) : null}
                      <AvatarFallback className="text-xs font-medium text-foreground">
                        {singleInitial(chauffeur.name)}
                      </AvatarFallback>
                    </Avatar>
                    <span className="min-w-0">
                      <span className="block truncate text-sm leading-5 font-semibold text-foreground">
                        {displayName}
                        {chauffeur.isOwnerDriver ? " (You)" : ""}
                      </span>
                      {chauffeur.email ? (
                        <span className="block truncate text-xs leading-4 text-muted-foreground">
                          {chauffeur.email}
                        </span>
                      ) : null}
                    </span>
                  </span>

                  <input
                    type="radio"
                    name="chauffeurId"
                    value={chauffeur.id}
                    checked={isSelected}
                    onChange={() => setSelectedId(chauffeur.id)}
                    className="peer sr-only"
                  />
                  <span
                    aria-hidden="true"
                    className="flex size-5 shrink-0 items-center justify-center rounded-full border border-foreground peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2"
                  >
                    {isSelected ? <span className="size-2.5 rounded-full bg-foreground" /> : null}
                  </span>
                </label>
              );
            })}
          </fieldset>
        )}
      </div>

      <div className="space-y-3">
        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}

        <Button
          type="submit"
          className="h-12 w-full rounded-md"
          disabled={!activeSelectedId || isSubmitting || isLoading}
          aria-live="polite"
        >
          {isSubmitting
            ? "Assigning…"
            : booking.chauffeur
              ? "Reassign chauffeur"
              : "Assign chauffeur"}
        </Button>
      </div>
    </form>
  );
}

export function BookingDetailsSheet({
  booking,
  onCloseAutoFocus,
  onOpenChange,
}: BookingDetailsSheetProps) {
  const detailFetcher = useFetcher<BookingDetailLoaderData>();
  const assignFetcher = useFetcher<FleetBookingAssignmentActionData>();
  const [step, setStep] = useState<SheetStep>("details");
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [activeBookingId, setActiveBookingId] = useState<string | null>(null);

  const currentBookingId = booking?.id ?? null;
  if (activeBookingId !== currentBookingId) {
    setActiveBookingId(currentBookingId);
    setStep("details");
    setHasSubmitted(false);
  }

  const assignmentSucceeded =
    hasSubmitted && assignFetcher.state === "idle" && assignFetcher.data?.success === true;
  const activeStep: SheetStep = step === "assign" && assignmentSucceeded ? "details" : step;
  const isAssignStep = booking !== null && activeStep === "assign";

  const handleOpenAssign = () => {
    if (!booking) {
      return;
    }
    setHasSubmitted(false);
    setStep("assign");
    detailFetcher.load(`/fleet-owner/bookings/${booking.id}?sheet=1`);
  };

  return (
    <FleetSheet
      open={booking !== null}
      onOpenChange={onOpenChange}
      onCloseAutoFocus={onCloseAutoFocus}
      title={isAssignStep ? "Select chauffeur" : "Booking details"}
      description={
        isAssignStep
          ? "Choose an available chauffeur for this booking."
          : "Review booking details, status, schedule, and assigned chauffeur."
      }
      leading={
        isAssignStep ? (
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="size-8 shrink-0 rounded-full"
            aria-label="Back to booking details"
            onClick={() => setStep("details")}
          >
            <ArrowLeftIcon className="size-4" aria-hidden="true" />
          </Button>
        ) : undefined
      }
    >
      {booking ? (
        isAssignStep ? (
          <ChauffeurSelectionStep
            key={`${booking.id}-assign`}
            assignFetcher={assignFetcher}
            booking={booking}
            detailFetcher={detailFetcher}
            hasSubmitted={hasSubmitted}
            onSubmitted={() => setHasSubmitted(true)}
          />
        ) : (
          <div className="mt-6 flex flex-col gap-10">
            <div className="space-y-4">
              {assignmentSucceeded ? (
                <Alert>
                  <CheckCircle2Icon />
                  <AlertDescription>Chauffeur assignment updated.</AlertDescription>
                </Alert>
              ) : null}

              <FleetDetailList>
                <FleetDetailRow label="Car" value={formatBookingCarTitle(booking.car)} />
                <FleetDetailRow
                  label="Booking reference"
                  value={booking.bookingReference}
                  valueClassName="break-all"
                />
                <FleetDetailRow
                  label="Amount"
                  value={formatBookingAmount(booking)}
                  valueClassName="tabular-nums"
                />
                <FleetDetailRow label="Booking type" value={formatBookingTypeLabel(booking.type)} />
                <FleetDetailRow
                  label="Status"
                  value={<BookingStatusBadge status={booking.status} />}
                />
                <FleetDetailRow
                  label="Booking date"
                  value={formatBookingDateTime(booking.startDate, booking.endDate)}
                  valueClassName="tabular-nums"
                />
                <FleetDetailRow label="Chauffeur" value={formatBookingChauffeur(booking)} />
              </FleetDetailList>
            </div>

            <div className="flex flex-col gap-3">
              {booking.canAssignChauffeur ? (
                <Button type="button" className="h-12 w-full rounded-md" onClick={handleOpenAssign}>
                  {booking.chauffeur ? "Reassign chauffeur" : "Assign chauffeur"}
                </Button>
              ) : null}

              <Button
                asChild
                variant={booking.canAssignChauffeur ? "secondary" : "outline"}
                className="h-12 w-full rounded-md"
              >
                <Link to={`/fleet-owner/bookings/${booking.id}`}>View trip details</Link>
              </Button>
            </div>
          </div>
        )
      ) : null}
    </FleetSheet>
  );
}
