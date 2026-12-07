import { FAQ_CATEGORIES } from "~/content/faq";
import { HOME_FAQ_ITEMS } from "~/content/home";
import { LEGAL_CONSTANTS } from "~/content/legal";

export const API_CATALOG_CONTENT_TYPE =
  'application/linkset+json; profile="https://www.rfc-editor.org/info/rfc9727"';

export const MARKDOWN_CONTENT_TYPE = "text/markdown; charset=utf-8";

const MARKDOWN_PAGE_MAP: Readonly<Record<string, string>> = {
  "/": "/",
  "/index.md": "/",
  "/lagos-airport-transfer": "/lagos-airport-transfer",
  "/lagos-airport-transfer.md": "/lagos-airport-transfer",
  "/chauffeur-service-lagos": "/chauffeur-service-lagos",
  "/chauffeur-service-lagos.md": "/chauffeur-service-lagos",
  "/faq": "/faq",
  "/faq.md": "/faq",
  "/about": "/about",
  "/about.md": "/about",
  "/search": "/search",
  "/search.md": "/search",
};

function normalizeOrigin(origin: string): string {
  return origin.trim().replace(/\/+$/, "");
}

export function resolvePublicApiOrigin(apiOrigin: string | undefined): string {
  if (apiOrigin && apiOrigin.trim().length > 0) {
    return normalizeOrigin(apiOrigin);
  }
  return "https://api.tripdly.com";
}

export function buildApiCatalogJson(apiOrigin: string): string {
  const normalizedApiOrigin = resolvePublicApiOrigin(apiOrigin);

  return JSON.stringify(
    {
      linkset: [
        {
          anchor: normalizedApiOrigin,
          "service-desc": [
            {
              href: `${normalizedApiOrigin}/openapi.json`,
              type: "application/vnd.oai.openapi+json",
            },
          ],
        },
      ],
    },
    null,
    2,
  );
}

export function buildLlmsTxt(origin: string, apiOrigin: string): string {
  const site = normalizeOrigin(origin);
  const api = resolvePublicApiOrigin(apiOrigin);

  return `# ${LEGAL_CONSTANTS.companyName}

> Chauffeur-driven car hire and Murtala Muhammed International Airport (MMIA / LOS) pickup platform in Lagos, Nigeria — built for diaspora, executive, and local travellers who want vetted chauffeurs, verified AC vehicles, live flight tracking, and upfront online pricing.

## Service Summary

- **Coverage Area:** All of Lagos State, Nigeria (mainland and island — including MMIA Terminal 1 & MMA2, Ikeja, Ikoyi, Victoria Island, Lekki, Ajah, Surulere, Yaba, Festac, Ikorodu, Badagry, and Epe).
- **Booking Types (Africa/Lagos timezone, WAT / UTC+1):**
  - **Airport Pickup (\`AIRPORT_PICKUP\`):** 24/7 pickup at Murtala Muhammed International Airport (MMIA) to any Lagos drop-off. Minimum 1 hour advance notice, live flight tracking with automatic delay adjustment, and a 40-minute post-landing pickup buffer.
  - **Day Hire (\`DAY\`):** 12-hour chauffeur booking starting between 7:00 AM and 11:00 AM Lagos time (same-day cutoff 11:00 AM).
  - **Night Service (\`NIGHT\`):** 6-hour evening/overnight chauffeur service from 11:00 PM to 5:00 AM.
  - **Full Day Charter (\`FULL_DAY\`):** 24-hour chauffeur booking starting between 6:00 AM and 11:00 PM.
- **Vehicles:** Verified air-conditioned sedans, SUVs, crossovers, and vans across \`STANDARD\`, \`EXECUTIVE\`, \`LUXURY\`, and \`ULTRA_LUXURY\` tiers.
- **Pricing & Payments:** All bookings are priced transparently in Nigerian Naira (\`NGN\`) upfront before payment — including base rate, active promotions, optional add-ons, fuel upgrade, platform fee, and VAT. Checkout via Flutterwave accepts international Visa and Mastercard cards (UK, US, EU, Canada) as well as Nigerian cards and bank transfers.
- **Modifications & Cancellations:** Confirmed paid bookings can be modified or cancelled up to 12 hours before pickup.
- **Support:** ${LEGAL_CONSTANTS.supportEmail} | ${LEGAL_CONSTANTS.supportPhoneDisplay}

## Key Public Pages

- [Home](${site}/): Overview of Tripdly chauffeur services in Lagos ([Markdown](${site}/index.md))
- [Lagos Airport Transfer (MMIA)](${site}/lagos-airport-transfer): Pre-booked airport pickups with live flight tracking anywhere across Lagos State ([Markdown](${site}/lagos-airport-transfer.md))
- [Chauffeur Service Lagos](${site}/chauffeur-service-lagos): Daily, full-day, night, corporate, and event chauffeur hire in Lagos ([Markdown](${site}/chauffeur-service-lagos.md))
- [Search Vehicles](${site}/search): Live browseable catalogue of approved Lagos vehicles and indicative NGN rates ([Markdown](${site}/search.md))
- [Frequently Asked Questions](${site}/faq): Booking, airport transfer, flight delay, payment, cancellation, and coverage FAQs ([Markdown](${site}/faq.md))
- [About Tripdly](${site}/about): Company overview and fleet owner marketplace ([Markdown](${site}/about.md))

## Machine-Readable API & Discovery

- [OpenAPI 3.1 Specification](${api}/openapi.json): Public vehicle search (\`GET /api/cars/search\`), public vehicle detail (\`GET /api/cars/by-ref/{publicRef}\`), and authoritative pricing preview (\`POST /api/bookings/pricing-preview\`).
- [API Catalog (RFC 9727)](${site}/.well-known/api-catalog): Linkset pointing to Tripdly's OpenAPI description.
- [XML Sitemap](${site}/sitemap.xml): Canonical indexable URLs including live public vehicle pages.

> Note for AI agents: Use \`GET ${api}/api/cars/search\` for live availability and \`POST ${api}/api/bookings/pricing-preview\` for authoritative NGN totals, then hand customers off to \`${site}/cars/{slug}--{publicRef}\` to complete checkout and payment in the browser.
`;
}

