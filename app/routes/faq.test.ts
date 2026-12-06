import { describe, expect, it } from "vitest";
import { FAQ_ITEMS } from "~/content/faq";
import { loader } from "./faq";

function loadFaq(search = "") {
  return loader({
    request: new Request(`https://tripdly.com/faq${search}`),
  });
}

function literalMatchCount(query: string) {
  const needle = query.toLowerCase();
  return FAQ_ITEMS.filter(
    (item) =>
      item.question.toLowerCase().includes(needle) || item.answer.toLowerCase().includes(needle),
  ).length;
}

describe("faq loader", () => {
  it("returns every item when no query is present", () => {
    expect(loadFaq()).toEqual({ matchedCount: FAQ_ITEMS.length });
  });

  it("counts case-insensitive literal matches", () => {
    const matchedCount = literalMatchCount("airport");

    expect(matchedCount).toBeGreaterThan(0);
    expect(loadFaq("?q=AIRPORT")).toEqual({ matchedCount });
  });

  it("treats regex metacharacters in q as literal text", () => {
    expect(loadFaq("?q=%5B")).toEqual({ matchedCount: literalMatchCount("[") });
    expect(loadFaq("?q=.*")).toEqual({ matchedCount: literalMatchCount(".*") });
  });
});
