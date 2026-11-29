import { CalendarIcon, ChevronDownIcon } from "lucide-react";
import { useState } from "react";
import type { DateRange } from "react-day-picker";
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
import { formatCalendarDateLabel, PROMOTION_STATUSES, type PromotionStatus } from "./promotion";
import { getPromotionStatusLabel } from "./promotion-status-badge";
import { fromCalendarDateString, toCalendarDateString } from "./promotions-url";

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

export function PromotionDateRangeFilter({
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

export function PromotionStatusFilter({
  onChange,
  status,
}: {
  readonly onChange: (status: PromotionStatus | null) => void;
  readonly status: PromotionStatus | null;
}) {
  return (
    <Select
      value={status ?? ""}
      onValueChange={(value) => onChange(value === "all" ? null : (value as PromotionStatus))}
    >
      <SelectTrigger
        className="w-full rounded-sm px-3.5 font-medium text-foreground data-placeholder:text-foreground data-[size=default]:h-10 md:w-32"
        aria-label="Filter by status"
      >
        <SelectValue placeholder="Status" />
      </SelectTrigger>
      <SelectContent align="end">
        <SelectItem value="all">All statuses</SelectItem>
        {PROMOTION_STATUSES.map((statusOption) => (
          <SelectItem key={statusOption} value={statusOption}>
            {getPromotionStatusLabel(statusOption)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function PromotionsPaginationFooter({
  canNext,
  canPrevious,
  onNext,
  onPrevious,
  pageIndex,
  pageSize,
  rowCount,
  totalFiltered,
}: {
  readonly canNext: boolean;
  readonly canPrevious: boolean;
  readonly onNext: () => void;
  readonly onPrevious: () => void;
  readonly pageIndex: number;
  readonly pageSize: number;
  readonly rowCount: number;
  readonly totalFiltered: number;
}) {
  const start = totalFiltered === 0 ? 0 : pageIndex * pageSize + 1;
  const end = totalFiltered === 0 ? 0 : start + rowCount - 1;
  const summaryLabel =
    totalFiltered <= pageSize
      ? `Showing ${totalFiltered} of ${totalFiltered}`
      : `Showing ${start}–${end} of ${totalFiltered}`;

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
