import { type FieldMetadata, getFormProps, getInputProps, useForm } from "@conform-to/react";
import { getZodConstraint, parseWithZod } from "@conform-to/zod/v4";
import { useState } from "react";
import { Form, useNavigation } from "react-router";

import type { FleetCar } from "~/api/fleet/cars/schema";
import { FormError } from "~/components/forms/form-primitives";
import { Button } from "~/components/ui/button";
import { Checkbox } from "~/components/ui/checkbox";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "~/components/ui/field";
import { Input } from "~/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/components/ui/select";
import {
  carOnboardingPricingFormSchema,
  type FleetCarOnboardingActionData,
} from "./car-onboarding-form-schema";
import { getFleetCarServiceTierLabel, getFleetCarVehicleTypeLabel } from "./fleet-car";

const VEHICLE_TYPES = ["SEDAN", "SUV", "VAN", "CROSSOVER"] as const;
const SERVICE_TIERS = ["STANDARD", "EXECUTIVE", "LUXURY", "ULTRA_LUXURY"] as const;

type Props = {
  readonly actionData?: FleetCarOnboardingActionData;
  readonly car: FleetCar;
};

function RateField({
  description,
  field,
  label,
}: {
  readonly description?: string;
  readonly field: FieldMetadata;
  readonly label: string;
}) {
  return (
    <Field data-invalid={Boolean(field.errors)}>
      <FieldLabel htmlFor={field.id}>{label}</FieldLabel>
      <Input
        {...getInputProps(field, { type: "number" })}
        className="h-10 rounded-sm"
        inputMode="numeric"
        autoComplete="off"
        min={1}
        placeholder="Enter amount"
        aria-invalid={field.errors ? true : undefined}
      />
      {description ? <FieldDescription className="text-xs">{description}</FieldDescription> : null}
      <FieldError id={field.errorId} errors={field.errors?.map((message) => ({ message }))} />
    </Field>
  );
}

function EnumSelectField({
  defaultValue,
  field,
  label,
  options,
}: {
  readonly defaultValue: string;
  readonly field: FieldMetadata<string>;
  readonly label: string;
  readonly options: ReadonlyArray<{ readonly value: string; readonly label: string }>;
}) {
  return (
    <Field data-invalid={Boolean(field.errors)}>
      <FieldLabel htmlFor={field.id}>{label}</FieldLabel>
      <Select
        key={field.key}
        name={field.name}
        defaultValue={typeof field.initialValue === "string" ? field.initialValue : defaultValue}
      >
        <SelectTrigger
          id={field.id}
          className="w-full rounded-sm data-[size=default]:h-10"
          aria-invalid={field.errors ? true : undefined}
          aria-describedby={field.errors ? field.errorId : undefined}
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <FieldError id={field.errorId} errors={field.errors?.map((message) => ({ message }))} />
    </Field>
  );
}

