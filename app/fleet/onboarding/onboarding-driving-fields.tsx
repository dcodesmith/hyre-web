import type { FieldMetadata } from "@conform-to/react";
import { cn } from "cn";
import { CameraIcon, CheckIcon, ImageIcon, InfoIcon } from "lucide-react";
import { useMemo, useRef, useState } from "react";

import { Button } from "~/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "~/components/ui/dialog";
import { FieldError, FieldLegend, FieldSet } from "~/components/ui/field";
import { useImageFilePreviews } from "~/hooks/use-image-file-previews";
import { useSelfieCamera } from "~/hooks/use-selfie-camera";
import { FleetFileUploadField } from "../fleet-file-upload-field";

const EMPTY_FILES: readonly File[] = [];
const LICENSE_ACCEPT = "image/jpeg,image/png,image/webp,application/pdf";
const SELFIE_TIPS = [
  "Stay in a well lit area",
  "Look straight at the camera",
  "No sunglasses or filters",
] as const;

export function OnboardingLicenseUploadField({
  field,
  label = "Upload license",
}: {
  readonly field: FieldMetadata<File | undefined>;
  readonly label?: string;
}) {
  return (
    <FleetFileUploadField
      accept={LICENSE_ACCEPT}
      emptyHint="Acceptable formats: JPEG, PNG, WebP or PDF under 5 MB"
      emptyTitle="Tap to upload"
      field={field}
      label={label}
    />
  );
}

type OnboardingSelfieCardProps = {
  readonly field: {
    readonly errorId: string;
    readonly errors?: string[];
    readonly id: string;
    readonly name: string;
  };
};

export function OnboardingSelfieCard({ field }: OnboardingSelfieCardProps) {
  const [selfie, setSelfie] = useState<File>();
  const inputRef = useRef<HTMLInputElement>(null);
  const files = useMemo(() => (selfie ? [selfie] : EMPTY_FILES), [selfie]);
  const [preview] = useImageFilePreviews(files);
  const hasError = Boolean(field.errors?.length);

  function selectSelfie(file: File) {
    const input = inputRef.current;
    if (input) {
      const transfer = new DataTransfer();
      transfer.items.add(file);
      input.files = transfer.files;
      input.dispatchEvent(new Event("input", { bubbles: true }));
    }
    setSelfie(file);
  }

  const camera = useSelfieCamera(selectSelfie);
  const descriptionId = `${field.id}-description`;

  return (
    <>
      <FieldSet className="gap-2" data-invalid={hasError}>
        <FieldLegend variant="label" className="mb-2">
          Selfie
        </FieldLegend>
        <input
          ref={inputRef}
          id={field.id}
          name={field.name}
          type="file"
          hidden
          tabIndex={-1}
          aria-hidden="true"
          accept="image/jpeg,image/png,image/webp"
          onClick={(event) => event.preventDefault()}
          onKeyDown={(event) => event.preventDefault()}
          onChange={(event) => setSelfie(event.currentTarget.files?.[0])}
        />
        <div
          className={cn(
            "flex flex-col gap-6 rounded-md border bg-background p-4 shadow-xs",
            hasError ? "border-destructive" : "border-input",
          )}
        >
          <div className="flex items-center justify-center rounded-sm bg-muted p-4">
            <div className="flex h-[93px] w-[152px] items-center justify-center overflow-hidden rounded-sm bg-background">
              {preview ? (
                <img
                  src={preview.url}
                  alt="Selected selfie preview"
                  width={152}
                  height={93}
                  className="size-full object-cover"
                />
              ) : (
                <ImageIcon className="size-6 text-muted-foreground" aria-hidden="true" />
              )}
            </div>
          </div>

          {preview ? (
            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-0.5">
                <p className="text-sm font-semibold leading-6 text-foreground">Looking good!</p>
                <p id={descriptionId} className="text-sm leading-5 text-muted-foreground">
                  Your selfie is ready to submit, you can retake the selfie if you&apos;d like to
                  change it before submission
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                className="h-12 w-full rounded-md sm:w-44"
                aria-describedby={`${descriptionId}${hasError ? ` ${field.errorId}` : ""}`}
                aria-invalid={hasError || undefined}
                onClick={() => void camera.openCamera()}
              >
                <CameraIcon aria-hidden="true" />
                Retake
              </Button>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-0.5">
                <p className="text-sm font-semibold leading-6 text-foreground">
                  Take a quick selfie
                </p>
                <p id={descriptionId} className="text-sm leading-5 text-muted-foreground">
                  This becomes your profile picture once you&apos;re approved
                </p>
              </div>
              <div className="flex items-center gap-2 rounded-lg bg-muted px-2.5 py-2 text-sm text-foreground">
                <InfoIcon className="size-4 shrink-0" aria-hidden="true" />
                <span>We&apos;ll compare it with your NIN photo</span>
              </div>
              <ul className="flex flex-col gap-2.5 text-sm text-foreground">
                {SELFIE_TIPS.map((tip) => (
                  <li key={tip} className="flex items-center gap-2">
                    <CheckIcon className="size-4 shrink-0 text-foreground" aria-hidden="true" />
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
              <Button
                type="button"
                variant="outline"
                className="h-12 w-full rounded-md sm:w-44"
                aria-describedby={`${descriptionId}${hasError ? ` ${field.errorId}` : ""}`}
                aria-invalid={hasError || undefined}
                onClick={() => void camera.openCamera()}
              >
                <CameraIcon aria-hidden="true" />
                Take selfie
              </Button>
            </div>
          )}
        </div>
        <FieldError id={field.errorId} errors={field.errors?.map((message) => ({ message }))} />
      </FieldSet>

      <Dialog
        open={camera.open}
        onOpenChange={(open) => {
          if (!open) camera.closeCamera();
        }}
      >
        <DialogContent className="overscroll-contain">
          <DialogHeader>
            <DialogTitle>Take a selfie</DialogTitle>
            <DialogDescription>
              Face the camera in good light, then capture the photo.
            </DialogDescription>
          </DialogHeader>
          {camera.cameraError ? (
            <p className="text-sm text-destructive" role="alert">
              {camera.cameraError}
            </p>
          ) : (
            <video
              ref={camera.attachVideo}
              autoPlay
              playsInline
              muted
              aria-label="Front camera preview"
              className="aspect-3/4 w-full rounded-md bg-muted object-cover"
            />
          )}
          <DialogFooter>
            <Button type="button" onClick={camera.capture} disabled={Boolean(camera.cameraError)}>
              Capture photo
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
