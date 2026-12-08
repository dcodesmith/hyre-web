import { getFormProps, type SubmissionResult, useForm } from "@conform-to/react";
import { parseWithZod } from "@conform-to/zod/v4";
import { type ReactNode, useRef } from "react";
import { Form, useLocation, useNavigation } from "react-router";
import type { PublicAddon } from "~/api/addons/schema";
import type { BookingPricingPreview } from "~/api/bookings/schema";
import type { TripDurationResponse } from "~/api/flights/schema";
import { PhoneVerification, PhoneVerificationRoot } from "~/auth/phone-verification";
import { authPath } from "~/auth/referer";
import { phoneVerificationFromProfile, usePhoneVerification } from "~/auth/use-phone-verification";
import { usePublicUser } from "~/auth/use-public-user";
import { type BookingAttempt, resolveBookingAttempt } from "~/booking/booking-attempt";
import { createBookingFormSchema } from "~/booking/booking-create-form-schema";
import {
  type BookingCostDisplay,
  canAuthorizeBookingPayment,
  expectedBookingTotalAmount,
} from "~/booking/booking-estimate";
import { BookingGuestFields } from "~/booking/booking-guest-fields";
import { AIRPORT_PICKUP_BOOKING_TYPE, type BookingType, NIGHT_BOOKING_TYPE } from "~/booking/types";
import { CarBookingAddons } from "~/car/car-booking-addons";
import { CarBookingCheckout } from "~/car/car-booking-checkout";

function isCarBookingSubmit(formAction: string | undefined) {
  if (!formAction) {
    return false;
  }

  const path = new URL(formAction, "https://tripdly.com").pathname;
  return path.startsWith("/cars/") || path.startsWith("/__visual/car");
}