export function CarPricingStep({ actionData, car }: Props) {
  const navigation = useNavigation();
  const pending =
    navigation.formMethod != null && navigation.formData?.get("intent") === "save-pricing";
  const [form, fields] = useForm({
    id: "fleet-car-onboarding-pricing",
    lastResult: actionData?.intent === "save-pricing" ? actionData.submission : null,
    constraint: getZodConstraint(carOnboardingPricingFormSchema),
    shouldValidate: "onSubmit",
    shouldRevalidate: "onInput",
    defaultValue: {
      hourlyRate: car.hourlyRate == null ? "" : String(car.hourlyRate),
      dayRate: car.dayRate == null ? "" : String(car.dayRate),
      nightRate: car.nightRate == null ? "" : String(car.nightRate),
      fullDayRate: car.fullDayRate == null ? "" : String(car.fullDayRate),
      airportPickupRate: car.airportPickupRate == null ? "" : String(car.airportPickupRate),
      fuelUpgradeRate: car.fuelUpgradeRate == null ? "" : String(car.fuelUpgradeRate),
      pricingIncludesFuel: car.pricingIncludesFuel ? "on" : "",
      vehicleType: car.vehicleType,
      serviceTier: car.serviceTier,
      passengerCapacity: car.passengerCapacity == null ? "" : String(car.passengerCapacity),
    },
    onValidate({ formData }) {
      return parseWithZod(formData, { schema: carOnboardingPricingFormSchema });
    },
  });
  const [includesFuel, setIncludesFuel] = useState(
    actionData?.intent === "save-pricing"
      ? actionData.submission?.initialValue?.pricingIncludesFuel === "on"
      : car.pricingIncludesFuel,
  );

  return (
    <Form method="post" {...getFormProps(form)} className="flex flex-col gap-12">
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-0.5">
          <h3 className="text-xl leading-7 font-semibold text-foreground">Pricing setup</h3>
          <p className="text-sm leading-5 text-muted-foreground">
            Set the base rates customers will see for this car
          </p>
        </div>

        <input type="hidden" name="intent" value="save-pricing" />

        <div className="grid grid-cols-2 gap-4">
          <EnumSelectField
            defaultValue={car.vehicleType}
            field={fields.vehicleType}
            label="Vehicle type"
            options={VEHICLE_TYPES.map((value) => ({
              value,
              label: getFleetCarVehicleTypeLabel(value),
            }))}
          />
          <EnumSelectField
            defaultValue={car.serviceTier}
            field={fields.serviceTier}
            label="Service tier"
            options={SERVICE_TIERS.map((value) => ({
              value,
              label: getFleetCarServiceTierLabel(value),
            }))}
          />
        </div>

        <Field data-invalid={Boolean(fields.passengerCapacity.errors)}>
          <FieldLabel htmlFor={fields.passengerCapacity.id}>Passenger capacity</FieldLabel>
          <Input
            {...getInputProps(fields.passengerCapacity, { type: "number" })}
            className="h-10 rounded-sm read-only:bg-muted/40"
            inputMode="numeric"
            autoComplete="off"
            min={4}
            max={60}
            readOnly={car.passengerCapacity != null}
            aria-invalid={fields.passengerCapacity.errors ? true : undefined}
          />
          <FieldDescription className="text-xs">
            {car.passengerCapacity == null
              ? "Required. Enter how many passengers this car seats."
              : "Confirmed from vehicle check and cannot be changed"}
          </FieldDescription>
          <FieldError
            id={fields.passengerCapacity.errorId}
            errors={fields.passengerCapacity.errors?.map((message) => ({ message }))}
          />
        </Field>

        <RateField field={fields.hourlyRate} label="Hourly rate" />

        <div className="grid grid-cols-2 gap-4">
          <RateField field={fields.dayRate} label="Daily rate (12 hours)" />
          <RateField field={fields.fullDayRate} label="Full day rate (24 hours)" />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <RateField field={fields.nightRate} label="Night rate (11pm to 5am)" />
          <RateField field={fields.airportPickupRate} label="Airport pickup rate" />
        </div>

        <Field orientation="horizontal">
          <input
            type="hidden"
            name={fields.pricingIncludesFuel.name}
            value={includesFuel ? "on" : ""}
          />
          <Checkbox
            id={fields.pricingIncludesFuel.id}
            checked={includesFuel}
            onCheckedChange={(checked) => setIncludesFuel(checked === true)}
          />
          <FieldContent>
            <FieldLabel htmlFor={fields.pricingIncludesFuel.id} className="font-normal">
              Pricing includes fuel
            </FieldLabel>
          </FieldContent>
        </Field>

        {includesFuel ? (
          <input type="hidden" name={fields.fuelUpgradeRate.name} value="" />
        ) : (
          <RateField
            description="Required when base price excludes fuel"
            field={fields.fuelUpgradeRate}
            label="Fuel upgrade rate"
          />
        )}

        <FormError id={form.errorId} errors={form.errors} />
      </div>

      <Button
        type="submit"
        disabled={pending}
        aria-live="polite"
        className="h-12 w-full rounded-md"
      >
        {pending ? "Submitting details…" : "Submit details"}
      </Button>
    </Form>
  );
}
