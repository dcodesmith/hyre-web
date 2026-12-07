import { describe, expect, it } from "vitest";

import {
  API_CATALOG_CONTENT_TYPE,
  buildApiCatalogJson,
  buildLlmsTxt,
  prefersMarkdown,
  renderPublicPageMarkdown,
} from "./agent-discovery";

describe("agent-discovery", () => {
  it("builds an RFC 9727 api-catalog Linkset pointing to openapi.json", () => {
    expect(API_CATALOG_CONTENT_TYPE).toBe(
      'application/linkset+json; profile="https://www.rfc-editor.org/info/rfc9727"',
    );
    const parsed = JSON.parse(buildApiCatalogJson("https://api.tripdly.com/")) as {
      linkset: Array<{
        anchor: string;
        "service-desc": Array<{ href: string; type: string }>;
      }>;
    };

    expect(parsed).toEqual({
      linkset: [
        {
          anchor: "https://api.tripdly.com",
          "service-desc": [
            {
              href: "https://api.tripdly.com/openapi.json",
              type: "application/vnd.oai.openapi+json",
            },
          ],
        },
      ],
    });
  });

  it("builds llms.txt with accurate Lagos policies, landing pages, and API links", () => {
    const llms = buildLlmsTxt("https://tripdly.com/", "https://api.tripdly.com/");

    expect(llms).toContain("All of Lagos State, Nigeria");
    expect(llms).toContain("40-minute post-landing pickup buffer");
    expect(llms).toContain("12 hours before pickup");
    expect(llms).toContain("https://tripdly.com/lagos-airport-transfer");
    expect(llms).toContain("https://tripdly.com/chauffeur-service-lagos");
    expect(llms).toContain("https://api.tripdly.com/openapi.json");
    expect(llms).toContain("https://tripdly.com/.well-known/api-catalog");
    expect(llms).toContain("https://tripdly.com/cars/{slug}--{publicRef}");
  });

  it("detects Accept: text/markdown preference cleanly", () => {
    expect(
      prefersMarkdown(
        new Request("https://tripdly.com/", { headers: { accept: "text/markdown" } }),
      ),
    ).toBe(true);
    expect(
      prefersMarkdown(
        new Request("https://tripdly.com/", {
          headers: { accept: "text/markdown;q=1.0, text/html;q=0.8" },
        }),
      ),
    ).toBe(true);
    expect(
      prefersMarkdown(
        new Request("https://tripdly.com/", {
          headers: { accept: "text/html, application/xhtml+xml, text/markdown;q=0.5" },
        }),
      ),
    ).toBe(false);
    expect(
      prefersMarkdown(
        new Request("https://tripdly.com/", {
          headers: { accept: "text/markdown;q=0.5, text/*;q=1" },
        }),
      ),
    ).toBe(false);
    expect(
      prefersMarkdown(
        new Request("https://tripdly.com/", {
          headers: { accept: "text/markdown;q=0.5, */*;q=1" },
        }),
      ),
    ).toBe(false);
    expect(
      prefersMarkdown(
        new Request("https://tripdly.com/", {
          headers: { accept: "text/markdown;q=0.5, text/html;q=0.2, */*;q=1" },
        }),
      ),
    ).toBe(true);
    expect(
      prefersMarkdown(
        new Request("https://tripdly.com/", {
          headers: { accept: "text/markdown;q=0.8, */*;q=0.5" },
        }),
      ),
    ).toBe(true);
    expect(
      prefersMarkdown(
        new Request("https://tripdly.com/", {
          method: "POST",
          headers: { accept: "text/markdown" },
        }),
      ),
    ).toBe(false);
  });

  it("renders markdown for supported public pages and .md aliases only", () => {
    const homeMd = renderPublicPageMarkdown(
      "/index.md",
      "https://tripdly.com",
      "https://api.tripdly.com",
    );
    const airportMd = renderPublicPageMarkdown(
      "/lagos-airport-transfer",
      "https://tripdly.com",
      "https://api.tripdly.com",
    );
    const chauffeurMd = renderPublicPageMarkdown(
      "/chauffeur-service-lagos.md",
      "https://tripdly.com",
      "https://api.tripdly.com",
    );

    expect(homeMd).toContain("Canonical URL: https://tripdly.com/");
    expect(airportMd).toContain("Murtala Muhammed International Airport");
    expect(chauffeurMd).toContain("Chauffeur Service in Lagos");
    expect(
      renderPublicPageMarkdown("/admin", "https://tripdly.com", "https://api.tripdly.com"),
    ).toBeNull();
  });
});
