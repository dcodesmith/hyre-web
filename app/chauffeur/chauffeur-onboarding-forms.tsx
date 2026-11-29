import { getFormProps, getInputProps, useForm } from "@conform-to/react";
import { getZodConstraint, parseWithZod } from "@conform-to/zod/v4";
import { Form, Link, useNavigation } from "react-router";
import { AuthCheckbox } from "~/auth/auth-form-primitives";
import { FormError } from "~/components/forms/form-primitives";
import { SelfieField } from "~/components/forms/selfie-field";
import { Button } from "~/components/ui/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "~/components/ui/field";
import { Input } from "~/components/ui/input";
import { Separator } from "~/components/ui/separator";
import {
  type ChauffeurOnboardingActionData,
  chauffeurConsentFormSchema,
  chauffeurDrivingFormSchema,
  chauffeurNinFormSchema,
  chauffeurSelfieFormSchema,
} from "./chauffeur-onboarding-form-schema";
import { ChauffeurStepHeading } from "./chauffeur-phone-forms";

export function ChauffeurConsentForm({
  actionData,
}: {
  readonly actionData?: ChauffeurOnboardingActionData;
}) {
  const navigation = useNavigation();
  const pending =
    navigation.formMethod != null && navigation.formData?.get("intent") === "accept-consent";
  const [form, fields] = useForm({
    id: "chauffeur-consent",
    lastResult: actionData?.intent === "accept-consent" ? actionData.submission : null,
    constraint: getZodConstraint(chauffeurConsentFormSchema),
    shouldValidate: "onSubmit",
    shouldRevalidate: "onInput",
    onValidate({ formData }) {
      return parseWithZod(formData, { schema: chauffeurConsentFormSchema });
    },
  });

  return (
    <Form method="post" {...getFormProps(form)} className="flex flex-col gap-14">
      <input type="hidden" name="intent" value="accept-consent" />
      <div className="flex flex-col gap-5">
        <Separator />
        <ChauffeurStepHeading
          title="Consent"
          description="Review how Tripdly will verify your identity and driving credentials"
        />
        <div className="flex flex-col gap-5 pt-1">
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor={fields.termsAccepted.id}
              className="flex cursor-pointer items-start gap-3"
            >
              <AuthCheckbox
                {...getInputProps(fields.termsAccepted, { type: "checkbox", value: "on" })}
                className={fields.termsAccepted.errors ? "border-destructive" : undefined}
              />
              <span className="text-sm font-medium leading-5 text-foreground">
                I agree to Tripdly&apos;s{" "}
                <Link className="underline" to="/terms" target="_blank" rel="noreferrer">
                  Terms of Service
                </Link>
              </span>
            </label>
            <FieldError
              id={fields.termsAccepted.errorId}
              errors={fields.termsAccepted.errors?.map((message) => ({ message }))}
              className="text-xs"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor={fields.privacyAccepted.id}
              className="flex cursor-pointer items-start gap-3"
            >
              <AuthCheckbox
                {...getInputProps(fields.privacyAccepted, { type: "checkbox", value: "on" })}
                className={fields.privacyAccepted.errors ? "border-destructive" : undefined}
              />
              <span className="text-sm font-medium leading-5 text-foreground">
                I agree to the{" "}
                <Link className="underline" to="/privacy" target="_blank" rel="noreferrer">
                  Privacy Policy
                </Link>{" "}
                and consent to identity and driving checks
              </span>
            </label>
            <FieldError
              id={fields.privacyAccepted.errorId}
              errors={fields.privacyAccepted.errors?.map((message) => ({ message }))}
              className="text-xs"
            />
          </div>
        </div>
        <FormError id={form.errorId} errors={form.errors} />
        {actionData?.intent === "accept-consent" && actionData.error ? (
          <FormError id="consent-error" errors={[actionData.error]} />
        ) : null}
      </div>

      <Button
        type="submit"
        className="h-12 w-full rounded-md"
        disabled={pending}
        aria-live="polite"
      >
        {pending ? "Saving…" : "Agree and continue"}
      </Button>
    </Form>
  );
}

export function ChauffeurNinForm({
  actionData,
  idempotencyKey,
}: {
  readonly actionData?: ChauffeurOnboardingActionData;
  readonly idempotencyKey: string;
}) {
  const navigation = useNavigation();
  const pending =
    navigation.formMethod != null && navigation.formData?.get("intent") === "verify-nin";
  const [form, fields] = useForm({
    id: "chauffeur-nin",
    lastResult: actionData?.intent === "verify-nin" ? actionData.submission : null,
    constraint: getZodConstraint(chauffeurNinFormSchema),
    shouldValidate: "onSubmit",
    shouldRevalidate: "onInput",
    onValidate({ formData }) {
      return parseWithZod(formData, { schema: chauffeurNinFormSchema });
    },
  });

  const ninActionError = actionData?.intent === "verify-nin" ? actionData.error : undefined;
  const ninErrors = [...(fields.nin.errors ?? []), ...(ninActionError ? [ninActionError] : [])];
  const hasNinError = ninErrors.length > 0;
  const ninInputProps = getInputProps(fields.nin, { type: "text" });

  return (
    <Form method="post" {...getFormProps(form)} className="flex flex-col gap-14">
      <input type="hidden" name="intent" value="verify-nin" />
      <input type="hidden" name="idempotencyKey" value={idempotencyKey} />
      <div className="flex flex-col gap-5">
        <Separator />
        <ChauffeurStepHeading
          title="Verify your identity"
          description="We use your NIN to confirm your legal identity. It is never shared with the fleet owner."
        />
        <Field data-invalid={hasNinError}>
          <FieldLabel htmlFor={fields.nin.id}>National Identification Number (NIN)</FieldLabel>
          <Input
            {...ninInputProps}
            className="h-10 rounded-sm"
            placeholder="Enter 11-digit NIN"
            inputMode="numeric"
            autoComplete="off"
            maxLength={11}
            spellCheck={false}
            aria-invalid={hasNinError || undefined}
            aria-describedby={hasNinError ? fields.nin.errorId : ninInputProps["aria-describedby"]}
          />
          {hasNinError ? (
            <FieldError
              id={fields.nin.errorId}
              errors={ninErrors.map((message) => ({ message }))}
              className="text-xs"
            />
          ) : (
            <FieldDescription className="text-xs">
              Your 11-digit NIN is verified securely and is not shown to the fleet owner.
            </FieldDescription>
          )}
        </Field>
        <FormError id={form.errorId} errors={form.errors} />
      </div>

      <Button
        type="submit"
        className="h-12 w-full rounded-md"
        disabled={pending}
        aria-live="polite"
      >
        {pending ? "Verifying identity…" : "Verify NIN"}
      </Button>
    </Form>
  );
}

