import { useState } from "react";
import { useFetcher, useSearchParams } from "react-router";
import type { FleetOwnerChauffeur } from "~/api/chauffeurs/schema";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "~/components/ui/alert-dialog";
import { Button } from "~/components/ui/button";
import { SERVICE_TIMEZONE } from "~/time/timezone";
import { FleetDetailList, FleetDetailRow, FleetSheet } from "../fleet-sheet";
import type { ChauffeurActionData } from "./chauffeur-form-schema";
import { ChauffeurStatusBadge } from "./chauffeur-status-badge";
import { parseFleetChauffeursView } from "./chauffeurs-url";

const invitedDateFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: SERVICE_TIMEZONE,
  day: "numeric",
  month: "short",
  year: "numeric",
});

export function formatChauffeurInvitedDate(value: string) {
  return invitedDateFormatter.format(new Date(value));
}

function formatChauffeurDetailsDate(value: string) {
  const parts = invitedDateFormatter.formatToParts(new Date(value));
  const day = parts.find((part) => part.type === "day")?.value ?? "";
  const month = parts.find((part) => part.type === "month")?.value ?? "";
  const year = parts.find((part) => part.type === "year")?.value ?? "";
  return day && month && year ? `${day} ${month}, ${year}` : formatChauffeurInvitedDate(value);
}

type ChauffeurDetailsSheetProps = {
  readonly chauffeur: FleetOwnerChauffeur | null;
  readonly onCloseAutoFocus?: (event: Event) => void;
  readonly onOpenChange: (open: boolean) => void;
};

function ChauffeurReinviteAction({ chauffeur }: { readonly chauffeur: FleetOwnerChauffeur }) {
  const fetcher = useFetcher<ChauffeurActionData>();
  const [searchParams] = useSearchParams();
  const view = parseFleetChauffeursView(searchParams);
  const [idempotencyKey] = useState(() => crypto.randomUUID());
  const pending = fetcher.state !== "idle";
  const result = fetcher.data?.intent === "invite" ? fetcher.data : undefined;

  return (
    <div className="space-y-3">
      {result?.error ? (
        <p role="alert" className="text-sm text-destructive">
          {result.error}
        </p>
      ) : null}
      <fetcher.Form method="post">
        <input type="hidden" name="intent" value="invite" />
        <input type="hidden" name="reinvite" value="1" />
        <input type="hidden" name="q" value={view.q} />
        <input type="hidden" name="status" value={view.status ?? ""} />
        <input type="hidden" name="from" value={view.from ?? ""} />
        <input type="hidden" name="to" value={view.to ?? ""} />
        <input type="hidden" name="page" value={String(view.page)} />
        <input
          type="hidden"
          name="idempotencyKey"
          value={result?.idempotencyKey ?? idempotencyKey}
        />
        <input type="hidden" name="firstName" value={chauffeur.firstName} />
        <input type="hidden" name="lastName" value={chauffeur.lastName} />
        <input type="hidden" name="email" value={chauffeur.email} />
        <input type="hidden" name="phoneNumber" value={chauffeur.phoneNumber} />
        <Button
          type="submit"
          className="h-12 w-full rounded-md"
          disabled={pending}
          aria-live="polite"
        >
          {pending ? "Sending…" : "Re-invite"}
        </Button>
      </fetcher.Form>
    </div>
  );
}

function ChauffeurStatusAction({ chauffeur }: { readonly chauffeur: FleetOwnerChauffeur }) {
  const fetcher = useFetcher<ChauffeurActionData>();

  if (chauffeur.canReinvite) {
    return <ChauffeurReinviteAction chauffeur={chauffeur} />;
  }

  if (chauffeur.status !== "APPROVED" || !chauffeur.chauffeurId) {
    return (
      <p className="text-sm leading-5 text-muted-foreground">
        Verification in progress. You can activate or deactivate this chauffeur once approved.
      </p>
    );
  }

  const pending = fetcher.state !== "idle";
  const error =
    fetcher.data?.intent === "update" && fetcher.data.chauffeurId === chauffeur.chauffeurId
      ? fetcher.data.error
      : undefined;
  const deactivateFormId = `deactivate-chauffeur-${chauffeur.chauffeurId}`;

  return (
    <div className="space-y-3">
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}

      {chauffeur.isActive ? (
        <>
          <fetcher.Form id={deactivateFormId} method="post">
            <input type="hidden" name="intent" value="update" />
            <input type="hidden" name="chauffeurId" value={chauffeur.chauffeurId} />
            <input type="hidden" name="isActive" value="false" />
          </fetcher.Form>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button
                type="button"
                className="h-12 w-full rounded-md"
                disabled={pending}
                aria-live="polite"
              >
                {pending ? "Saving…" : "Deactivate"}
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Deactivate {chauffeur.name}?</AlertDialogTitle>
                <AlertDialogDescription>
                  They will no longer be eligible to receive bookings until you reactivate them.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction type="submit" form={deactivateFormId} variant="destructive">
                  Deactivate
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </>
      ) : (
        <fetcher.Form method="post">
          <input type="hidden" name="intent" value="update" />
          <input type="hidden" name="chauffeurId" value={chauffeur.chauffeurId} />
          <input type="hidden" name="isActive" value="true" />
          <Button
            type="submit"
            className="h-12 w-full rounded-md"
            disabled={pending}
            aria-live="polite"
          >
            {pending ? "Saving…" : "Activate"}
          </Button>
        </fetcher.Form>
      )}
    </div>
  );
}

function ChauffeurDetailsContent({ chauffeur }: { readonly chauffeur: FleetOwnerChauffeur }) {
  return (
    <div className="mt-4 flex flex-col gap-14 md:mt-6">
      <FleetDetailList>
        <FleetDetailRow label="First name" value={chauffeur.firstName} />
        <FleetDetailRow label="Last name" value={chauffeur.lastName} />
        <FleetDetailRow label="Email address" value={chauffeur.email} valueClassName="break-all" />
        <FleetDetailRow
          label="Phone number"
          value={chauffeur.phoneNumber}
          valueClassName="tabular-nums"
        />
        <FleetDetailRow label="Status" value={<ChauffeurStatusBadge chauffeur={chauffeur} />} />
        <FleetDetailRow
          label="Invitation date"
          value={formatChauffeurDetailsDate(chauffeur.invitedAt)}
          valueClassName="tabular-nums"
        />
      </FleetDetailList>

      <ChauffeurStatusAction chauffeur={chauffeur} />
    </div>
  );
}

export function ChauffeurDetailsSheet({
  chauffeur,
  onCloseAutoFocus,
  onOpenChange,
}: ChauffeurDetailsSheetProps) {
  return (
    <FleetSheet
      open={chauffeur !== null}
      onOpenChange={onOpenChange}
      onCloseAutoFocus={onCloseAutoFocus}
      title="Chauffeur details"
      description="Review chauffeur contact details, verification status, and availability."
    >
      {chauffeur ? <ChauffeurDetailsContent key={chauffeur.id} chauffeur={chauffeur} /> : null}
    </FleetSheet>
  );
}
