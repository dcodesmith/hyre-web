import { getFormProps, getInputProps, useForm } from "@conform-to/react";
import { getZodConstraint, parseWithZod } from "@conform-to/zod/v4";
import { cn } from "cn";
import { InfoIcon, PlusIcon, UploadIcon, XIcon } from "lucide-react";
import { type DragEvent, useRef, useState } from "react";
import { Form, useNavigation } from "react-router";

import { FormError } from "~/components/forms/form-primitives";
import { Button } from "~/components/ui/button";
import { Field, FieldError, FieldLabel } from "~/components/ui/field";
import { useImageFilePreviews } from "~/hooks/use-image-file-previews";
import { FleetFileUploadField } from "../fleet-file-upload-field";
import {
  carOnboardingDocumentsFormSchema,
  carOnboardingImagesFormSchema,
  type FleetCarOnboardingActionData,
} from "./car-onboarding-form-schema";

const MAX_CAR_PHOTOS = 5;
const IMAGE_ACCEPT = "image/jpeg,image/png,image/webp";

type StepProps = {
  readonly actionData?: FleetCarOnboardingActionData;
};

export function CarDocumentStep({ actionData }: StepProps) {
  const navigation = useNavigation();
  const pending =
    navigation.formMethod != null && navigation.formData?.get("intent") === "upload-documents";
  const [form, fields] = useForm({
    id: "fleet-car-onboarding-documents",
    lastResult: actionData?.intent === "upload-documents" ? actionData.submission : null,
    constraint: getZodConstraint(carOnboardingDocumentsFormSchema),
    shouldValidate: "onSubmit",
    shouldRevalidate: "onInput",
    onValidate({ formData }) {
      return parseWithZod(formData, { schema: carOnboardingDocumentsFormSchema });
    },
  });

  return (
    <Form
      method="post"
      encType="multipart/form-data"
      {...getFormProps(form)}
      className="flex flex-col gap-12"
    >
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-0.5">
          <h3 className="text-xl leading-7 font-semibold text-foreground">Vehicle documents</h3>
          <p className="text-sm leading-5 text-muted-foreground">
            Upload the vehicle documents to proceed with car set up
          </p>
        </div>

        <input type="hidden" name="intent" value="upload-documents" />

        <FleetFileUploadField
          accept="application/pdf"
          description="Upload the vehicle particulars that show both plate & chassis number"
          emptyHint="PDF under 5 MB"
          field={fields.vehicleRegistration}
          label="Vehicle registration"
        />

        <FleetFileUploadField
          accept="application/pdf"
          emptyHint="PDF under 5 MB"
          field={fields.motCertificate}
          label="MOT certificate"
        />

        <FleetFileUploadField
          accept="application/pdf"
          emptyHint="PDF under 5 MB"
          field={fields.insuranceCertificate}
          label="Insurance certificate"
        />

        <FormError id={form.errorId} errors={form.errors} />
      </div>

      <Button
        type="submit"
        disabled={pending}
        aria-live="polite"
        className="h-12 w-full rounded-md"
      >
        {pending ? "Uploading documents…" : "Upload documents"}
      </Button>
    </Form>
  );
}