export function ChauffeurDrivingForm({
  actionData,
  idempotencyKey,
}: {
  readonly actionData?: ChauffeurOnboardingActionData;
  readonly idempotencyKey: string;
}) {
  const navigation = useNavigation();
  const pending =
    navigation.formMethod != null && navigation.formData?.get("intent") === "verify-driving";
  const [form, fields] = useForm({
    id: "chauffeur-driving",
    lastResult: actionData?.intent === "verify-driving" ? actionData.submission : null,
    constraint: getZodConstraint(chauffeurDrivingFormSchema),
    shouldValidate: "onSubmit",
    shouldRevalidate: "onInput",
    onValidate({ formData }) {
      return parseWithZod(formData, { schema: chauffeurDrivingFormSchema });
    },
  });

  const hasLicenseError = Boolean(fields.driversLicenseNumber.errors?.length);

  return (
    <Form
      method="post"
      encType="multipart/form-data"
      {...getFormProps(form)}
      className="flex flex-col gap-14"
    >
      <input type="hidden" name="intent" value="verify-driving" />
      <input type="hidden" name="idempotencyKey" value={idempotencyKey} />
      <div className="flex flex-col gap-5">
        <Separator />
        <ChauffeurStepHeading
          title="Verify your driving credentials"
          description="Provide your driver's license number and a current photo to finish verification"
        />
        <Field data-invalid={hasLicenseError}>
          <FieldLabel htmlFor={fields.driversLicenseNumber.id}>
            Driver&apos;s license number
          </FieldLabel>
          <Input
            {...getInputProps(fields.driversLicenseNumber, { type: "text" })}
            className="h-10 rounded-sm"
            placeholder="Enter license no"
            autoComplete="off"
            maxLength={30}
            spellCheck={false}
            aria-invalid={hasLicenseError || undefined}
          />
          {hasLicenseError ? (
            <FieldError
              id={fields.driversLicenseNumber.errorId}
              errors={fields.driversLicenseNumber.errors?.map((message) => ({ message }))}
              className="text-xs"
            />
          ) : (
            <FieldDescription className="text-xs">
              Enter the number on your license, e.g ABC12345DE67
            </FieldDescription>
          )}
        </Field>
        <SelfieField field={fields.selfie} />
        <FormError id={form.errorId} errors={form.errors} />
        {actionData?.intent === "verify-driving" && actionData.error ? (
          <FormError id="driving-error" errors={[actionData.error]} />
        ) : null}
      </div>

      <Button
        type="submit"
        className="h-12 w-full rounded-md"
        disabled={pending}
        aria-live="polite"
      >
        {pending ? "Completing verification…" : "Complete verification"}
      </Button>
    </Form>
  );
}

export function ChauffeurSelfieForm({
  actionData,
  idempotencyKey,
}: {
  readonly actionData?: ChauffeurOnboardingActionData;
  readonly idempotencyKey: string;
}) {
  const navigation = useNavigation();
  const pending =
    navigation.formMethod != null && navigation.formData?.get("intent") === "replace-selfie";
  const [form, fields] = useForm({
    id: "chauffeur-selfie",
    lastResult: actionData?.intent === "replace-selfie" ? actionData.submission : null,
    constraint: getZodConstraint(chauffeurSelfieFormSchema),
    shouldValidate: "onSubmit",
    shouldRevalidate: "onInput",
    onValidate({ formData }) {
      return parseWithZod(formData, { schema: chauffeurSelfieFormSchema });
    },
  });

  return (
    <Form
      method="post"
      encType="multipart/form-data"
      {...getFormProps(form)}
      className="flex flex-col gap-14"
    >
      <input type="hidden" name="intent" value="replace-selfie" />
      <input type="hidden" name="idempotencyKey" value={idempotencyKey} />
      <div className="flex flex-col gap-5">
        <Separator />
        <ChauffeurStepHeading
          title="Take a new profile photo"
          description="Staff could not approve the previous selfie. Submit a clear new one to continue."
        />
        <SelfieField field={fields.selfie} />
        <FormError id={form.errorId} errors={form.errors} />
        {actionData?.intent === "replace-selfie" && actionData.error ? (
          <FormError id="selfie-error" errors={[actionData.error]} />
        ) : null}
      </div>

      <Button
        type="submit"
        className="h-12 w-full rounded-md"
        disabled={pending}
        aria-live="polite"
      >
        {pending ? "Submitting selfie…" : "Submit new selfie"}
      </Button>
    </Form>
  );
}