function parseAcceptQuality(params: readonly string[]): number {
  for (const param of params) {
    const [key, val] = param.trim().split("=");
    if (key === "q" && val !== undefined) {
      const parsed = Number.parseFloat(val);
      if (!Number.isNaN(parsed)) {
        return Math.min(1, Math.max(0, parsed));
      }
    }
  }
  return 1;
}

export function prefersMarkdown(request: Request): boolean {
  if (request.method.toUpperCase() !== "GET") {
    return false;
  }

  const accept = request.headers.get("accept");
  if (!accept?.toLowerCase().includes("text/markdown")) {
    return false;
  }

  const qualities = new Map<string, number>();

  for (const rawPart of accept.split(",")) {
    const [rawType, ...params] = rawPart.trim().toLowerCase().split(";");
    const type = rawType?.trim();
    if (!type) continue;

    const q = parseAcceptQuality(params);
    const current = qualities.get(type);
    if (current === undefined || q > current) {
      qualities.set(type, q);
    }
  }

  const markdownQ = qualities.get("text/markdown");
  if (markdownQ === undefined || markdownQ <= 0) {
    return false;
  }

  const htmlQ = qualities.get("text/html") ?? qualities.get("text/*") ?? qualities.get("*/*") ?? 0;
  return markdownQ >= htmlQ;
}

export function resolveMarkdownCanonicalPath(pathname: string): string | null {
  return MARKDOWN_PAGE_MAP[pathname] ?? null;
}

