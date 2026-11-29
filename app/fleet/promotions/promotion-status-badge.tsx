import { StatusBadge, type StatusBadgeTone } from "~/components/status-badge";
import type { PromotionStatus } from "./promotion";

const promotionStatusConfig: Readonly<
  Record<PromotionStatus, { readonly label: string; readonly tone: StatusBadgeTone }>
> = {
  active: { label: "Active", tone: "success" },
  upcoming: { label: "Upcoming", tone: "info" },
  expired: { label: "Expired", tone: "muted" },
  inactive: { label: "Inactive", tone: "danger" },
};

export function getPromotionStatusLabel(status: PromotionStatus) {
  return promotionStatusConfig[status].label;
}

export function PromotionStatusBadge({ status }: { readonly status: PromotionStatus }) {
  const config = promotionStatusConfig[status];

  return (
    <StatusBadge
      tone={config.tone}
      className="h-6 shrink-0 rounded-full px-2.5 text-xs leading-4 font-medium"
    >
      {config.label}
    </StatusBadge>
  );
}
