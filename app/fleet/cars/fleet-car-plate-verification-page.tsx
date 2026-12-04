import { getFormProps, getInputProps, useForm } from "@conform-to/react";
import { getZodConstraint, parseWithZod } from "@conform-to/zod/v4";
import { TriangleAlertIcon } from "lucide-react";
import { useState } from "react";
import { Form, Link, useNavigation } from "react-router";

import type { FleetVehicleVerification } from "~/api/fleet/cars/onboarding-schema";
import { FormError } from "~/components/forms/form-primitives";
import { Alert, AlertDescription, AlertTitle } from "~/components/ui/alert";
import { Button } from "~/components/ui/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "~/components/ui/field";
import { Input } from "~/components/ui/input";
import {
  carOnboardingPlateFormSchema,
  type NewFleetCarActionData,
} from "./car-onboarding-form-schema";
import { FleetCarWizardShell } from "./fleet-car-wizard-shell";

type PageProps = {
  readonly actionData?: NewFleetCarActionData;
  readonly idempotencyKey: string;
  readonly verifying?: boolean;
};

type ConfirmationChoice = "yes" | "no";

function VehicleDetailRow({
  label,
  value,
  valueClassName,
}: {
  readonly label: string;
  readonly value: string | number;
  readonly valueClassName?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-4 p-4 text-sm leading-5">
      <dt className="shrink-0 text-muted-foreground">{label}</dt>
      <dd className={`min-w-0 text-right font-medium text-foreground ${valueClassName ?? ""}`}>
        {value}
      </dd>
    </div>
  );
}

function VerifiedVehicleConfirmation({
  creatingDraft,
  draftError,
  verification,
}: {
  readonly creatingDraft: boolean;
  readonly draftError?: string;
  readonly verification: FleetVehicleVerification;
}) {
  const [choice, setChoice] = useState<ConfirmationChoice>("yes");
  const vehicle = verification.vehicle;
  const vehicleName = `${vehicle.make ?? "Unknown"} ${vehicle.model ?? ""}`.trim();

  return (
    <section className="flex flex-col gap-10" role="status" aria-live="polite">
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-0.5">
          <h3 className="text-xl leading-7 font-semibold text-foreground">Vehicle Details</h3>
          <p className="text-sm leading-5 text-muted-foreground">
            Confirm your details before you proceed
          </p>
        </div>

        <dl className="divide-y divide-border rounded-sm border border-border bg-background">
          <VehicleDetailRow label="Vehicle" value={vehicleName} />
          <VehicleDetailRow label="Plate number" value={vehicle.plateNumber} />
          <VehicleDetailRow label="Color" value={vehicle.color ?? "Unknown"} />
          <VehicleDetailRow label="Year" value={vehicle.year ?? "Unknown"} />
          <VehicleDetailRow
            label="Chassis number"
            value={vehicle.chassisNumber ?? "Unknown"}
            valueClassName="break-all"
          />
          {vehicle.passengerCapacity != null ? (
            <VehicleDetailRow label="No of seats" value={vehicle.passengerCapacity} />
          ) : null}
        </dl>

        <fieldset className="flex flex-col gap-3">
          <legend className="mb-3 text-sm leading-5 font-semibold text-foreground">
            Are these the correct details for this car?
          </legend>
          <label className="flex cursor-pointer touch-manipulation items-center gap-2.5 text-sm text-foreground">
            <input
              type="radio"
              name="confirmVehicle"
              value="yes"
              checked={choice === "yes"}
              onChange={() => setChoice("yes")}
              className="size-4 accent-foreground"
            />
            <span>Yes, add this car</span>
          </label>
          <label className="flex cursor-pointer touch-manipulation items-center gap-2.5 text-sm text-foreground">
            <input
              type="radio"
              name="confirmVehicle"
              value="no"
              checked={choice === "no"}
              onChange={() => setChoice("no")}
              className="size-4 accent-foreground"
            />
            <span>No, check another car</span>
          </label>
        </fieldset>

        {draftError ? (
          <Alert variant="destructive">
            <TriangleAlertIcon aria-hidden="true" />
            <AlertTitle>Unable to save this car</AlertTitle>
            <AlertDescription>{draftError}</AlertDescription>
          </Alert>
        ) : null}
      </div>

      {choice === "yes" ? (
        <Form method="post">
          <input type="hidden" name="intent" value="create-draft" />
          <input type="hidden" name="verificationId" value={verification.id} />
          <Button type="submit" disabled={creatingDraft} className="h-12 w-full rounded-md">
            {creatingDraft ? "Continuing…" : "Continue"}
          </Button>
        </Form>
      ) : (
        <Button asChild className="h-12 w-full rounded-md">
          <Link to="/fleet-owner/cars/new">Continue</Link>
        </Button>
      )}
    </section>
  );
}

