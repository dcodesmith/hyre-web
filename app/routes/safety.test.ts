import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("react-router", () => ({
  Link: ({ children, to, ...props }: { children?: ReactNode; to: string }) =>
    createElement("a", { href: to, ...props }, children),
}));

import { LEGAL_CONSTANTS } from "~/content/legal";
import { staticPageHeaders } from "~/seo/metadata";
import SafetyPage, { headers, meta } from "./safety";

describe("safety route", () => {
  it("exports static page cache headers and canonical metadata", () => {
    expect(headers()).toEqual(staticPageHeaders());
    expect(meta()).toEqual(
      expect.arrayContaining([
        { title: "Safety & Security | Tripdly" },
        { tagName: "link", rel: "canonical", href: "https://tripdly.com/safety" },
      ]),
    );
  });

  it("renders factual safety sections and support links without unbuilt feature claims", () => {
    const markup = renderToStaticMarkup(createElement(SafetyPage));

    expect(markup).toContain("Safety &amp; Security");
    expect(markup).toContain("Fleet Owner &amp; Chauffeur Vetting");
    expect(markup).toContain("Vehicle Review &amp; Standards");
    expect(markup).toContain("Airport Pickup &amp; Trip Monitoring");
    expect(markup).toContain("Secure Payments &amp; Cancellation Protection");
    expect(markup).toContain("24/7 Support &amp; Incident Reporting");
    expect(markup).toContain(LEGAL_CONSTANTS.supportEmail);
    expect(markup).toContain(LEGAL_CONSTANTS.supportPhoneDisplay);
    expect(markup).toContain('href="/faq"');
    expect(markup).toContain('href="/terms"');
    expect(markup).not.toMatch(/\bSOS\b|\bGPS\b/i);
  });
});
