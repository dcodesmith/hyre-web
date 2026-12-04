import { cn } from "cn";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  type DateRange,
  type Matcher,
  type MonthCaptionProps,
  useDayPicker,
} from "react-day-picker";
import { Calendar } from "~/components/ui/calendar";
import { SERVICE_TIMEZONE } from "~/time/timezone";

const calendarClassNames = {
  months: "relative flex w-full flex-col gap-4 md:flex-row",
  month:
    "relative flex w-full flex-col gap-1.5 py-3.5 [&_.rdp-button_next]:top-3.5 [&_.rdp-button_next]:right-0 [&_.rdp-button_next]:h-7 [&_.rdp-button_next]:w-9 [&_.rdp-button_previous]:top-3.5 [&_.rdp-button_previous]:left-0 [&_.rdp-button_previous]:h-7 [&_.rdp-button_previous]:w-9",
  month_caption: "relative flex h-9 items-center justify-center px-0",
  month_grid: "w-full border-collapse",
  weekdays: "flex h-6 w-full justify-between",
  weekday:
    "h-6 w-9 flex-none rounded-md py-1 text-xs leading-4 font-normal text-gray-600 select-none",
  week: "mt-1.5 flex w-full justify-between",
  day: "group/day relative size-9 p-0 text-center text-sm select-none",
  range_start: "[&>button]:rounded-md",
  range_middle: "[&>button]:rounded-md [&>button]:bg-gray-100 [&>button]:text-gray-900",
  range_end: "[&>button]:rounded-md",
};

const monthNavButtonClassName =
  "inline-flex size-8 touch-manipulation items-center justify-center rounded-md text-gray-900 transition-colors hover:bg-gray-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50";

function SearchMonthCaption({
  calendarMonth: _calendarMonth,
  children,
  className,
  displayIndex: _displayIndex,
  ...props
}: MonthCaptionProps) {
  const { goToMonth, labels, nextMonth, previousMonth } = useDayPicker();

  return (
    <div className={cn(className, "flex h-9 w-full items-center justify-between")} {...props}>
      <button
        type="button"
        aria-label={labels.labelPrevious(previousMonth)}
        disabled={!previousMonth}
        onClick={() => {
          if (previousMonth) {
            goToMonth(previousMonth);
          }
        }}
        className={monthNavButtonClassName}
      >
        <ChevronLeft className="size-4" aria-hidden="true" />
      </button>
      <span className="text-sm leading-5 font-medium text-gray-900">{children}</span>
      <button
        type="button"
        aria-label={labels.labelNext(nextMonth)}
        disabled={!nextMonth}
        onClick={() => {
          if (nextMonth) {
            goToMonth(nextMonth);
          }
        }}
        className={monthNavButtonClassName}
      >
        <ChevronRight className="size-4" aria-hidden="true" />
      </button>
    </div>
  );
}

interface SearchRangeCalendarProps {
  readonly selected: DateRange | undefined;
  readonly defaultMonth: Date;
  readonly min: number;
  readonly disabled: Matcher | Matcher[];
  readonly onSelect: (range: DateRange | undefined) => void;
}

export function SearchRangeCalendar({
  selected,
  defaultMonth,
  min,
  disabled,
  onSelect,
}: SearchRangeCalendarProps) {
  return (
    <Calendar
      autoFocus
      mode="range"
      timeZone={SERVICE_TIMEZONE}
      selected={selected}
      defaultMonth={defaultMonth}
      onSelect={onSelect}
      numberOfMonths={2}
      min={min}
      excludeDisabled
      hideNavigation
      disabled={disabled}
      className="w-full bg-white p-0"
      classNames={calendarClassNames}
      components={{ MonthCaption: SearchMonthCaption }}
    />
  );
}

interface SearchSingleCalendarProps {
  readonly selected: Date | undefined;
  readonly defaultMonth: Date;
  readonly disabled: Matcher | Matcher[];
  readonly onSelect: (date: Date | undefined) => void;
}

export function SearchSingleCalendar({
  selected,
  defaultMonth,
  disabled,
  onSelect,
}: SearchSingleCalendarProps) {
  return (
    <Calendar
      autoFocus
      mode="single"
      timeZone={SERVICE_TIMEZONE}
      selected={selected}
      defaultMonth={defaultMonth}
      onSelect={onSelect}
      numberOfMonths={1}
      hideNavigation
      disabled={disabled}
      className="w-full bg-white p-0"
      classNames={calendarClassNames}
      components={{ MonthCaption: SearchMonthCaption }}
    />
  );
}
