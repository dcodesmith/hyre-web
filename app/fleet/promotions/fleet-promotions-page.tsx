import { PlusIcon } from "lucide-react";
import { useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import type { FleetOwnerPromotion } from "~/api/fleet/promotions/schema";
import { Button } from "~/components/ui/button";
import { Card, CardContent } from "~/components/ui/card";
import { FleetEmptyIllustration } from "../fleet-empty-illustration";
import { CreatePromotionSheet, type PromotionCarOption } from "./create-promotion-sheet";
import { PromotionDetailsSheet } from "./promotion-details-sheet";
import type { PromotionActionData } from "./promotion-form-schema";
import { PromotionsTable } from "./promotions-table";
import {
  type PromotionsView,
  parsePromotionsView,
  serializePromotionsView,
} from "./promotions-url";

type FleetPromotionsPageProps = {
  readonly actionData?: PromotionActionData;
  readonly cars: readonly PromotionCarOption[];
  readonly now: string;
  readonly promotions: FleetOwnerPromotion[];
};

export function FleetPromotionsPage({
  actionData,
  cars,
  now,
  promotions,
}: FleetPromotionsPageProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedPromotionId, setSelectedPromotionId] = useState<string | null>(null);
  const createTriggerRef = useRef<HTMLAnchorElement | null>(null);
  const detailsTriggerRef = useRef<HTMLElement | null>(null);
  const view = parsePromotionsView(searchParams);
  const createSubmission = actionData?.intent === "create" ? actionData.submission : undefined;

  const selectedPromotion =
    selectedPromotionId === null
      ? null
      : (promotions.find((promotion) => promotion.id === selectedPromotionId) ?? null);

  const updateView = (nextView: PromotionsView) => {
    setSearchParams(serializePromotionsView(nextView), {
      replace: true,
      preventScrollReset: true,
    });
  };

  const clearFilters = () => {
    updateView({
      ...view,
      q: "",
      status: null,
      from: null,
      to: null,
      page: 1,
    });
  };

  return (
    <section aria-labelledby="fleet-promotions-heading" className="space-y-6">
      <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2
            id="fleet-promotions-heading"
            className="text-2xl leading-8 font-semibold tracking-tight text-foreground md:text-[30px] md:leading-none"
          >
            Promotions
          </h2>
          <p className="mt-0.5 text-sm leading-5 text-muted-foreground">
            Create discounts for individual cars or your entire fleet.
          </p>
        </div>

        <Button asChild className="h-12 rounded-md px-4">
          <Link
            ref={createTriggerRef}
            to={`?${serializePromotionsView({ ...view, create: true })}`}
            replace
            preventScrollReset
          >
            <PlusIcon data-icon="inline-start" aria-hidden="true" />
            Create promotion
          </Link>
        </Button>
      </div>

      {promotions.length > 0 ? (
        <PromotionsTable
          now={now}
          promotions={promotions}
          view={view}
          onUpdateView={updateView}
          onClearFilters={clearFilters}
          onSelectPromotion={(promotion, trigger) => {
            detailsTriggerRef.current = trigger;
            setSelectedPromotionId(promotion.id);
          }}
        />
      ) : (
        <Card className="rounded-lg py-0">
          <CardContent className="flex min-h-[428px] flex-col items-center justify-center gap-8 px-6 py-12 text-center">
            <FleetEmptyIllustration className="h-[112px] w-[132px]" />
            <div className="space-y-0.5">
              <h3 className="text-base leading-6 font-semibold text-foreground">
                Nothing to see yet
              </h3>
              <p className="text-sm leading-5 text-muted-foreground">
                Your promotions will appear here
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      <CreatePromotionSheet
        cars={cars}
        lastResult={createSubmission}
        open={view.create}
        onCloseAutoFocus={(event) => {
          if (createTriggerRef.current?.isConnected) {
            event.preventDefault();
            createTriggerRef.current.focus();
          }
        }}
        onOpenChange={(open) => updateView({ ...view, create: open })}
      />

      <PromotionDetailsSheet
        now={now}
        promotion={selectedPromotion}
        onCloseAutoFocus={(event) => {
          if (detailsTriggerRef.current?.isConnected) {
            event.preventDefault();
            detailsTriggerRef.current.focus();
          }
        }}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedPromotionId(null);
          }
        }}
      />
    </section>
  );
}
