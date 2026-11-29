import { getFormProps, getInputProps, useForm } from "@conform-to/react";
import { getZodConstraint, parseWithZod } from "@conform-to/zod/v4";
import { XIcon } from "lucide-react";
import { Form, useNavigation } from "react-router";
import type { FleetCar } from "~/api/fleet/cars/schema";
import { Button } from "~/components/ui/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "~/components/ui/field";
import { Input } from "~/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/components/ui/select";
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
  createPromotionFormSchema,
  MAX_PROMOTION_PERCENTAGE,
  type PromotionActionData,
} from "./promotion-form-schema";

export type PromotionCarOption = Pick<
  FleetCar,
  "id" | "make" | "model" | "year" | "registrationNumber"
>;

type CreatePromotionSheetProps = {
  readonly cars: readonly PromotionCarOption[];
  readonly lastResult?: PromotionActionData["submission"];
  readonly onCloseAutoFocus?: (event: Event) => void;
  readonly onOpenChange: (open: boolean) => void;
  readonly open: boolean;
};

function CreatePromotionForm({
  cars,
  lastResult,
}: {
  readonly cars: readonly PromotionCarOption[];
  readonly lastResult?: PromotionActionData["submission"];
}) {
  const navigation = useNavigation();
  const isCreating = navigation.state !== "idle" && navigation.formData?.get("intent") === "create";
  const [form, fields] = useForm({
    id: "create-promotion",
    lastResult,
    constraint: getZodConstraint(createPromotionFormSchema),
    shouldValidate: "onSubmit",
    shouldRevalidate: "onInput",
    defaultValue: { target: "FLEET" },
    onValidate({ formData }) {
      return parseWithZod(formData, { schema: createPromotionFormSchema });
    },
  });

  return (
    <Form
      method="post"
      action="/fleet-owner/promotions?create=1"
      {...getFormProps(form)}
      className="mt-8 flex flex-col gap-14"
    >
      <input type="hidden" name="intent" value="create" />

      <div className="flex flex-col gap-6">
        <Field data-invalid={Boolean(fields.name.errors)}>
          <FieldLabel htmlFor={fields.name.id}>Promotion name (optional)</FieldLabel>
          <Input
            {...getInputProps(fields.name, { type: "text" })}
            className="h-10 rounded-sm px-3"
            placeholder="e.g. Easter sale"
            aria-invalid={fields.name.errors ? true : undefined}
          />
          <FieldError
            id={fields.name.errorId}
            errors={fields.name.errors?.map((message) => ({ message }))}
          />
        </Field>

        <Field data-invalid={Boolean(fields.target.errors)}>
          <FieldLabel htmlFor={fields.target.id}>Cars included in promotion</FieldLabel>
          <Select
            key={fields.target.key}
            name={fields.target.name}
            defaultValue={fields.target.initialValue ?? "FLEET"}
          >
            <SelectTrigger
              id={fields.target.id}
              className="w-full rounded-sm px-3 data-[size=default]:h-10"
              aria-invalid={fields.target.errors ? true : undefined}
              aria-describedby={fields.target.errors ? fields.target.errorId : undefined}
            >
              <SelectValue placeholder="Select cars" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="FLEET">All cars</SelectItem>
              {cars.map((car) => (
                <SelectItem key={car.id} value={car.id}>
                  {car.make} {car.model} {car.year} ({car.registrationNumber})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FieldError
            id={fields.target.errorId}
            errors={fields.target.errors?.map((message) => ({ message }))}
          />
        </Field>

        <Field data-invalid={Boolean(fields.discountValue.errors)}>
          <FieldLabel htmlFor={fields.discountValue.id}>Discount (%)</FieldLabel>
          <Input
            {...getInputProps(fields.discountValue, { type: "number" })}
            className="h-10 rounded-sm px-3"
            min={1}
            max={MAX_PROMOTION_PERCENTAGE}
            step="any"
            placeholder="e.g. 10"
            aria-invalid={fields.discountValue.errors ? true : undefined}
          />
          <FieldDescription className="text-xs">
            Maximum {MAX_PROMOTION_PERCENTAGE}%. Applied to all booking types.
          </FieldDescription>
          <FieldError
            id={fields.discountValue.errorId}
            errors={fields.discountValue.errors?.map((message) => ({ message }))}
          />
        </Field>

        <div className="grid grid-cols-2 items-start gap-4">
          <Field data-invalid={Boolean(fields.startDate.errors)}>
            <FieldLabel htmlFor={fields.startDate.id}>Start date</FieldLabel>
            <Input
              {...getInputProps(fields.startDate, { type: "date" })}
              className="h-10 rounded-sm px-3"
              aria-invalid={fields.startDate.errors ? true : undefined}
            />
            <FieldError
              id={fields.startDate.errorId}
              errors={fields.startDate.errors?.map((message) => ({ message }))}
            />
          </Field>

          <Field data-invalid={Boolean(fields.endDate.errors)}>
            <FieldLabel htmlFor={fields.endDate.id}>End date</FieldLabel>
            <Input
              {...getInputProps(fields.endDate, { type: "date" })}
              className="h-10 rounded-sm px-3"
              aria-invalid={fields.endDate.errors ? true : undefined}
            />
            <FieldError
              id={fields.endDate.errorId}
              errors={fields.endDate.errors?.map((message) => ({ message }))}
            />
          </Field>
        </div>

        <FieldError id={form.errorId} errors={form.errors?.map((message) => ({ message }))} />
      </div>

      <Button type="submit" className="h-12 w-full rounded-md" disabled={isCreating}>
        {isCreating ? "Creating…" : "Create promotion"}
      </Button>
    </Form>
  );
}

export function CreatePromotionSheet({
  cars,
  lastResult,
  onCloseAutoFocus,
  onOpenChange,
  open,
}: CreatePromotionSheetProps) {
  const isMobile = useIsMobile();

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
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
        <SheetHeader className="flex-row items-start justify-between gap-4 p-0">
          <div>
            <SheetTitle className="text-xl leading-7 font-semibold md:text-2xl md:leading-8">
              Create Promotion
            </SheetTitle>
            <SheetDescription className="mt-1 text-sm leading-5">
              Set up a discount for your fleet or a specific car.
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
        <CreatePromotionForm cars={cars} lastResult={lastResult} />
      </SheetContent>
    </Sheet>
  );
}
