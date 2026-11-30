import { PlusIcon, UserRoundIcon } from "lucide-react";
import { useCallback, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useNavigation, useSearchParams } from "react-router";
import type { FleetOwnerChauffeur } from "~/api/chauffeurs/schema";
import { Alert, AlertDescription, AlertTitle } from "~/components/ui/alert";
import { Button } from "~/components/ui/button";
import { FleetEmptyCard } from "../fleet-empty-card";
import { truncateFleetSearchQuery } from "../fleet-list-url";
import { ChauffeurDetailsSheet } from "./chauffeur-details-sheet";
import type { ChauffeurActionData } from "./chauffeur-form-schema";
import { ChauffeurList } from "./chauffeur-list";
import {
  type FleetChauffeursView,
  fleetChauffeursPath,
  hasActiveChauffeurFilters,
  parseFleetChauffeursView,
  resolveChauffeurPendingView,
  sameChauffeurView,
  serializeFleetChauffeursView,
} from "./chauffeurs-url";
import { InviteChauffeurSheet } from "./invite-chauffeur-sheet";

type PendingChauffeursState = {
  readonly baseLoaded: FleetChauffeursView;
  readonly inFlight: boolean;
  readonly view: FleetChauffeursView;
};

type FleetChauffeursPageProps = {
  readonly actionData?: ChauffeurActionData;
  readonly chauffeurs: FleetOwnerChauffeur[];
  readonly idempotencyKey: string;
  readonly isOwnerDriver: boolean;
  readonly total: number;
  readonly totalPages: number;
  readonly view: FleetChauffeursView;
};

export function FleetChauffeursPage({
  actionData,
  chauffeurs,
  idempotencyKey,
  isOwnerDriver,
  total,
  totalPages,
  view,
}: FleetChauffeursPageProps) {
  const [, setSearchParams] = useSearchParams();
  const navigation = useNavigation();
  const location = useLocation();
  const navigate = useNavigate();
  const [selectedChauffeurRef, setSelectedChauffeurRef] = useState<{
    readonly id: string;
    readonly email: string;
  } | null>(null);
  const [pendingState, setPendingState] = useState<PendingChauffeursState | null>(null);
  const inviteTriggerRef = useRef<HTMLAnchorElement | null>(null);
  const detailsTriggerRef = useRef<HTMLElement | null>(null);

  const requestedLocation =
    navigation.location?.pathname === location.pathname ? navigation.location : location;
  const resolvedView = resolveChauffeurPendingView({
    baseLoaded: pendingState?.baseLoaded ?? null,
    loaded: view,
    navigationIdle: navigation.state === "idle",
    pending: pendingState?.view ?? null,
    requested: parseFleetChauffeursView(new URLSearchParams(requestedLocation.search)),
    sawPendingNavigation: pendingState?.inFlight ?? false,
  });

  if (
    pendingState !== null &&
    (resolvedView.pending === null || resolvedView.sawPendingNavigation !== pendingState.inFlight)
  ) {
    setPendingState(
      resolvedView.pending === null
        ? null
        : {
            baseLoaded: pendingState.baseLoaded,
            inFlight: resolvedView.sawPendingNavigation,
            view: resolvedView.pending,
          },
    );
  }

  const activeView = resolvedView.active;
  const hasAnyFilter = hasActiveChauffeurFilters(activeView);
  const showList = total > 0 || hasAnyFilter || hasActiveChauffeurFilters(view);
  const inviteOpen = !isOwnerDriver && new URLSearchParams(location.search).get("invite") === "1";
  const invitePath = fleetChauffeursPath(activeView, { invite: true });
  const pending = navigation.state !== "idle";
  const selectedChauffeur =
    selectedChauffeurRef === null
      ? null
      : (chauffeurs.find((chauffeur) => chauffeur.id === selectedChauffeurRef.id) ??
        chauffeurs.find((chauffeur) => chauffeur.email === selectedChauffeurRef.email) ??
        null);

  const updateView = (nextView: FleetChauffeursView) => {
    const normalized = { ...nextView, q: truncateFleetSearchQuery(nextView.q) };
    setPendingState(
      sameChauffeurView(normalized, view)
        ? null
        : { baseLoaded: view, inFlight: false, view: normalized },
    );
    setSearchParams(serializeFleetChauffeursView(normalized), {
      replace: true,
      preventScrollReset: true,
    });
  };

  const clearFilters = () => {
    updateView({
      q: "",
      status: null,
      from: null,
      to: null,
      page: 1,
    });
  };

  const handleSelectChauffeur = useCallback(
    (chauffeur: FleetOwnerChauffeur, trigger: HTMLElement) => {
      detailsTriggerRef.current = trigger;
      setSelectedChauffeurRef({ id: chauffeur.id, email: chauffeur.email });
    },
    [],
  );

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

      {showList ? (
        <ChauffeurList
          chauffeurs={chauffeurs}
          hasAnyFilter={hasAnyFilter}
          onClearFilters={clearFilters}
          onSelectChauffeur={handleSelectChauffeur}
          onUpdateView={updateView}
          total={total}
          totalPages={totalPages}
          view={activeView}
        />
      ) : (
        <FleetEmptyCard
          className="min-h-[428px]"
          title="Nothing to see yet"
          description={
            isOwnerDriver
              ? "You are currently the driver for this fleet."
              : "Your chauffeurs will appear here"
          }
        />
      )}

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
            void navigate(fleetChauffeursPath(activeView), {
              replace: true,
              preventScrollReset: true,
            });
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
