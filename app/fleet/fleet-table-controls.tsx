import { CalendarIcon, ChevronDownIcon, FilterIcon, XIcon } from "lucide-react";
import { type ReactNode, useState } from "react";
import type { DateRange } from "react-day-picker";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { Calendar } from "~/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "~/components/ui/popover";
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
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "~/components/ui/sheet";
import {
  formatCalendarDateLabel,
  fromCalendarDateString,
  toCalendarDateString,
} from "./fleet-list-url";

function formatDateRangeTriggerLabel(from: string | null, to: string | null) {
  if (from && to) {
    return from === to
      ? formatCalendarDateLabel(from)
      : `${formatCalendarDateLabel(from)} – ${formatCalendarDateLabel(to)}`;
  }
  if (from) {
    return `From ${formatCalendarDateLabel(from)}`;
  }
  if (to) {
    return `Until ${formatCalendarDateLabel(to)}`;
  }
  return "Date range";
}

export function FleetDateRangeFilter({
  from,
  inline = false,
  onSelectRange,
  to,
}: {
  readonly from: string | null;
  readonly inline?: boolean;
  readonly onSelectRange: (from: string | null, to: string | null) => void;
  readonly to: string | null;
}) {
  const [open, setOpen] = useState(false);
  const selectedRange: DateRange | undefined =
    from || to
      ? {
          from: from ? fromCalendarDateString(from) : undefined,
          to: to ? fromCalendarDateString(to) : undefined,
        }
      : undefined;

  const handleSelect = (range: DateRange | undefined) => {
    const nextFrom = range?.from ? toCalendarDateString(range.from) : null;
    const nextTo = range?.to ? toCalendarDateString(range.to) : null;
    onSelectRange(nextFrom, nextTo);
  };

  if (inline) {
    return (
      <div className="space-y-2 rounded-sm border p-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-medium">Date range</span>
          {from || to ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs"
              onClick={() => onSelectRange(null, null)}
            >
              Clear
            </Button>
          ) : null}
        </div>
        <div className="flex justify-center">
          <Calendar mode="range" selected={selectedRange} onSelect={handleSelect} />
        </div>
      </div>
    );
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          className="h-10 gap-2 rounded-sm px-3.5 font-medium text-foreground"
        >
          <CalendarIcon className="size-4 text-foreground/80" aria-hidden="true" />
          <span className="truncate">{formatDateRangeTriggerLabel(from, to)}</span>
          <ChevronDownIcon className="size-4 text-muted-foreground" aria-hidden="true" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-auto p-0">
        <Calendar
          mode="range"
          numberOfMonths={2}
          selected={selectedRange}
          onSelect={handleSelect}
        />
        {from || to ? (
          <div className="flex justify-end border-t p-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                onSelectRange(null, null);
                setOpen(false);
              }}
            >
              Clear dates
            </Button>
          </div>
        ) : null}
      </PopoverContent>
    </Popover>
  );
}

export type FleetStatusOption<TStatus extends string> = {
  readonly label: string;
  readonly value: TStatus;
};

export function FleetStatusFilter<TStatus extends string>({
  allLabel = "All statuses",
  ariaLabel = "Filter by status",
  onChange,
  options,
  placeholder = "Status",
  status,
}: {
  readonly allLabel?: string;
  readonly ariaLabel?: string;
  readonly onChange: (status: TStatus | null) => void;
  readonly options: readonly FleetStatusOption<TStatus>[];
  readonly placeholder?: string;
  readonly status: TStatus | null;
}) {
  return (
    <Select
      value={status ?? ""}
      onValueChange={(value) => onChange(value === "all" ? null : (value as TStatus))}
    >
      <SelectTrigger
        className="w-full rounded-sm px-3.5 font-medium text-foreground data-placeholder:text-foreground data-[size=default]:h-10 md:w-auto md:min-w-32"
        aria-label={ariaLabel}
      >
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent align="end">
        <SelectItem value="all">{allLabel}</SelectItem>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function FleetPaginationFooter({
  canNext,
  canPrevious,
  onNext,
  onPrevious,
  pageIndex,
  pageSize,
  rowCount,
  totalCount,
}: {
  readonly canNext: boolean;
  readonly canPrevious: boolean;
  readonly onNext: () => void;
  readonly onPrevious: () => void;
  readonly pageIndex: number;
  readonly pageSize: number;
  readonly rowCount: number;
  readonly totalCount: number;
}) {
  const start = rowCount === 0 ? 0 : pageIndex * pageSize + 1;
  const end = rowCount === 0 ? 0 : start + rowCount - 1;
  const summaryLabel =
    rowCount === 0 || totalCount <= pageSize
      ? `Showing ${rowCount} of ${totalCount}`
      : `Showing ${start}–${end} of ${totalCount}`;

  return (
    <div className="flex items-center justify-between gap-4 py-1">
      <p className="text-sm tabular-nums text-foreground">{summaryLabel}</p>
      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="outline"
          className="h-8 rounded-md px-3 text-sm font-medium"
          disabled={!canPrevious}
          onClick={onPrevious}
        >
          Previous
        </Button>
        <Button
          type="button"
          variant="outline"
          className="h-8 rounded-md px-3 text-sm font-medium"
          disabled={!canNext}
          onClick={onNext}
        >
          Next
        </Button>
      </div>
    </div>
  );
}

export function FleetMobileFilterSheet({
  activeFilterCount,
  ariaLabel,
  children,
  description,
  onClear,
  title,
}: {
  readonly activeFilterCount: number;
  readonly ariaLabel: string;
  readonly children: ReactNode;
  readonly description: string;
  readonly onClear: () => void;
  readonly title: string;
}) {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button
          type="button"
          variant="outline"
          className="relative h-10 w-12 shrink-0 rounded-sm px-0"
          aria-label={ariaLabel}
        >
          <FilterIcon className="size-4" aria-hidden="true" />
          {activeFilterCount > 0 ? (
            <Badge className="absolute -top-1.5 -right-1.5 flex size-5 items-center justify-center rounded-full p-0 text-[10px]">
              {activeFilterCount}
            </Badge>
          ) : null}
        </Button>
      </SheetTrigger>
      <SheetContent
        side="bottom"
        showCloseButton={false}
        className="max-h-[90svh] gap-0 overflow-y-auto rounded-t-2xl px-5 py-8"
      >
        <SheetHeader className="flex-row items-start justify-between gap-4 p-0">
          <div>
            <SheetTitle className="text-xl leading-7 font-semibold">{title}</SheetTitle>
            <SheetDescription className="sr-only">{description}</SheetDescription>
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
        <div className="mt-6 space-y-5">{children}</div>
        <SheetFooter className="mt-8 flex-row gap-3 p-0">
          {activeFilterCount > 0 ? (
            <Button
              type="button"
              variant="outline"
              className="h-12 flex-1 rounded-md"
              onClick={onClear}
            >
              Clear all
            </Button>
          ) : null}
          <SheetClose asChild>
            <Button type="button" className="h-12 flex-1 rounded-md">
              Done
            </Button>
          </SheetClose>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
