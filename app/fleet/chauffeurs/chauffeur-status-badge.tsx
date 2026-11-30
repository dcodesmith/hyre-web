import type { ChauffeurVerificationStatus, FleetOwnerChauffeur } from "~/api/chauffeurs/schema";
import { StatusBadge, type StatusBadgeTone } from "~/components/status-badge";

const chauffeurStatusConfig: Readonly<
  Record<ChauffeurVerificationStatus, { readonly label: string; readonly tone: StatusBadgeTone }>
> = {
  INVITED: { label: "Invited", tone: "info" },
  CONSENTED: { label: "Consent complete", tone: "info" },
  PHONE_VERIFIED: { label: "Phone verified", tone: "warning" },
  IDENTITY_VERIFIED: { label: "Identity verified", tone: "warning" },
  APPROVED: { label: "Verified", tone: "success" },
};

export function getChauffeurStatusMeta(
  chauffeur: Pick<FleetOwnerChauffeur, "canReinvite" | "isActive" | "status">,
): { readonly label: string; readonly tone: StatusBadgeTone } {
  if (chauffeur.status === "APPROVED" && !chauffeur.isActive) {
    return { label: "Inactive", tone: "muted" };
  }

  if (chauffeur.canReinvite) {
    return { label: "Invite expired", tone: "muted" };
  }

  return chauffeurStatusConfig[chauffeur.status];
}

export function ChauffeurStatusBadge({
  chauffeur,
}: {
  readonly chauffeur: Pick<FleetOwnerChauffeur, "canReinvite" | "isActive" | "status">;
}) {
  const { label, tone } = getChauffeurStatusMeta(chauffeur);

  return (
    <StatusBadge
      tone={tone}
      className="h-6 shrink-0 rounded-full px-2.5 text-xs leading-4 font-medium"
    >
      {label}
    </StatusBadge>
  );
}
