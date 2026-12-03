import type { FleetBooking, FleetBookingStatus } from "~/api/fleet/bookings/schema";
import type { BookingType } from "~/booking/types";
import { formatCurrency } from "~/money/currency";
import { SERVICE_TIMEZONE } from "~/time/timezone";

export const FLEET_BOOKING_STATUSES: readonly FleetBookingStatus[] = [
  "PENDING",
  "CONFIRMED",
  "ACTIVE",
  "COMPLETED",
  "CANCELLED",
  "REJECTED",
  "EXPIRED",
];

export type FleetBookingSummaryView = {
  readonly totalBookings: number;
  readonly completedBookings: number;
  readonly cancelledBookings: number;
};

const bookingTypeLabels: Readonly<Record<BookingType, string>> = {
  DAY: "Same day (12 hrs)",
  NIGHT: "Night booking",
  FULL_DAY: "Full day (24 hrs)",
  AIRPORT_PICKUP: "Airport pickup",
};

const datePartsFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: SERVICE_TIMEZONE,
  month: "short",
  day: "numeric",
  year: "numeric",
});

const timePartsFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: SERVICE_TIMEZONE,
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

function extractDateParts(date: Date) {
  const parts = datePartsFormatter.formatToParts(date);
  return {
    month: parts.find((part) => part.type === "month")?.value ?? "",
    day: parts.find((part) => part.type === "day")?.value ?? "",
    year: parts.find((part) => part.type === "year")?.value ?? "",
  };
}

function formatCompactTime(date: Date) {
  const parts = timePartsFormatter.formatToParts(date);
  const hour = parts.find((part) => part.type === "hour")?.value ?? "";
  const minute = parts.find((part) => part.type === "minute")?.value ?? "";
  const period = parts.find((part) => part.type === "dayPeriod")?.value?.toUpperCase() ?? "";
  return `${hour}:${minute}${period}`;
}

export function formatBookingCarTitle(car: FleetBooking["car"]) {
  return `${car.make} ${car.model}`.trim();
}

export function formatBookingTypeLabel(type: BookingType) {
  return bookingTypeLabels[type];
}

export function formatBookingAmount(booking: Pick<FleetBooking, "amount" | "currency">) {
  if (typeof booking.amount !== "number") {
    return "—";
  }
  return formatCurrency(booking.amount, booking.currency ?? "NGN");
}

export function formatBookingChauffeur(booking: Pick<FleetBooking, "chauffeur">) {
  if (!booking.chauffeur) {
    return "Unassigned";
  }
  return booking.chauffeur.name?.trim() || "Assigned chauffeur";
}

export function formatBookingDateTime(startIso: string, endIso: string) {
  const start = new Date(startIso);
  const end = new Date(endIso);
  const s = extractDateParts(start);
  const e = extractDateParts(end);
  const time = formatCompactTime(start);

  if (s.year === e.year && s.month === e.month && s.day === e.day) {
    return `${s.month} ${s.day} ${s.year}, ${time}`;
  }
  if (s.year === e.year && s.month === e.month) {
    return `${s.month} ${s.day}-${e.day} ${s.year}, ${time}`;
  }
  if (s.year === e.year) {
    return `${s.month} ${s.day}-${e.month} ${e.day} ${s.year}, ${time}`;
  }
  return `${s.month} ${s.day} ${s.year}-${e.month} ${e.day} ${e.year}, ${time}`;
}
