import type { SubmissionResult } from "@conform-to/react";
import { useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router";

import type { PublicAddon } from "~/api/addons/schema";
import type { BookingPricingPreview } from "~/api/bookings/schema";
import type { PublicCarDetail } from "~/api/cars/schema";
import type { PublicRates } from "~/api/rates/schema";
import { usePublicUser } from "~/auth/use-public-user";
import { composeAirportPickupAddress } from "~/booking/airport-pickup";
import { BookingCreditsControl } from "~/booking/booking-credits-control";
import {
  estimateBookingCost,
  overlayBookingCostPreview,
  pricingPreviewForSelection,
  resolvePlatformFeeRate,
  resolveVatRate,
} from "~/booking/booking-estimate";
import { nextToDateOnFromChange } from "~/booking/dates";
import { AIRPORT_PICKUP_BOOKING_TYPE } from "~/booking/types";
import { useBookingCredits } from "~/booking/use-booking-credits";
import { CarBookingPayForm } from "~/car/car-booking-pay-form";
import { CarBookingScheduleFields } from "~/car/car-booking-schedule-fields";
import { buildCurrentCarDetailSearchPath, parseCarDetailUrl } from "~/car/car-url";
import { useCarBookingCard } from "~/car/use-car-booking-card";
import { useAirportPickup } from "~/hooks/use-airport-pickup";
import { useBookingPricingPreview } from "~/hooks/use-booking-pricing-preview";
import { formatZonedDate, parseZonedCalendarDate } from "~/time/timezone";

interface CarBookingCardProps {
  readonly car: PublicCarDetail;
  readonly rates: PublicRates;
  readonly addons: PublicAddon[];
  readonly lastResult?: SubmissionResult<string[]>;
  readonly currentPricing?: BookingPricingPreview;
  readonly currentPricingSelectionKey?: string;
  readonly phoneVerificationResetKey?: string;
  readonly previewReferralCredit?: {
    readonly availableCredits: number;
    readonly creditLimit: number;
  };
}

function parseOptionalCalendarDate(value: string | null | undefined) {
  return value ? parseZonedCalendarDate(value) : undefined;
}

function formatOptionalCalendarDate(value: Date | undefined) {
  return value ? formatZonedDate(value) : "";
}

function useBookingResumeState(
  addons: readonly PublicAddon[],
  searchParams: URLSearchParams,
  isSignedIn: boolean,
) {
  const catalogKey = addons.map((addon) => addon.id).join("|");
  const [addonSelection, setAddonSelection] = useState(() => {
    const resumeIds = new Set(searchParams.getAll("addonIds"));
    return {
      catalogKey,
      ids: addons.filter((addon) => resumeIds.has(addon.id)).map((addon) => addon.id),
    };
  });
  const [resumeCredits] = useState(() => {
    const value = isSignedIn ? searchParams.get("useCredits") : null;
    if (!value || !/^\d+(?:\.\d{1,2})?$/.test(value)) {
      return 0;
    }

    const amount = Number(value);
    return Number.isFinite(amount) && amount <= 99_999_999.99 ? amount : 0;
  });

  return {
    resumeCredits,
    selectedAddonIds: addonSelection.catalogKey === catalogKey ? addonSelection.ids : [],
    setAddonSelected(addonId: string, selected: boolean) {
      setAddonSelection((current) => {
        const ids = current.catalogKey === catalogKey ? current.ids : [];
        return {
          catalogKey,
          ids: selected ? [...ids, addonId] : ids.filter((id) => id !== addonId),
        };
      });
    },
  };
}

function pricingPreviewInput(
  carId: string,
  card: ReturnType<typeof useCarBookingCard>,
  actionPreview: BookingPricingPreview | undefined,
  addonIds: readonly string[],
  useCredits: number,
  airportTiming: {
    readonly flightArrivalTime?: string;
    readonly driveTimeMinutes?: number;
  },
) {
  if (!card.hasCompleteDates || actionPreview) {
    return null;
  }

  return {
    carId,
    bookingType: card.bookingType,
    from: formatOptionalCalendarDate(card.fromDate),
    to: formatOptionalCalendarDate(card.toDate),
    pickupTime: card.pickupTime ?? "",
    flightArrivalTime: card.isAirportPickup ? airportTiming.flightArrivalTime : undefined,
    driveTimeMinutes: card.isAirportPickup ? airportTiming.driveTimeMinutes : undefined,
    addonIds,
    useCredits,
  };
}

const TRAILING_ZERO_CENTS = /\.00$/;

function priceAmount(label: string) {
  return label.replace(TRAILING_ZERO_CENTS, "");
}

function CarBookingCardPrice({
  showPromoPrice,
  listRateLabel,
  displayRateLabel,
  rateLabel,
  hasPromotion,
  promotionLabel,
  layout = "card",
}: {
  readonly showPromoPrice: boolean;
  readonly listRateLabel: string;
  readonly displayRateLabel: string;
  readonly rateLabel: string;
  readonly hasPromotion: boolean;
  readonly promotionLabel: string | null;
  readonly layout?: "card" | "mobile";
}) {
  const suffix = rateLabel.replace("/ ", "/");
  const saleClassName = showPromoPrice
    ? "font-semibold text-red-500"
    : "font-semibold text-gray-900";

  if (layout === "mobile") {
    return (
      <p
        className="flex flex-wrap items-baseline text-[16px] leading-6 tabular-nums"
        aria-live="polite"
      >
        {showPromoPrice ? (
          <span className="mr-2 font-medium text-gray-400 line-through">
            {priceAmount(listRateLabel)}
          </span>
        ) : null}
        <span className={saleClassName}>{priceAmount(displayRateLabel)}</span>
        <span className="ml-1 font-normal text-gray-500">{suffix}</span>
        {hasPromotion && promotionLabel ? <span className="sr-only">{promotionLabel}</span> : null}
      </p>
    );
  }

  return (
    <p
      className="flex flex-wrap items-baseline gap-2 text-xl leading-5 tabular-nums"
      aria-live="polite"
    >
      {showPromoPrice ? (
        <span className="font-medium text-gray-400 line-through">{listRateLabel}</span>
      ) : null}
      <span>
        <span className={saleClassName}>{displayRateLabel}</span>
        <span className="font-normal text-gray-500"> {suffix}</span>
      </span>
      {hasPromotion && promotionLabel ? <span className="sr-only">{promotionLabel}</span> : null}
    </p>
  );
}

function BookingCreditsSection({
  previewReferralCredit,
  previewCreditsEnabled,
  setPreviewCreditsEnabled,
  isSignedIn,
  bookingCredits,
  thisBookingCredits,
}: {
  readonly previewReferralCredit?: {
    readonly availableCredits: number;
    readonly creditLimit: number;
  };
  readonly previewCreditsEnabled: boolean;
  readonly setPreviewCreditsEnabled: (enabled: boolean) => void;
  readonly isSignedIn: boolean;
  readonly bookingCredits: ReturnType<typeof useBookingCredits>;
  readonly thisBookingCredits: number;
}) {
  if (previewReferralCredit) {
    return (
      <BookingCreditsControl
        availableCredits={previewReferralCredit.availableCredits}
        creditLimit={previewReferralCredit.creditLimit}
        checked={previewCreditsEnabled}
        onCheckedChange={setPreviewCreditsEnabled}
      />
    );
  }

  if (!isSignedIn || bookingCredits.availableCredits <= 0 || thisBookingCredits <= 0) {
    return null;
  }

  return (
    <BookingCreditsControl
      availableCredits={bookingCredits.availableCredits}
      creditLimit={thisBookingCredits}
      checked={bookingCredits.enabled}
      onCheckedChange={bookingCredits.setCreditsEnabled}
    />
  );
}

export function CarBookingCard({
  car,
  rates,
  addons,
  lastResult,
  currentPricing,
  currentPricingSelectionKey,
  phoneVerificationResetKey,
  previewReferralCredit,
}: CarBookingCardProps) {
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const query = parseCarDetailUrl(searchParams);
  const isSignedIn = usePublicUser() != null;
  const { resumeCredits, selectedAddonIds, setAddonSelected } = useBookingResumeState(
    addons,
    searchParams,
    isSignedIn,
  );
  const [previewCreditsEnabled, setPreviewCreditsEnabled] = useState(false);
  const initialFromDate = parseOptionalCalendarDate(query.search.from);
  const parsedToDate = parseOptionalCalendarDate(query.search.to);
  const initialToDate = nextToDateOnFromChange(query.bookingType, initialFromDate, parsedToDate);
  const airportSearch =
    query.bookingType === AIRPORT_PICKUP_BOOKING_TYPE ? query.search : undefined;
  const airportPickup = useAirportPickup({
    flightNumber: airportSearch?.flightNumber,
    date: airportSearch?.from,
    destination: airportSearch ? query.dropOffAddress : null,
    onFlightFound: (flight) => {
      const latest = parseCarDetailUrl(new URLSearchParams(window.location.search));

      navigate(
        buildCurrentCarDetailSearchPath(window.location.pathname, {
          ...latest,
          pickupAddress: composeAirportPickupAddress(flight),
          sameLocation: false,
          search: {
            ...latest.search,
            flightNumber: flight.flightNumber,
          },
        }),
        {
          replace: true,
          preventScrollReset: true,
        },
      );
    },
  });
  const card = useCarBookingCard({
    car,
    pathname: location.pathname,
    query,
    initialFromDate,
    initialToDate,
    initialPickupTime: query.search.pickupTime ?? undefined,
    initialFlightNumber: query.search.flightNumber ?? "",
    searchFlight: airportPickup.searchFlight,
    resetFlight: airportPickup.resetFlight,
    calculateDuration: airportPickup.calculateDuration,
    resetDuration: airportPickup.resetDuration,
  });
  const matchedActionPreview = pricingPreviewForSelection(
    currentPricing,
    currentPricingSelectionKey,
    {
      bookingType: card.bookingType,
      from: formatOptionalCalendarDate(card.fromDate),
      to: formatOptionalCalendarDate(card.toDate),
      pickupTime: card.pickupTime ?? "",
      addonIds: selectedAddonIds,
    },
  );
  const bookingCredits = useBookingCredits(
    isSignedIn ? (matchedActionPreview?.creditsUsed ?? resumeCredits) : 0,
    isSignedIn,
  );
  const requestedCredits = bookingCredits.requestedCredits;
  const actionPreview =
    matchedActionPreview?.creditsUsed === requestedCredits ? matchedActionPreview : undefined;
  const pricing = useBookingPricingPreview(
    pricingPreviewInput(car.id, card, actionPreview, selectedAddonIds, requestedCredits, {
      flightArrivalTime: airportPickup.flight?.arrivalTime,
      driveTimeMinutes: airportPickup.tripDuration?.durationMinutes,
    }),
  );
  const preview = actionPreview ?? pricing.preview;
  const applicableCreditsKey = [
    car.id,
    card.bookingType,
    formatOptionalCalendarDate(card.fromDate),
    formatOptionalCalendarDate(card.toDate),
    card.pickupTime ?? "",
    [...selectedAddonIds].sort().join(","),
  ].join("|");
  const [lastApplicableCredits, setLastApplicableCredits] = useState({
    key: "",
    amount: 0,
  });
  if (
    preview &&
    (lastApplicableCredits.key !== applicableCreditsKey ||
      lastApplicableCredits.amount !== preview.creditsApplicable)
  ) {
    setLastApplicableCredits({
      key: applicableCreditsKey,
      amount: preview.creditsApplicable,
    });
  }
  const thisBookingCredits = preview
    ? preview.creditsApplicable
    : pricing.isLoading && lastApplicableCredits.key === applicableCreditsKey
      ? lastApplicableCredits.amount
      : 0;
  const credits = (
    <BookingCreditsSection
      previewReferralCredit={previewReferralCredit}
      previewCreditsEnabled={previewCreditsEnabled}
      setPreviewCreditsEnabled={setPreviewCreditsEnabled}
      isSignedIn={isSignedIn}
      bookingCredits={bookingCredits}
      thisBookingCredits={thisBookingCredits}
    />
  );
  const estimate = estimateBookingCost({
    dayRate: car.dayRate,
    nightRate: car.nightRate,
    fullDayRate: car.fullDayRate,
    airportPickupRate: car.airportPickupRate,
    bookingType: card.bookingType,
    units: card.totalUnits,
    platformFeeRate: resolvePlatformFeeRate(rates.platformCustomerServiceFeeRatePercent),
    vatRate: resolveVatRate(rates.vatRatePercent),
    fuelUpgradeRate: car.fuelUpgradeRate ?? 0,
    pricingIncludesFuel: car.pricingIncludesFuel,
    promotion: car.promotion,
  });
  const price = (
    <CarBookingCardPrice
      showPromoPrice={card.view.showPromoPrice}
      listRateLabel={card.view.listRateLabel}
      displayRateLabel={card.view.displayRateLabel}
      rateLabel={card.view.rateLabel}
      hasPromotion={card.view.hasPromotion}
      promotionLabel={card.view.promotionLabel}
    />
  );
  const mobilePrice = (
    <CarBookingCardPrice
      layout="mobile"
      showPromoPrice={card.view.showPromoPrice}
      listRateLabel={card.view.listRateLabel}
      displayRateLabel={card.view.displayRateLabel}
      rateLabel={card.view.rateLabel}
      hasPromotion={card.view.hasPromotion}
      promotionLabel={card.view.promotionLabel}
    />
  );
  const schedule = (
    <CarBookingScheduleFields
      card={card}
      flight={airportPickup.flight}
      flightError={airportPickup.flightError}
      flightWarning={airportPickup.flightWarning}
      isValidatingFlight={airportPickup.isValidatingFlight}
    />
  );

  return (
    <>
      <div className="order-2 pr-6 pb-4 pl-4 lg:hidden">{mobilePrice}</div>
      <div className="order-4 px-4 lg:sticky lg:top-4 lg:order-none lg:col-start-2 lg:row-start-2 lg:self-start lg:px-0">
        <CarBookingPayForm
          key={phoneVerificationResetKey}
          carId={car.id}
          searchId={query.search.searchId}
          bookingType={card.bookingType}
          from={formatOptionalCalendarDate(card.fromDate)}
          to={formatOptionalCalendarDate(card.toDate)}
          pickupTime={card.pickupTime ?? ""}
          flightNumber={card.flightNumber}
          pickupAddress={card.pickupAddress}
          dropOffAddress={card.dropOffAddress}
          sameLocation={card.sameLocation}
          addons={addons}
          selectedAddonIds={selectedAddonIds}
          useCredits={requestedCredits}
          onAddonSelectionChange={setAddonSelected}
          cost={overlayBookingCostPreview(estimate, preview)}
          preview={preview}
          pricingError={bookingCredits.error ?? (actionPreview ? null : pricing.error)}
          isPricingLoading={(actionPreview ? false : pricing.isLoading) || bookingCredits.isLoading}
          lastResult={lastResult}
          price={price}
          schedule={schedule}
          credits={credits}
          tripArrivalTime={
            card.isAirportPickup && airportPickup.flight ? airportPickup.flight.arrivalTime : null
          }
          tripDuration={card.isAirportPickup ? airportPickup.tripDuration : null}
          tripDurationError={card.isAirportPickup ? airportPickup.tripDurationError : null}
          isFlightReady={
            !card.isAirportPickup ||
            Boolean(
              airportPickup.flight &&
                !airportPickup.flightError &&
                !airportPickup.isValidatingFlight &&
                !airportPickup.isCalculatingDuration &&
                !airportPickup.tripDurationError &&
                (!query.dropOffAddress?.trim() || airportPickup.tripDuration !== null),
            )
          }
        />
      </div>
    </>
  );
}
