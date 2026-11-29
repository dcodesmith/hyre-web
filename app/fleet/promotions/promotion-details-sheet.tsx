import { useFetcher } from "react-router";
import type { FleetOwnerPromotion } from "~/api/fleet/promotions/schema";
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
import { FleetDetailList, FleetDetailRow, FleetSheet } from "../fleet-sheet";
import {
  formatPromotionCarLabel,
  formatPromotionEndDate,
  formatPromotionStartDate,
  getPromotionStatus,
  getPromotionTitle,
} from "./promotion";
import type { PromotionActionData } from "./promotion-form-schema";
import { PromotionStatusBadge } from "./promotion-status-badge";

type PromotionDetailsSheetProps = {
  readonly now: string;
  readonly onCloseAutoFocus?: (event: Event) => void;
  readonly onOpenChange: (open: boolean) => void;
  readonly promotion: FleetOwnerPromotion | null;
};

function PromotionDetailsContent({
  now,
  promotion,
}: {
  readonly now: string;
  readonly promotion: FleetOwnerPromotion;
}) {
  const fetcher = useFetcher<PromotionActionData>();
  const isDeactivating = fetcher.state !== "idle";
  const status = getPromotionStatus(promotion, now);
  const title = getPromotionTitle(promotion);
  const deactivateFormId = `deactivate-${promotion.id}`;

  return (
    <div className="mt-8 flex flex-col gap-14">
      <div className="space-y-4">
        <FleetDetailList>
          <FleetDetailRow label="Promotion name" value={title} />
          <FleetDetailRow
            label="Cars included"
            value={formatPromotionCarLabel(promotion.car, { includeRegistration: true })}
          />
          <FleetDetailRow
            label="Discount"
            value={`${promotion.discountValue}%`}
            valueClassName="tabular-nums"
          />
          <FleetDetailRow label="Status" value={<PromotionStatusBadge status={status} />} />
          <FleetDetailRow
            label="Start date"
            value={formatPromotionStartDate(promotion.startDate)}
            valueClassName="tabular-nums"
          />
          <FleetDetailRow
            label="End date"
            value={formatPromotionEndDate(promotion.endDate)}
            valueClassName="tabular-nums"
          />
        </FleetDetailList>

        {fetcher.data?.error ? (
          <p role="alert" className="text-sm text-destructive">
            {fetcher.data.error}
          </p>
        ) : null}
      </div>

      {promotion.isActive ? (
        <div>
          <fetcher.Form id={deactivateFormId} method="post">
            <input type="hidden" name="intent" value="deactivate" />
            <input type="hidden" name="promotionId" value={promotion.id} />
          </fetcher.Form>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button type="button" className="h-12 w-full rounded-md" disabled={isDeactivating}>
                {isDeactivating ? "Deactivating…" : "Deactivate promotion"}
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Deactivate {title}?</AlertDialogTitle>
                <AlertDialogDescription>
                  This promotion will stop applying to new bookings. You cannot reactivate it.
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
        </div>
      ) : null}
    </div>
  );
}

export function PromotionDetailsSheet({
  now,
  onCloseAutoFocus,
  onOpenChange,
  promotion,
}: PromotionDetailsSheetProps) {
  return (
    <FleetSheet
      open={promotion !== null}
      onOpenChange={onOpenChange}
      onCloseAutoFocus={onCloseAutoFocus}
      title="Promotion details"
      description="Review promotion schedule, included cars, and status."
    >
      {promotion ? (
        <PromotionDetailsContent key={promotion.id} now={now} promotion={promotion} />
      ) : null}
    </FleetSheet>
  );
}
