import { z } from "zod";
import { SERVICE_TIMEZONE } from "~/time/timezone";

export const MAX_FLEET_SEARCH_LENGTH = 100;

const calendarDateSchema = z.iso.date();

const calendarDateFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: SERVICE_TIMEZONE,
  day: "numeric",
  month: "short",
  year: "numeric",
});

export function truncateFleetSearchQuery(value: string) {
  if (value.length <= MAX_FLEET_SEARCH_LENGTH) {
    return value;
  }

  let end = MAX_FLEET_SEARCH_LENGTH;
  const lastCodeUnit = value.charCodeAt(end - 1);
  if (lastCodeUnit >= 0xd800 && lastCodeUnit <= 0xdbff) {
    end -= 1;
  }

  return value.slice(0, end);
}

export function parseFleetDateRange(searchParams: URLSearchParams) {
  const parsedFrom = calendarDateSchema.safeParse(searchParams.get("from"));
  const parsedTo = calendarDateSchema.safeParse(searchParams.get("to"));
  const from = parsedFrom.success ? parsedFrom.data : null;
  const rawTo = parsedTo.success ? parsedTo.data : null;
  const to = from && rawTo && rawTo < from ? from : rawTo;

  return { from, to };
}

export function parseFleetPage(value: string | null) {
  return z.coerce
    .number()
    .int()
    .positive()
    .catch(1)
    .parse(value ?? 1);
}

export function toCalendarDateString(date: Date) {
  const year = String(date.getFullYear());
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function fromCalendarDateString(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

export function formatCalendarDateLabel(isoDate: string) {
  const [year, month, day] = isoDate.split("-").map(Number);
  return calendarDateFormatter.format(new Date(Date.UTC(year, month - 1, day, 12)));
}

/** Africa/Lagos observes UTC+01:00 year-round with no DST transitions. */
export function toLagosDayStartIso(isoDate: string) {
  return `${isoDate}T00:00:00+01:00`;
}

export function toLagosDayEndIso(isoDate: string) {
  return `${isoDate}T23:59:59.999+01:00`;
}
