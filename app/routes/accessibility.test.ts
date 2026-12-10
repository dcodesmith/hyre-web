import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("react-router", () => ({
  Link: ({ children, to, ...props }: { children?: ReactNode; to: string }) =>
    createElement("a", { href: to, ...props }, children),
}));

import { LEGAL_CONSTANTS } from "~/content/legal";
import { staticPageHeaders } from "~/seo/metadata";
import AccessibilityPage, { headers, meta } from "./accessibility";

describe("accessibility route", () => {
  it("exports static page cache headers and canonical metadata", () => {
    expect(headers()).toEqual(staticPageHeaders());
    expect(meta()).toEqual(
      expect.arrayContaining([
        { title: "Accessibility Statement | Tripdly" },
        { tagName: "link", rel: "canonical", href: "https://tripdly.com/accessibility" },
      ]),
    );
  });

  it("renders WCAG 2.1 AA commitment, third-party limitations, and direct support contact", () => {
    const markup = renderToStaticMarkup(createElement(AccessibilityPage));

    expect(markup).toContain("Accessibility Statement");
    expect(markup).toContain("WCAG 2.1 Level AA");
    expect(markup).toContain("Flutterwave");
    expect(markup).toContain(LEGAL_CONSTANTS.supportEmail);
    expect(markup).toContain(LEGAL_CONSTANTS.supportPhoneDisplay);
  });
});