export function CarImageStep({ actionData }: StepProps) {
  const navigation = useNavigation();
  const imageInputRef = useRef<HTMLInputElement>(null);
  const appendInputRef = useRef<HTMLInputElement>(null);
  const [selectedImages, setSelectedImages] = useState<readonly File[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const imagePreviews = useImageFilePreviews(selectedImages);
  const pending =
    navigation.formMethod != null && navigation.formData?.get("intent") === "upload-images";
  const [form, fields] = useForm({
    id: "fleet-car-onboarding-images",
    lastResult: actionData?.intent === "upload-images" ? actionData.submission : null,
    constraint: getZodConstraint(carOnboardingImagesFormSchema),
    shouldValidate: "onSubmit",
    shouldRevalidate: "onInput",
    onValidate({ formData }) {
      return parseWithZod(formData, { schema: carOnboardingImagesFormSchema });
    },
  });
  const hasError = Boolean(fields.images.errors?.length);

  function syncFiles(files: readonly File[]) {
    const input = imageInputRef.current;
    if (!input) {
      setSelectedImages(files);
      return;
    }

    const transfer = new DataTransfer();
    for (const file of files) {
      transfer.items.add(file);
    }
    input.files = transfer.files;
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
  }

  function appendFiles(addedFiles: readonly File[]) {
    if (addedFiles.length === 0) return;
    const merged = [...selectedImages, ...addedFiles].slice(0, MAX_CAR_PHOTOS);
    syncFiles(merged);
  }

  function removeImage(index: number) {
    const remainingImages = selectedImages.filter((_, imageIndex) => imageIndex !== index);
    syncFiles(remainingImages);
  }

  function handleDrop(event: DragEvent<HTMLElement>) {
    event.preventDefault();
    setIsDragging(false);
    const dropped = Array.from(event.dataTransfer.files ?? []);
    if (dropped.length === 0) return;
    appendFiles(dropped);
  }

  return (
    <Form
      method="post"
      encType="multipart/form-data"
      {...getFormProps(form)}
      className="flex flex-col gap-12"
    >
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-0.5">
          <h3 className="text-xl leading-7 font-semibold text-foreground">
            Add photos of your car
          </h3>
          <p className="text-sm leading-5 text-muted-foreground">
            Upload 3-5 clear exterior and interior photos of your car. Shoot in daylight and in
            landscape mode
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-lg bg-[#f4f4fb] px-2.5 py-2 text-sm text-foreground dark:bg-muted">
          <InfoIcon
            className="size-4 shrink-0 text-indigo-600 dark:text-indigo-400"
            aria-hidden="true"
          />
          <span>PNG, JPG, WebP images each under 5 MB</span>
        </div>

        <input type="hidden" name="intent" value="upload-images" />

        <Field data-invalid={hasError}>
          <FieldLabel htmlFor={fields.images.id} className="sr-only">
            Car photos
          </FieldLabel>
          <input
            {...getInputProps(fields.images, { type: "file" })}
            ref={imageInputRef}
            accept={IMAGE_ACCEPT}
            multiple
            className="peer sr-only"
            aria-invalid={hasError || undefined}
            aria-describedby={hasError ? fields.images.errorId : `${fields.images.id}-hint`}
            onChange={(event) => {
              const files = Array.from(event.currentTarget.files ?? []);
              if (files.length > MAX_CAR_PHOTOS) {
                syncFiles(files.slice(0, MAX_CAR_PHOTOS));
                return;
              }
              setSelectedImages(files);
            }}
          />
          <input
            ref={appendInputRef}
            type="file"
            accept={IMAGE_ACCEPT}
            multiple
            tabIndex={-1}
            aria-hidden="true"
            className="sr-only"
            onChange={(event) => {
              const files = Array.from(event.currentTarget.files ?? []);
              appendFiles(files);
              event.currentTarget.value = "";
            }}
          />

          {imagePreviews.length === 0 ? (
            <label
              htmlFor={fields.images.id}
              onDragOver={(event) => {
                event.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={cn(
                "flex min-h-28 w-full cursor-pointer flex-col items-center justify-center gap-2.5 rounded-md border border-dashed bg-background px-4 py-4 text-center shadow-xs transition-colors hover:bg-muted/30 peer-focus-visible:border-ring peer-focus-visible:ring-3 peer-focus-visible:ring-ring/50",
                hasError ? "border-destructive" : "border-input",
                isDragging ? "border-foreground bg-muted/40" : null,
              )}
            >
              <UploadIcon className="size-4 text-foreground" aria-hidden="true" />
              <span className="flex flex-col items-center gap-0.5">
                <span className="text-sm font-medium text-foreground">Tap to upload photos</span>
                <span id={`${fields.images.id}-hint`} className="text-xs text-muted-foreground">
                  You can select multiple photos at once
                </span>
              </span>
            </label>
          ) : (
            <ul className="grid grid-cols-3 gap-4">
              {imagePreviews.map(({ file, url }, index) => (
                <li
                  key={url}
                  className="relative h-[86px] overflow-hidden rounded-md bg-muted sm:h-28"
                >
                  <img
                    src={url}
                    alt={file.name}
                    className="size-full object-cover"
                    width={142}
                    height={112}
                  />
                  {index === 0 ? (
                    <span className="pointer-events-none absolute inset-x-1.5 bottom-1.5 rounded-sm bg-muted/95 px-2 py-0.5 text-center text-xs font-medium text-foreground shadow-xs">
                      Cover photo
                    </span>
                  ) : null}
                  <Button
                    type="button"
                    variant="secondary"
                    size="icon-xs"
                    className="absolute top-1.5 right-1.5 size-6 rounded-full bg-background/90 shadow-xs hover:bg-background"
                    aria-label={`Remove ${file.name}`}
                    onClick={() => removeImage(index)}
                  >
                    <XIcon className="size-3.5" aria-hidden="true" />
                  </Button>
                </li>
              ))}
              {imagePreviews.length < MAX_CAR_PHOTOS ? (
                <li>
                  <button
                    type="button"
                    onClick={() => appendInputRef.current?.click()}
                    onDragOver={(event) => {
                      event.preventDefault();
                      setIsDragging(true);
                    }}
                    onDragLeave={() => setIsDragging(false)}
                    onDrop={handleDrop}
                    className={cn(
                      "flex h-[86px] w-full cursor-pointer flex-col items-center justify-center gap-1.5 rounded-md border border-dashed bg-background px-2 text-center shadow-xs transition-colors hover:bg-muted/30 sm:h-28",
                      hasError ? "border-destructive" : "border-input",
                      isDragging ? "border-foreground bg-muted/40" : null,
                    )}
                  >
                    <PlusIcon className="size-4 text-foreground" aria-hidden="true" />
                    <span className="text-xs font-medium text-foreground sm:text-sm">
                      Add photos
                    </span>
                  </button>
                </li>
              ) : null}
            </ul>
          )}

          <FieldError
            id={fields.images.errorId}
            errors={fields.images.errors?.map((message) => ({ message }))}
          />
        </Field>

        <FormError id={form.errorId} errors={form.errors} />
      </div>

      <Button
        type="submit"
        disabled={pending}
        aria-live="polite"
        className="h-12 w-full rounded-md"
      >
        {pending ? "Uploading photos…" : "Upload photos"}
      </Button>
    </Form>
  );
}
