import { getFormProps, getInputProps, useForm } from "@conform-to/react";
import { getZodConstraint, parseWithZod } from "@conform-to/zod/v4";
import type { ReactNode } from "react";
import { Form, useNavigation } from "react-router";
import { FormError } from "~/components/forms/form-primitives";
import { Button } from "~/components/ui/button";
import { Field, FieldError, FieldLabel } from "~/components/ui/field";
import { Input } from "~/components/ui/input";
import { Separator } from "~/components/ui/separator";
import {
  type ChauffeurOnboardingActionData,
  chauffeurPhoneCodeFormSchema,
} from "./chauffeur-onboarding-form-schema";

export function ChauffeurStepHeading({
  title,
  description,
}: {
  readonly title: string;
  readonly description: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-0.5">
      <h2 className="text-xl font-semibold leading-7 text-foreground">{title}</h2>
      <p className="text-sm leading-5 text-muted-foreground">{description}</p>
    </div>
  );
}

function SendPhoneCodeForm({
  actionData,
  phoneNumber,
}: {
  readonly actionData?: ChauffeurOnboardingActionData;
  readonly phoneNumber: string;
}) {
  const navigation = useNavigation();
  const sending =
    navigation.formMethod != null && navigation.formData?.get("intent") === "send-phone";

  return (
    <Form method="post" className="flex flex-col gap-14">
      <input type="hidden" name="intent" value="send-phone" />
      <div className="flex flex-col gap-5">
        <Separator />
        <ChauffeurStepHeading
          title="Verify your phone number"
          description={
            <>
              Confirm the number provided by your fleet owner for bookings. We will send a code to{" "}
              <strong className="font-semibold text-foreground">{phoneNumber}</strong>
            </>
          }
        />
        {actionData?.intent === "send-phone" && actionData.error ? (
          <FormError id="send-phone-error" errors={[actionData.error]} />
        ) : null}
      </div>

      <Button
        type="submit"
        className="h-12 w-full rounded-md"
        disabled={sending}
        aria-live="polite"
      >
        {sending ? "Sending code…" : "Send verification code"}
      </Button>
    </Form>
  );
}

function PhoneCodeForm({
  actionData,
  phoneNumber,
}: {
  readonly actionData?: ChauffeurOnboardingActionData;
  readonly phoneNumber: string;
}) {
  const navigation = useNavigation();
  const sending =
    navigation.formMethod != null && navigation.formData?.get("intent") === "send-phone";
  const checking =
    navigation.formMethod != null && navigation.formData?.get("intent") === "check-phone";
  const [form, fields] = useForm({
    id: "chauffeur-phone-code",
    lastResult: actionData?.intent === "check-phone" ? actionData.submission : null,
    constraint: getZodConstraint(chauffeurPhoneCodeFormSchema),
    shouldValidate: "onSubmit",
    shouldRevalidate: "onInput",
    onValidate({ formData }) {
      return parseWithZod(formData, { schema: chauffeurPhoneCodeFormSchema });
    },
  });

  const checkError = actionData?.intent === "check-phone" ? actionData.error : undefined;
  const codeErrors = [...(fields.code.errors ?? []), ...(checkError ? [checkError] : [])];
  const hasCodeError = codeErrors.length > 0;
  const codeInputProps = getInputProps(fields.code, { type: "text" });

  return (
    <div>
      <Form method="post" {...getFormProps(form)} className="flex flex-col gap-14">
        <input type="hidden" name="intent" value="check-phone" />
        <div className="flex flex-col gap-5">
          <Separator />
          <ChauffeurStepHeading
            title="Verify your phone number"
            description={
              <>
                Confirm the number provided by your fleet owner for bookings. We just sent a code to{" "}
                <strong className="font-semibold text-foreground">{phoneNumber}</strong>
              </>
            }
          />
          <Field data-invalid={hasCodeError}>
            <FieldLabel htmlFor={fields.code.id}>Verification code</FieldLabel>
            <Input
              {...codeInputProps}
              className="h-10 rounded-sm"
              placeholder="000000"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={10}
              spellCheck={false}
              aria-invalid={hasCodeError || undefined}
              aria-describedby={
                hasCodeError ? fields.code.errorId : codeInputProps["aria-describedby"]
              }
            />
            <FieldError
              id={fields.code.errorId}
              errors={codeErrors.map((message) => ({ message }))}
              className="text-xs"
            />
          </Field>
          <FormError id={form.errorId} errors={form.errors} />
          {actionData?.intent === "send-phone" && actionData.error ? (
            <FormError id="resend-phone-error" errors={[actionData.error]} />
          ) : null}
        </div>

        <div className="flex flex-col gap-4">
          <Button
            type="submit"
            className="h-12 w-full rounded-md"
            disabled={checking || sending}
            aria-live="polite"
          >
            {checking ? "Verifying…" : "Verify phone"}
          </Button>
          <Button
            type="submit"
            form="chauffeur-phone-resend"
            variant="ghost"
            className="h-12 w-full rounded-md"
            disabled={checking || sending}
            aria-live="polite"
          >
            {sending ? "Resending…" : "Resend code"}
          </Button>
        </div>
      </Form>
      <Form id="chauffeur-phone-resend" method="post" hidden>
        <input type="hidden" name="intent" value="send-phone" />
      </Form>
    </div>
  );
}

export function ChauffeurPhoneForm({
  actionData,
  phoneNumber,
}: {
  readonly actionData?: ChauffeurOnboardingActionData;
  readonly phoneNumber: string;
}) {
  const showCode =
    actionData?.intent === "check-phone" ||
    (actionData?.intent === "send-phone" && !actionData.error);

  return showCode ? (
    <PhoneCodeForm actionData={actionData} phoneNumber={phoneNumber} />
  ) : (
    <SendPhoneCodeForm actionData={actionData} phoneNumber={phoneNumber} />
  );
}