export function CarBookingPayForm({
  carId,
  searchId,
  bookingType,
  from,
  to,
  pickupTime,
  flightNumber,
  pickupAddress,
  dropOffAddress,
  sameLocation,
  addons,
  selectedAddonIds,
  useCredits,
  onAddonSelectionChange,
  cost,
  preview,
  pricingError,
  isPricingLoading,
  lastResult,
  price,
  schedule,
  credits,
  tripArrivalTime,
  tripDuration,
  tripDurationError,
  isFlightReady = true,
}: {
  readonly carId: string;
  readonly searchId?: string | null;
  readonly bookingType: BookingType;
  readonly from: string;
  readonly to: string;
  readonly pickupTime: string;
  readonly flightNumber: string;
  readonly pickupAddress: string;
  readonly dropOffAddress: string;
  readonly sameLocation: boolean;
  readonly addons: PublicAddon[];
  readonly selectedAddonIds: readonly string[];
  readonly useCredits: number;
  readonly onAddonSelectionChange: (addonId: string, selected: boolean) => void;
  readonly cost: BookingCostDisplay;
  readonly preview: BookingPricingPreview | null;
  readonly pricingError: string | null;
  readonly isPricingLoading: boolean;
  readonly lastResult?: SubmissionResult<string[]>;
  readonly price: ReactNode;
  readonly schedule: ReactNode;
  readonly credits: ReactNode;
  readonly tripArrivalTime: string | null;
  readonly tripDuration: TripDurationResponse | null;
  readonly tripDurationError: string | null;
  readonly isFlightReady?: boolean;
}) {
  const location = useLocation();
  const navigation = useNavigation();
  const isSignedIn = usePublicUser() != null;
  const phoneVerification = usePhoneVerification(
    isSignedIn
      ? undefined
      : phoneVerificationFromProfile({ phoneNumber: null, phoneVerified: false }),
  );
  const schema = createBookingFormSchema(!isSignedIn);
  const idempotencyKeyRef = useRef<HTMLInputElement>(null);
  const attemptRef = useRef<BookingAttempt | null>(null);
  const [form, fields] = useForm({
    lastResult,
    shouldValidate: "onSubmit",
    shouldRevalidate: "onInput",
    onValidate({ formData }) {
      return parseWithZod(formData, { schema });
    },
  });
  const isPaying = navigation.formMethod === "POST" && isCarBookingSubmit(navigation.formAction);
  const hasResolvedAddresses =
    pickupAddress.trim().length > 0 && (sameLocation || dropOffAddress.trim().length > 0);
  const hasValidFlight = bookingType !== AIRPORT_PICKUP_BOOKING_TYPE || isFlightReady;
  const canPay =
    canAuthorizeBookingPayment(preview, isPricingLoading, pricingError) &&
    hasResolvedAddresses &&
    hasValidFlight &&
    phoneVerification.phoneVerified;
  const bookingErrors = [
    ...Object.values(fields).flatMap((field) => field.errors ?? []),
    ...(form.errors ?? []),
  ];

  const bookingActionQuery = new URLSearchParams(location.search).toString();

  return (
    <PhoneVerificationRoot>
      <Form
        method="post"
        action={
          bookingActionQuery ? `${location.pathname}?${bookingActionQuery}` : location.pathname
        }
        {...getFormProps(form)}
        onSubmitCapture={(event) => {
          if (!canPay) {
            event.preventDefault();
            return;
          }

          if (idempotencyKeyRef.current) {
            attemptRef.current = resolveBookingAttempt(
              attemptRef.current,
              new FormData(event.currentTarget),
            );
            idempotencyKeyRef.current.value = attemptRef.current.key;
          }
        }}
      >
        <input type="hidden" name="carId" value={carId} />
        {searchId ? <input type="hidden" name="searchId" value={searchId} /> : null}
        <input ref={idempotencyKeyRef} type="hidden" name="idempotencyKey" />
        <input
          type="hidden"
          name="expectedTotalAmount"
          value={expectedBookingTotalAmount(preview)}
        />
        <input type="hidden" name="bookingType" value={bookingType} />
        <input type="hidden" name="from" value={from} />
        <input type="hidden" name="to" value={to} />
        <input
          type="hidden"
          name="pickupTime"
          value={bookingType === NIGHT_BOOKING_TYPE ? "11 PM" : pickupTime}
        />
        <input type="hidden" name="flightNumber" value={flightNumber} />
        {bookingType === AIRPORT_PICKUP_BOOKING_TYPE && tripArrivalTime ? (
          <input type="hidden" name="flightArrivalTime" value={tripArrivalTime} />
        ) : null}
        {bookingType === AIRPORT_PICKUP_BOOKING_TYPE && tripDuration?.durationMinutes ? (
          <input
            type="hidden"
            name="driveTimeMinutes"
            value={String(tripDuration.durationMinutes)}
          />
        ) : null}
        <input type="hidden" name="pickupAddress" value={pickupAddress} />
        <input type="hidden" name="dropOffAddress" value={dropOffAddress} />
        <input type="hidden" name="sameLocation" value={sameLocation ? "true" : "false"} />
        <input type="hidden" name="useCredits" value={useCredits} />
        {!isSignedIn ? (
          <>
            <input
              type="hidden"
              name="phoneNumber"
              value={phoneVerification.result?.phoneNumber ?? ""}
            />
            <input
              type="hidden"
              name="phoneVerificationToken"
              value={phoneVerification.result?.verificationToken ?? ""}
            />
          </>
        ) : null}
        {bookingErrors.length > 0 ? (
          <span id={form.errorId} className="sr-only">
            {bookingErrors.join(" ")}
          </span>
        ) : null}

        <CarBookingCheckout
          price={price}
          schedule={schedule}
          tripArrivalTime={tripArrivalTime}
          tripDuration={tripDuration}
          tripDurationError={tripDurationError}
          bookingType={bookingType}
          checkout={{
            guest: isSignedIn ? null : (
              <BookingGuestFields
                fields={{
                  name: fields.name,
                  email: fields.email,
                }}
              />
            ),
            addons:
              addons.length > 0 ? (
                <CarBookingAddons
                  addons={addons}
                  selectedIds={selectedAddonIds}
                  onSelectionChange={onAddonSelectionChange}
                />
              ) : null,
            phone: <PhoneVerification phone={phoneVerification} hideWhenVerified />,
            credits,
            cost,
            pricingError,
            canPay,
            errorId: form.errorId,
            bookingErrors,
            isPaying,
            isSignedIn,
            signInHref: authPath("/auth", {
              redirectTo: `${location.pathname}${location.search}`,
            }),
          }}
        />
      </Form>
    </PhoneVerificationRoot>
  );
}
