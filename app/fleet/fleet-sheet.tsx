import { cn } from "cn";
import { XIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "~/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "~/components/ui/sheet";
import { useIsMobile } from "~/hooks/use-mobile";

type FleetSheetProps = {
  readonly children: ReactNode;
  readonly description: string;
  readonly descriptionVisible?: boolean;
  readonly leading?: ReactNode;
  readonly onCloseAutoFocus?: (event: Event) => void;
  readonly onOpenChange: (open: boolean) => void;
  readonly open: boolean;
  readonly title: string;
};

export function FleetSheet({
  children,
  description,
  descriptionVisible = false,
  leading,
  onCloseAutoFocus,
  onOpenChange,
  open,
  title,
}: FleetSheetProps) {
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
        <SheetHeader
          className={cn(
            "flex-row justify-between gap-4 p-0",
            descriptionVisible ? "items-start" : "items-center",
          )}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            {leading}
            <div className="min-w-0">
              <SheetTitle className="text-xl leading-7 font-semibold md:text-2xl md:leading-8">
                {title}
              </SheetTitle>
              <SheetDescription
                className={descriptionVisible ? "mt-1 text-sm leading-5" : "sr-only"}
              >
                {description}
              </SheetDescription>
            </div>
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
        {children}
      </SheetContent>
    </Sheet>
  );
}

export function FleetDetailList({
  children,
  className,
}: {
  readonly children: ReactNode;
  readonly className?: string;
}) {
  return (
    <dl className={cn("divide-y divide-border rounded-sm border bg-card px-4", className)}>
      {children}
    </dl>
  );
}

export function FleetDetailRow({
  label,
  value,
  valueClassName,
}: {
  readonly label: string;
  readonly value: ReactNode;
  readonly valueClassName?: string;
}) {
  return (
    <div className="flex items-start justify-between gap-4 py-4 text-sm leading-5">
      <dt className="shrink-0 text-muted-foreground">{label}</dt>
      <dd className={cn("min-w-0 text-right font-medium text-foreground", valueClassName)}>
        {value}
      </dd>
    </div>
  );
}
