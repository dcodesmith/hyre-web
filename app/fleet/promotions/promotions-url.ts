import { z } from "zod";
import {
  MAX_FLEET_SEARCH_LENGTH,
  parseFleetDateRange,
  parseFleetPage,
  truncateFleetSearchQuery,
} from "../fleet-list-url";
import { PROMOTION_STATUSES, type PromotionStatus } from "./promotion";

const statusSchema = z.enum(PROMOTION_STATUSES);

export const MAX_PROMOTION_SEARCH_LENGTH = MAX_FLEET_SEARCH_LENGTH;
export const PROMOTIONS_PAGE_SIZE = 10;

export type PromotionsView = {
  readonly q: string;
  readonly status: PromotionStatus | null;
  readonly from: string | null;
  readonly to: string | null;
  readonly page: number;
  readonly create: boolean;
};

export function parsePromotionsView(searchParams: URLSearchParams): PromotionsView {
  const q = truncateFleetSearchQuery(searchParams.get("q") ?? "");
  const parsedStatus = statusSchema.safeParse(searchParams.get("status"));
  const { from, to } = parseFleetDateRange(searchParams);

  return {
    q,
    status: parsedStatus.success ? parsedStatus.data : null,
    from,
    to,
    page: parseFleetPage(searchParams.get("page")),
    create: searchParams.get("create") === "1",
  };
}

export function serializePromotionsView(view: PromotionsView) {
  const searchParams = new URLSearchParams();
  const query = truncateFleetSearchQuery(view.q);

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
