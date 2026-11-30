import { CheckCircle2Icon, PlusIcon, UserRoundIcon } from "lucide-react";
import { useCallback, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useNavigation } from "react-router";
import type { FleetOwnerChauffeur } from "~/api/chauffeurs/schema";
import { Alert, AlertDescription, AlertTitle } from "~/components/ui/alert";
import { Button } from "~/components/ui/button";
import { FleetEmptyCard } from "../fleet-empty-card";
import { ChauffeurDetailsSheet } from "./chauffeur-details-sheet";
import type { ChauffeurActionData } from "./chauffeur-form-schema";
import { ChauffeurList } from "./chauffeur-list";
import { chauffeurPagePath } from "./chauffeurs-url";
import { InviteChauffeurSheet } from "./invite-chauffeur-sheet";

type FleetChauffeursPageProps = {
  readonly actionData?: ChauffeurActionData;
  readonly chauffeurs: FleetOwnerChauffeur[];
  readonly complianceRequirements: ReadonlyArray<{
    readonly label: string;
    readonly required: boolean;
  }>;
  readonly idempotencyKey: string;
  readonly isOwnerDriver: boolean;
  readonly page: number;
  readonly total: number;
  readonly totalPages: number;
};

export function FleetChauffeursPage({
  actionData,
  chauffeurs,
  complianceRequirements,
  idempotencyKey,
  isOwnerDriver,
  page,
  total,
  totalPages,
}: FleetChauffeursPageProps) {
  const navigation = useNavigation();
  const location = useLocation();
  const navigate = useNavigate();
  const [selectedChauffeurRef, setSelectedChauffeurRef] = useState<{
    readonly id: string;
    readonly email: string;
  } | null>(null);
  const inviteTriggerRef = useRef<HTMLAnchorElement | null>(null);
  const detailsTriggerRef = useRef<HTMLElement | null>(null);

  const inviteOpen = !isOwnerDriver && new URLSearchParams(location.search).get("invite") === "1";
  const invitePath = page > 1 ? `?page=${page}&invite=1` : "?invite=1";
  const pending = navigation.state !== "idle";
  const selectedChauffeur =
    selectedChauffeurRef === null
      ? null
      : (chauffeurs.find((chauffeur) => chauffeur.id === selectedChauffeurRef.id) ??
        chauffeurs.find((chauffeur) => chauffeur.email === selectedChauffeurRef.email) ??
        null);
  const optionalRequirements = complianceRequirements.filter(({ required }) => !required);

  const handleSelectChauffeur = useCallback(
    (chauffeur: FleetOwnerChauffeur, trigger: HTMLElement) => {
      detailsTriggerRef.current = trigger;
      setSelectedChauffeurRef({ id: chauffeur.id, email: chauffeur.email });
    },
    [],
  );

  const goToPage = (targetPage: number) => {
    void navigate(chauffeurPagePath(targetPage), { preventScrollReset: true });
  };

  return (
    <section aria-labelledby="chauffeurs-heading" aria-busy={pending} className="space-y-6">
      <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2
            id="chauffeurs-heading"
            className="text-2xl leading-8 font-semibold tracking-tight text-foreground md:text-[30px] md:leading-none"
          >
            Chauffeurs
          </h2>
          <p className="mt-0.5 text-sm leading-5 text-muted-foreground">
            Invite drivers and manage who can receive your bookings.
          </p>
        </div>

        {!isOwnerDriver ? (
          <Button asChild className="h-12 rounded-md px-4">
            <Link ref={inviteTriggerRef} to={invitePath} replace preventScrollReset>
              <PlusIcon data-icon="inline-start" aria-hidden="true" />
              Invite chauffeur
            </Link>
          </Button>
        ) : null}
      </div>

      {isOwnerDriver ? (
        <Alert>
          <UserRoundIcon aria-hidden="true" />
          <AlertTitle>Your account is set up as owner-driver</AlertTitle>
          <AlertDescription>
            Chauffeur invitations are unavailable because you are the driver for this fleet.
          </AlertDescription>
        </Alert>
      ) : null}

      {chauffeurs.length > 0 ? (
        <ChauffeurList
          chauffeurs={chauffeurs}
          onNextPage={() => goToPage(page + 1)}
          onPreviousPage={() => goToPage(page - 1)}
          onSelectChauffeur={handleSelectChauffeur}
          page={page}
          total={total}
          totalPages={totalPages}
        />
      ) : (
        <FleetEmptyCard
          title="No chauffeurs yet"
          description={
            isOwnerDriver
              ? "You are currently the driver for this fleet."
              : "Invite your first chauffeur to begin their verification."
          }
        />
      )}

      {optionalRequirements.length > 0 ? (
        <Alert>
          <CheckCircle2Icon aria-hidden="true" />
          <AlertTitle>Additional Lagos documents are optional for now</AlertTitle>
          <AlertDescription>
            {optionalRequirements.map(({ label }) => label).join(", ")}. We will notify you if these
            become required.
          </AlertDescription>
        </Alert>
      ) : null}

      <InviteChauffeurSheet
        actionData={actionData}
        idempotencyKey={idempotencyKey}
        open={inviteOpen}
        onCloseAutoFocus={(event) => {
          if (inviteTriggerRef.current?.isConnected) {
            event.preventDefault();
            inviteTriggerRef.current.focus();
          }
        }}
        onOpenChange={(open) => {
          if (!open) {
            void navigate(chauffeurPagePath(page), { replace: true, preventScrollReset: true });
          }
        }}
      />

      <ChauffeurDetailsSheet
        chauffeur={selectedChauffeur}
        onCloseAutoFocus={(event) => {
          if (detailsTriggerRef.current?.isConnected) {
            event.preventDefault();
            detailsTriggerRef.current.focus();
          }
        }}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedChauffeurRef(null);
          }
        }}
      />
    </section>
  );
}
