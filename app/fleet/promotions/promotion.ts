import type { FleetOwnerPromotion } from "~/api/fleet/promotions/schema";
import { formatZonedDate, SERVICE_TIMEZONE } from "~/time/timezone";

export type PromotionStatus = "active" | "upcoming" | "expired" | "inactive";

export const PROMOTION_STATUSES = [
  "active",
  "upcoming",
  "expired",
  "inactive",
] as const satisfies readonly PromotionStatus[];

const promotionDateFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: SERVICE_TIMEZONE,
  day: "numeric",
  month: "short",
  year: "numeric",
});

export function getPromotionStatus(
  promotion: Pick<FleetOwnerPromotion, "isActive" | "startDate" | "endDate">,
  now: string,
): PromotionStatus {
  if (!promotion.isActive) {
    return "inactive";
  }

  if (now < promotion.startDate) {
    return "upcoming";
  }

  return now >= promotion.endDate ? "expired" : "active";
}

export function getPromotionTitle(promotion: Pick<FleetOwnerPromotion, "name">) {
  return promotion.name?.trim() || "Promotion";
}

export function formatPromotionCarLabel(
  car: FleetOwnerPromotion["car"],
  options?: { readonly includeRegistration?: boolean },
) {
  if (!car) {
    return "All cars";
  }

  const base = `${car.make} ${car.model} ${car.year}`;
  return options?.includeRegistration ? `${base} (${car.registrationNumber})` : base;
}

export function formatPromotionStartDate(startDate: string) {
  return promotionDateFormat.format(new Date(startDate));
}

export function formatPromotionEndDate(endDate: string) {
  const inclusiveEnd = new Date(new Date(endDate).getTime() - 1);
  return promotionDateFormat.format(inclusiveEnd);
}

export function formatPromotionDateRange(
  promotion: Pick<FleetOwnerPromotion, "startDate" | "endDate">,
) {
  const start = new Date(promotion.startDate);
  const inclusiveEnd = new Date(new Date(promotion.endDate).getTime() - 1);

  return promotionDateFormat.formatRange(start, inclusiveEnd);
}

export function matchesPromotionSearch(promotion: FleetOwnerPromotion, query: string) {
  const normalized = query.trim().toLocaleLowerCase();
  if (normalized.length === 0) {
    return true;
  }

  const haystack = [
    getPromotionTitle(promotion),
    formatPromotionCarLabel(promotion.car, { includeRegistration: true }),
    `${promotion.discountValue}%`,
  ]
    .join(" ")
    .toLocaleLowerCase();

  return haystack.includes(normalized);
}

export function matchesPromotionDateRange(
  promotion: Pick<FleetOwnerPromotion, "startDate" | "endDate">,
  from: string | null,
  to: string | null,
) {
  if (!from && !to) {
    return true;
  }

  const promotionStartDay = formatZonedDate(new Date(promotion.startDate));
  const promotionEndDay = formatZonedDate(new Date(new Date(promotion.endDate).getTime() - 1));

  if (from && promotionEndDay < from) {
    return false;
  }

  if (to && promotionStartDay > to) {
    return false;
  }

  return true;
}

export function formatCalendarDateLabel(isoDate: string) {
  const [year, month, day] = isoDate.split("-").map(Number);
  return promotionDateFormat.format(new Date(Date.UTC(year, month - 1, day, 12)));
}
