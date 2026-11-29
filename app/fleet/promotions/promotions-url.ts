import { z } from "zod";
import { PROMOTION_STATUSES, type PromotionStatus } from "./promotion";

const statusSchema = z.enum(PROMOTION_STATUSES);
const dateSchema = z.iso.date();

export const MAX_PROMOTION_SEARCH_LENGTH = 100;
export const PROMOTIONS_PAGE_SIZE = 10;

function truncateSearchQuery(value: string) {
  if (value.length <= MAX_PROMOTION_SEARCH_LENGTH) {
    return value;
  }

  let end = MAX_PROMOTION_SEARCH_LENGTH;
  const lastCodeUnit = value.charCodeAt(end - 1);
  if (lastCodeUnit >= 0xd800 && lastCodeUnit <= 0xdbff) {
    end -= 1;
  }

  return value.slice(0, end);
}

export type PromotionsView = {
  readonly q: string;
  readonly status: PromotionStatus | null;
  readonly from: string | null;
  readonly to: string | null;
  readonly page: number;
  readonly create: boolean;
};

export function parsePromotionsView(searchParams: URLSearchParams): PromotionsView {
  const q = truncateSearchQuery(searchParams.get("q") ?? "");
  const parsedStatus = statusSchema.safeParse(searchParams.get("status"));
  const parsedFrom = dateSchema.safeParse(searchParams.get("from"));
  const parsedTo = dateSchema.safeParse(searchParams.get("to"));
  const from = parsedFrom.success ? parsedFrom.data : null;
  const rawTo = parsedTo.success ? parsedTo.data : null;
  const to = from && rawTo && rawTo < from ? from : rawTo;
  const page = z.coerce
    .number()
    .int()
    .positive()
    .catch(1)
    .parse(searchParams.get("page") ?? 1);

  return {
    q,
    status: parsedStatus.success ? parsedStatus.data : null,
    from,
    to,
    page,
    create: searchParams.get("create") === "1",
  };
}

export function serializePromotionsView(view: PromotionsView) {
  const searchParams = new URLSearchParams();
  const query = truncateSearchQuery(view.q);

  if (query.length > 0) {
    searchParams.set("q", query);
  }
  if (view.status) {
    searchParams.set("status", view.status);
  }
  if (view.from) {
    searchParams.set("from", view.from);
  }
  if (view.to) {
    searchParams.set("to", view.to);
  }
  if (view.page > 1) {
    searchParams.set("page", String(view.page));
  }
  if (view.create) {
    searchParams.set("create", "1");
  }

  return searchParams;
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
