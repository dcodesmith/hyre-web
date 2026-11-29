import { XIcon } from "lucide-react";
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
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "~/components/ui/sheet";
import { useIsMobile } from "~/hooks/use-mobile";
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
        <dl className="divide-y divide-border rounded-sm border bg-card px-4">
          <div className="flex items-center justify-between gap-4 py-4 text-sm leading-5">
            <dt className="text-muted-foreground">Promotion name</dt>
            <dd className="min-w-0 truncate text-right font-medium text-foreground">{title}</dd>
          </div>
          <div className="flex items-center justify-between gap-4 py-4 text-sm leading-5">
            <dt className="text-muted-foreground">Cars included</dt>
            <dd className="min-w-0 truncate text-right font-medium text-foreground">
              {formatPromotionCarLabel(promotion.car, { includeRegistration: true })}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-4 py-4 text-sm leading-5">
            <dt className="text-muted-foreground">Discount</dt>
            <dd className="font-medium tabular-nums text-foreground">{promotion.discountValue}%</dd>
          </div>
          <div className="flex items-center justify-between gap-4 py-4 text-sm leading-5">
            <dt className="text-muted-foreground">Status</dt>
            <dd>
              <PromotionStatusBadge status={status} />
            </dd>
          </div>
          <div className="flex items-center justify-between gap-4 py-4 text-sm leading-5">
            <dt className="text-muted-foreground">Start date</dt>
            <dd className="font-medium tabular-nums text-foreground">
              {formatPromotionStartDate(promotion.startDate)}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-4 py-4 text-sm leading-5">
            <dt className="text-muted-foreground">End date</dt>
            <dd className="font-medium tabular-nums text-foreground">
              {formatPromotionEndDate(promotion.endDate)}
            </dd>
          </div>
        </dl>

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
  const isMobile = useIsMobile();

  return (
    <Sheet open={promotion !== null} onOpenChange={onOpenChange}>
      <SheetContent
        side={isMobile ? "bottom" : "right"}
        showCloseButton={false}
        onCloseAutoFocus={onCloseAutoFocus}
        className={
          isMobile
            ? "max-h-[92svh] gap-0 overflow-y-auto rounded-t-2xl px-5 py-8"
            : "gap-0 overflow-y-auto px-5 py-8 data-[side=right]:inset-y-6 data-[side=right]:right-6 data-[side=right]:h-[calc(100%-3rem)] data-[side=right]:w-[calc(100%-3rem)] data-[side=right]:rounded-lg data-[side=right]:border data-[side=right]:sm:max-w-[480px]"
        }
      >
        <SheetHeader className="flex-row items-center justify-between gap-4 p-0">
          <div>
            <SheetTitle className="text-xl leading-7 font-semibold md:text-2xl md:leading-8">
              Promotion details
            </SheetTitle>
            <SheetDescription className="sr-only">
              Review promotion schedule, included cars, and status.
            </SheetDescription>
          </div>
          <SheetClose asChild>
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="size-8 shrink-0 rounded-full"
            >
              <XIcon className="size-4" aria-hidden="true" />
              <span className="sr-only">Close</span>
            </Button>
          </SheetClose>
        </SheetHeader>
        {promotion ? (
          <PromotionDetailsContent key={promotion.id} now={now} promotion={promotion} />
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