export function FleetCarPlateVerificationPage({
  actionData,
  idempotencyKey,
  verifying: verifyingOverride,
}: PageProps) {
  const navigation = useNavigation();
  const intent = navigation.formData?.get("intent");
  const verifying = verifyingOverride ?? intent === "verify-plate";
  const verification = actionData?.verification;
  const [form, fields] = useForm({
    id: "fleet-car-plate-verification",
    lastResult: actionData?.submission,
    constraint: getZodConstraint(carOnboardingPlateFormSchema),
    shouldValidate: "onSubmit",
    shouldRevalidate: "onInput",
    onValidate({ formData }) {
      return parseWithZod(formData, { schema: carOnboardingPlateFormSchema });
    },
  });

  return (
    <FleetCarWizardShell
      header={{
        progress: 25,
        stepLabel: "Vehicle Information",
        stepNumber: 1,
        title: "Add a verified car",
      }}
    >
      {verification?.eligibility.isEligible ? (
        <VerifiedVehicleConfirmation
          creatingDraft={intent === "create-draft"}
          draftError={actionData?.error}
          verification={verification}
        />
      ) : (
        <Form
          key={idempotencyKey}
          method="post"
          {...getFormProps(form)}
          aria-busy={verifying || undefined}
          className="flex flex-col gap-14"
        >
          <div className="flex flex-col gap-5">
            <div className="flex flex-col gap-0.5">
              <h3 className="text-xl leading-7 font-semibold text-foreground">Verify your car</h3>
              <p className="text-sm leading-5 text-muted-foreground">
                Use the plate and 17 character chassis number shown on your vehicle documents
              </p>
            </div>

            <input type="hidden" name="intent" value="verify-plate" />
            <input type="hidden" name="idempotencyKey" value={idempotencyKey} />

            <Field data-invalid={Boolean(fields.plateNumber.errors)}>
              <FieldLabel htmlFor={fields.plateNumber.id}>Plate number</FieldLabel>
              <Input
                {...getInputProps(fields.plateNumber, { type: "text" })}
                className="h-10 rounded-sm"
                placeholder="Enter plate number"
                autoCapitalize="characters"
                autoComplete="off"
                spellCheck={false}
                aria-invalid={fields.plateNumber.errors ? true : undefined}
              />
              <FieldDescription className="text-xs">Examples: ABC-234XY</FieldDescription>
              <FieldError
                id={fields.plateNumber.errorId}
                errors={fields.plateNumber.errors?.map((message) => ({ message }))}
              />
            </Field>

            <Field data-invalid={Boolean(fields.chassisNumber.errors)}>
              <FieldLabel htmlFor={fields.chassisNumber.id}>Chassis number</FieldLabel>
              <Input
                {...getInputProps(fields.chassisNumber, { type: "text" })}
                className="h-10 rounded-sm"
                placeholder="Enter chassis number"
                autoCapitalize="characters"
                autoComplete="off"
                spellCheck={false}
                aria-invalid={fields.chassisNumber.errors ? true : undefined}
              />
              <FieldDescription className="text-xs">
                VINs exclude the letters I, O and Q
              </FieldDescription>
              <FieldError
                id={fields.chassisNumber.errorId}
                errors={fields.chassisNumber.errors?.map((message) => ({ message }))}
              />
            </Field>

            <FormError id={form.errorId} errors={form.errors} />
            {actionData?.error ? (
              <Alert variant="destructive">
                <TriangleAlertIcon aria-hidden="true" />
                <AlertTitle>Unable to continue</AlertTitle>
                <AlertDescription>{actionData.error}</AlertDescription>
              </Alert>
            ) : null}
          </div>

          <Button type="submit" disabled={verifying} className="h-12 w-full rounded-md">
            {verifying ? "Verifying vehicle…" : "Verify vehicle"}
          </Button>
        </Form>
      )}
    </FleetCarWizardShell>
  );
}