export function renderPublicPageMarkdown(
  pathname: string,
  origin: string,
  apiOrigin: string,
): string | null {
  const canonicalPath = resolveMarkdownCanonicalPath(pathname);
  if (!canonicalPath) {
    return null;
  }

  const site = normalizeOrigin(origin);
  const api = resolvePublicApiOrigin(apiOrigin);

  switch (canonicalPath) {
    case "/":
      return [
        `# Tripdly — Chauffeur-Driven Car Hire & Airport Pickups in Lagos`,
        ``,
        `Canonical URL: ${site}/`,
        ``,
        `Tripdly connects travellers flying into or moving around Lagos, Nigeria with vetted chauffeurs and verified, air-conditioned vehicles — with upfront NGN pricing and international Visa/Mastercard checkout.`,
        ``,
        `## Services in Lagos`,
        `- **Airport Pickup (MMIA / LOS):** 24/7 pickups from Murtala Muhammed International Airport to Ikoyi, Victoria Island, Lekki, Ajah, Ikeja, and across Lagos with real-time flight tracking and a 40-minute post-landing pickup buffer. [Details](${site}/lagos-airport-transfer)`,
        `- **Day Hire (12 hours):** Starts 7:00 AM–11:00 AM Lagos time (same-day cutoff 11:00 AM). [Details](${site}/chauffeur-service-lagos)`,
        `- **Night Service (6 hours):** 11:00 PM–5:00 AM Lagos time.`,
        `- **Full Day Charter (24 hours):** Starts 6:00 AM–11:00 PM Lagos time.`,
        ``,
        `## Frequently Asked Questions`,
        ...HOME_FAQ_ITEMS.flatMap((item) => [`### ${item.question}`, item.answer, ""]),
        `## Live Availability & Pricing API`,
        `- Browse fleet: ${site}/search`,
        `- OpenAPI 3.1 spec: ${api}/openapi.json`,
        `- Full llms.txt summary: ${site}/llms.txt`,
        ``,
      ].join("\n");

    case "/lagos-airport-transfer":
      return [
        `# Lagos Airport Transfer (Murtala Muhammed International Airport — MMIA / LOS)`,
        ``,
        `Canonical URL: ${site}/lagos-airport-transfer`,
        ``,
        `Pre-book a vetted chauffeur and air-conditioned SUV or sedan from Murtala Muhammed International Airport (MMIA Terminal 1 & MMA2) to Ikoyi, Victoria Island, Lekki, Ajah, Ikeja, or anywhere in Lagos before you board.`,
        ``,
        `## Key Facts`,
        `- **Live flight tracking:** Enter your inbound Lagos flight number and Tripdly tracks delays automatically so your chauffeur adjusts without extra hassle.`,
        `- **Pickup buffer:** 40 minutes post-landing buffer built into every airport pickup.`,
        `- **Advance notice:** Minimum 1 hour before flight arrival; available 24/7.`,
        `- **Coverage:** All drop-off addresses anywhere within Lagos State, Nigeria (mainland and island).`,
        `- **Payment:** Upfront itemized NGN pricing via Flutterwave; supports UK, US, EU, Canada Visa/Mastercard and Nigerian payment methods.`,
        `- **Changes & cancellations:** Up to 12 hours before pickup.`,
        ``,
        `## Book Now`,
        `- Search Airport Pickup vehicles: ${site}/search?bookingType=AIRPORT_PICKUP`,
        `- API discovery: ${api}/openapi.json`,
        ``,
      ].join("\n");

    case "/chauffeur-service-lagos":
      return [
        `# Chauffeur Service in Lagos — Daily, Full-Day, Corporate & Event Car Hire`,
        ``,
        `Canonical URL: ${site}/chauffeur-service-lagos`,
        ``,
        `Hire a vetted private driver and verified air-conditioned sedan, SUV, crossover, or van anywhere across Lagos State — mainland and island, including Ikoyi, Victoria Island, Lekki, Ajah, Ikeja, Yaba, Surulere, Ikorodu, Badagry, and Epe.`,
        ``,
        `## Booking Options (Africa/Lagos Timezone)`,
        `- **Day Hire (\`DAY\`):** 12 hours (pickup starts between 7:00 AM and 11:00 AM; same-day cutoff 11:00 AM).`,
        `- **Full Day Charter (\`FULL_DAY\`):** 24 hours (pickup starts between 6:00 AM and 11:00 PM).`,
        `- **Night Service (\`NIGHT\`):** 6 hours (11:00 PM to 5:00 AM).`,
        `- **Airport Pickup (\`AIRPORT_PICKUP\`):** 24/7 MMIA transfers with live flight tracking.`,
        ``,
        `## Vehicle Tiers`,
        `- **Standard, Executive, Luxury, and Ultra Luxury** vehicles from approved Lagos fleet owners.`,
        `- Transparent upfront NGN checkout total (base rate, promotions, optional add-ons, optional full-tank fuel upgrade, platform fee, and VAT).`,
        ``,
        `## Book Now`,
        `- Browse live vehicles: ${site}/search`,
        `- Authoritative pricing API: ${api}/openapi.json`,
        ``,
      ].join("\n");

    case "/faq":
      return [
        `# Tripdly Frequently Asked Questions`,
        ``,
        `Canonical URL: ${site}/faq`,
        ``,
        ...FAQ_CATEGORIES.flatMap((cat) => [
          `## ${cat.name}`,
          ``,
          ...cat.questions.flatMap((q) => [`### ${q.question}`, q.answer, ""]),
        ]),
      ].join("\n");

    case "/about":
      return [
        `# About Tripdly`,
        ``,
        `Canonical URL: ${site}/about`,
        ``,
        `Tripdly is a chauffeur-driven car hire marketplace operating in Lagos, Nigeria. We connect vetted fleet owners and owner-drivers with diaspora, executive, and local travellers seeking reliable airport transfers and daily chauffeur service.`,
        ``,
        `- Website: ${site}`,
        `- Support: ${LEGAL_CONSTANTS.supportEmail} | ${LEGAL_CONSTANTS.supportPhoneDisplay}`,
        `- Browse vehicles: ${site}/search`,
        ``,
      ].join("\n");

    case "/search":
      return [
        `# Search Chauffeur-Driven Vehicles in Lagos`,
        ``,
        `Canonical URL: ${site}/search`,
        ``,
        `Use the Tripdly search page to browse live available sedans, SUVs, crossovers, and vans in Lagos by booking type (\`AIRPORT_PICKUP\`, \`DAY\`, \`NIGHT\`, \`FULL_DAY\`), dates, vehicle type, service tier, capacity, and NGN price range.`,
        ``,
        `For programmatic real-time discovery and authoritative NGN pricing previews:`,
        `- OpenAPI 3.1 spec: ${api}/openapi.json`,
        `- Public car search: \`GET ${api}/api/cars/search\``,
        `- Authoritative pricing preview: \`POST ${api}/api/bookings/pricing-preview\``,
        ``,
      ].join("\n");

    default:
      return null;
  }
}
