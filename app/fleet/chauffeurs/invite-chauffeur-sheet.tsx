import { getFormProps, getInputProps, useForm } from "@conform-to/react";
import { getZodConstraint, parseWithZod } from "@conform-to/zod/v4";
import { Form, useNavigation } from "react-router";
import { FormError } from "~/components/forms/form-primitives";
import { Button } from "~/components/ui/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "~/components/ui/field";
import { Input } from "~/components/ui/input";
import { FleetSheet } from "../fleet-sheet";
import { type ChauffeurActionData, inviteChauffeurFormSchema } from "./chauffeur-form-schema";

type InviteChauffeurSheetProps = {
  readonly actionData?: ChauffeurActionData;
  readonly idempotencyKey: string;
  readonly onCloseAutoFocus?: (event: Event) => void;
  readonly onOpenChange: (open: boolean) => void;
  readonly open: boolean;
};

function InviteChauffeurForm({
  actionData,
  idempotencyKey,
}: {
  readonly actionData?: ChauffeurActionData;
  readonly idempotencyKey: string;
}) {
  const navigation = useNavigation();
  const isSubmitting =
    navigation.state !== "idle" && navigation.formData?.get("intent") === "invite";
  const inviteResult = actionData?.intent === "invite" ? actionData : undefined;
  const [form, fields] = useForm({
    id: "invite-chauffeur",
    lastResult: inviteResult?.submission,
    constraint: getZodConstraint(inviteChauffeurFormSchema),
    shouldValidate: "onSubmit",
    shouldRevalidate: "onInput",
    onValidate({ formData }) {
      return parseWithZod(formData, { schema: inviteChauffeurFormSchema });
    },
  });

  return (
    <Form method="post" {...getFormProps(form)} className="mt-6 flex flex-col gap-14">
      <input type="hidden" name="intent" value="invite" />
      <input
        type="hidden"
        name="idempotencyKey"
        value={inviteResult?.idempotencyKey ?? idempotencyKey}
      />

      <div className="flex flex-col gap-6">
        <fieldset className="space-y-2">
          <div className="space-y-1">
            <legend className="text-sm leading-5 font-medium text-foreground">Full name</legend>
            <FieldDescription id={fields.firstName.descriptionId} className="text-xs leading-4">
              Enter the first and last name as it appears on their NIN
            </FieldDescription>
          </div>
          <div className="grid grid-cols-2 items-start gap-4">
            <Field data-invalid={Boolean(fields.firstName.errors)}>
              <FieldLabel htmlFor={fields.firstName.id} className="sr-only">
                First name
              </FieldLabel>
              <Input
                {...getInputProps(fields.firstName, {
                  type: "text",
                  ariaDescribedBy: fields.firstName.descriptionId,
                })}
                className="h-10 rounded-sm px-3"
                autoComplete="given-name"
                placeholder="Enter first name"
                aria-invalid={fields.firstName.errors ? true : undefined}
              />
              <FieldError
                id={fields.firstName.errorId}
                errors={fields.firstName.errors?.map((message) => ({ message }))}
              />
            </Field>

            <Field data-invalid={Boolean(fields.lastName.errors)}>
              <FieldLabel htmlFor={fields.lastName.id} className="sr-only">
                Last name
              </FieldLabel>
              <Input
                {...getInputProps(fields.lastName, {
                  type: "text",
                  ariaDescribedBy: fields.firstName.descriptionId,
                })}
                className="h-10 rounded-sm px-3"
                autoComplete="family-name"
                placeholder="Enter last name"
                aria-invalid={fields.lastName.errors ? true : undefined}
              />
              <FieldError
                id={fields.lastName.errorId}
                errors={fields.lastName.errors?.map((message) => ({ message }))}
              />
            </Field>
          </div>
        </fieldset>

        <Field data-invalid={Boolean(fields.email.errors)}>
          <FieldLabel htmlFor={fields.email.id}>Email address</FieldLabel>
          <Input
            {...getInputProps(fields.email, { type: "email" })}
            className="h-10 rounded-sm px-3"
            autoComplete="email"
            placeholder="Enter email address"
            spellCheck={false}
            aria-invalid={fields.email.errors ? true : undefined}
          />
          <FieldError
            id={fields.email.errorId}
            errors={fields.email.errors?.map((message) => ({ message }))}
          />
        </Field>

        <Field data-invalid={Boolean(fields.phoneNumber.errors)}>
          <FieldLabel htmlFor={fields.phoneNumber.id}>Phone number</FieldLabel>
          <Input
            {...getInputProps(fields.phoneNumber, {
              type: "tel",
              ariaDescribedBy: fields.phoneNumber.descriptionId,
            })}
            className="h-10 rounded-sm px-3"
            autoComplete="tel"
            inputMode="tel"
            placeholder="+2348136030498"
            aria-invalid={fields.phoneNumber.errors ? true : undefined}
          />
          <FieldDescription id={fields.phoneNumber.descriptionId} className="text-xs leading-4">
            Phone number must begin in country code format e.g +2348234567890
          </FieldDescription>
          <FieldError
            id={fields.phoneNumber.errorId}
            errors={fields.phoneNumber.errors?.map((message) => ({ message }))}
          />
        </Field>

        <FormError id={form.errorId} errors={form.errors} />
        {inviteResult?.error ? <FormError id="invite-error" errors={[inviteResult.error]} /> : null}
      </div>

      <Button
        type="submit"
        className="h-12 w-full rounded-md"
        disabled={isSubmitting}
        aria-live="polite"
      >
        {isSubmitting ? "Sending invitation…" : "Send invitation"}
      </Button>
    </Form>
  );
}

export function InviteChauffeurSheet({
  actionData,
  idempotencyKey,
  onCloseAutoFocus,
  onOpenChange,
  open,
}: InviteChauffeurSheetProps) {
  return (
    <FleetSheet
      open={open}
      onOpenChange={onOpenChange}
      onCloseAutoFocus={onCloseAutoFocus}
      title="Invite a chauffeur"
      description="They will receive a secure link to verify their phone, NIN, license and photo"
      descriptionVisible
    >
      <InviteChauffeurForm actionData={actionData} idempotencyKey={idempotencyKey} />
    </FleetSheet>
  );
}
