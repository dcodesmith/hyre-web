import { type FieldMetadata, getInputProps } from "@conform-to/react";
import { cn } from "cn";
import { FileTextIcon, UploadIcon, XIcon } from "lucide-react";
import { type DragEvent, useMemo, useRef, useState } from "react";

import { Button } from "~/components/ui/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "~/components/ui/field";
import { useImageFilePreviews } from "~/hooks/use-image-file-previews";

const EMPTY_FILES: readonly File[] = [];

function formatFileSize(bytes: number) {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

type FleetFileUploadFieldProps = {
  readonly accept: string;
  readonly description?: string;
  readonly emptyHint: string;
  readonly emptyTitle?: string;
  readonly field: FieldMetadata<File | undefined>;
  readonly label: string;
};

export function FleetFileUploadField({
  accept,
  description,
  emptyHint,
  emptyTitle = "Tap to upload file",
  field,
  label,
}: FleetFileUploadFieldProps) {
  const [selectedFile, setSelectedFile] = useState<File>();
  const [isDragging, setIsDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const imageFiles = useMemo(
    () => (selectedFile?.type.startsWith("image/") ? [selectedFile] : EMPTY_FILES),
    [selectedFile],
  );
  const [preview] = useImageFilePreviews(imageFiles);
  const inputProps = getInputProps(field, { type: "file" });
  const hasError = Boolean(field.errors?.length);
  const descriptionId = description ? `${field.id}-description` : undefined;
  const hintId = `${field.id}-hint`;
  const describedBy = [
    hasError ? field.errorId : null,
    selectedFile ? null : hintId,
    descriptionId ?? null,
  ]
    .filter(Boolean)
    .join(" ");

  function assignFile(file: File | undefined) {
    const input = inputRef.current;
    if (input) {
      if (file) {
        const transfer = new DataTransfer();
        transfer.items.add(file);
        input.files = transfer.files;
      } else {
        input.value = "";
      }
      input.dispatchEvent(new Event("input", { bubbles: true }));
    }
    setSelectedFile(file);
  }

  function handleDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setIsDragging(false);
    const droppedFile = event.dataTransfer.files?.[0];
    if (droppedFile) assignFile(droppedFile);
  }

  return (
    <Field data-invalid={hasError}>
      <FieldLabel htmlFor={field.id}>{label}</FieldLabel>
      <div className="relative">
        <input
          {...inputProps}
          ref={inputRef}
          accept={accept}
          className="peer sr-only"
          aria-invalid={hasError || undefined}
          aria-describedby={describedBy || undefined}
          onChange={(event) => setSelectedFile(event.currentTarget.files?.[0])}
        />
        {selectedFile ? (
          <div
            className={cn(
              "flex items-start justify-between gap-3 rounded-md border border-dashed bg-background p-4 shadow-xs transition-colors",
              hasError ? "border-destructive" : "border-input",
            )}
          >
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-15 w-14 shrink-0 items-center justify-center overflow-hidden rounded-sm border border-border bg-muted/40">
                {preview ? (
                  <img
                    src={preview.url}
                    alt={`${selectedFile.name} preview`}
                    className="size-full object-cover"
                  />
                ) : (
                  <FileTextIcon className="size-5 text-muted-foreground" aria-hidden="true" />
                )}
              </div>
              <div className="flex min-w-0 flex-col gap-1">
                <p className="truncate text-sm font-medium text-foreground">{selectedFile.name}</p>
                <p className="text-xs text-muted-foreground">
                  {formatFileSize(selectedFile.size)} &middot; upload complete
                </p>
                <div className="mt-1 h-2 w-40 max-w-full overflow-hidden rounded-full bg-muted">
                  <div className="h-full w-full rounded-full bg-foreground" />
                </div>
              </div>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={`Remove ${selectedFile.name}`}
              onClick={() => assignFile(undefined)}
              className="shrink-0 text-muted-foreground hover:text-foreground"
            >
              <XIcon aria-hidden="true" />
            </Button>
          </div>
        ) : (
          <label
            htmlFor={field.id}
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
              <span className="text-sm font-medium text-foreground">{emptyTitle}</span>
              <span id={hintId} className="max-w-52 text-xs text-muted-foreground">
                {emptyHint}
              </span>
            </span>
          </label>
        )}
      </div>
      {description ? (
        <FieldDescription id={descriptionId} className="text-xs">
          {description}
        </FieldDescription>
      ) : null}
      <FieldError id={field.errorId} errors={field.errors?.map((message) => ({ message }))} />
    </Field>
  );
}
