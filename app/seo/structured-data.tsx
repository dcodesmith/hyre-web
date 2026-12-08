import { HOME_FAQ_ITEMS } from "~/content/home";
import { LEGAL_CONSTANTS } from "~/content/legal";
import { SITE_ORIGIN } from "~/seo/metadata";

interface BreadcrumbItem {
  readonly name: string;
  readonly url: string;
}

interface FaqItem {
  readonly answer: string;
  readonly question: string;
}

interface StructuredDataProps {
  readonly value: object;
}

interface BreadcrumbStructuredDataProps {
  readonly items: readonly BreadcrumbItem[];
}

interface FaqStructuredDataProps {
  readonly items: readonly FaqItem[];
}

function serializeStructuredData(value: object): string {
  return JSON.stringify(value).replaceAll("<", String.raw`\u003c`);
}

function RawStructuredData({ json }: { readonly json: string }) {
  // biome-ignore lint/security/noDangerouslySetInnerHtml: JSON-LD requires raw script text; "<" is escaped by serializeStructuredData.
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}

function StructuredData({ value }: StructuredDataProps) {
  return <RawStructuredData json={serializeStructuredData(value)} />;
}

const faqJsonCache = new WeakMap<readonly FaqItem[], string>();
const breadcrumbJsonCache = new WeakMap<readonly BreadcrumbItem[], string>();

export function BreadcrumbStructuredData({ items }: BreadcrumbStructuredDataProps) {
  let json = breadcrumbJsonCache.get(items);
  if (json === undefined) {
    json = serializeStructuredData({
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: items.map((item, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: item.name,
        item: item.url,
      })),
    });
    breadcrumbJsonCache.set(items, json);
  }

  return <RawStructuredData json={json} />;
}

export function FaqStructuredData({ items }: FaqStructuredDataProps) {
  let json = faqJsonCache.get(items);
  if (json === undefined) {
    json = serializeStructuredData({
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: items.map((item) => ({
        "@type": "Question",
        name: item.question,
        acceptedAnswer: {
          "@type": "Answer",
          text: item.answer,
        },
      })),
    });
    faqJsonCache.set(items, json);
  }

  return <RawStructuredData json={json} />;
}

interface VehicleStructuredDataProps {
  readonly name: string;
  readonly description: string;
  readonly image: string;
  readonly url: string;
  readonly brand: string;
  readonly model: string;
  readonly year: number;
  readonly color: string | null;
  readonly seatingCapacity: number;
  readonly vehicleType: string;
  readonly price: number;
}

export function VehicleStructuredData({
  name,
  description,
  image,
  url,
  brand,
  model,
  year,
  color,
  seatingCapacity,
  vehicleType,
  price,
}: VehicleStructuredDataProps) {
  return (
    <StructuredData
      value={{
        "@context": "https://schema.org",
        "@type": "Vehicle",
        name,
        description,
        image,
        url,
        brand: {
          "@type": "Brand",
          name: brand,
        },
        model,
        vehicleModelDate: String(year),
        color: color ?? undefined,
        seatingCapacity,
        vehicleConfiguration: vehicleType,
        offers: {
          "@type": "Offer",
          price,
          priceCurrency: "NGN",
          availability: "https://schema.org/InStock",
          description:
            "Base 12-hour daily chauffeur rate in NGN; promotions, optional add-ons, fuel upgrade, platform fee, and VAT are calculated at checkout.",
        },
      }}
    />
  );
}

const HOME_LOCAL_BUSINESS_JSON = serializeStructuredData({
  "@context": "https://schema.org",
  "@type": "LocalBusiness",
  name: LEGAL_CONSTANTS.companyName,
  url: SITE_ORIGIN,
  logo: `${SITE_ORIGIN}/logo.svg`,
  image: `${SITE_ORIGIN}/og-image.png`,
  description:
    "Chauffeur-driven car hire for airport transfers, corporate travel, day trips, and special occasions in Lagos, Nigeria.",
  telephone: LEGAL_CONSTANTS.supportPhone,
  email: LEGAL_CONSTANTS.supportEmail,
  address: {
    "@type": "PostalAddress",
    addressLocality: "Lagos",
    addressCountry: "NG",
  },
  areaServed: {
    "@type": "AdministrativeArea",
    name: "Lagos State, Nigeria",
  },
  currenciesAccepted: "NGN",
  openingHoursSpecification: {
    "@type": "OpeningHoursSpecification",
    dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
    opens: "00:00",
    closes: "23:59",
  },
  priceRange: "₦₦",
});

const HOME_WEBSITE_JSON = serializeStructuredData({
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: LEGAL_CONSTANTS.companyName,
  url: SITE_ORIGIN,
  potentialAction: {
    "@type": "SearchAction",
    target: `${SITE_ORIGIN}/search?q={search_term_string}`,
    "query-input": "required name=search_term_string",
  },
});

const HOME_SERVICE_JSON = serializeStructuredData({
  "@context": "https://schema.org",
  "@type": "Service",
  name: "Lagos Chauffeur & Airport Transfer Service",
  serviceType: "Chauffeur Service",
  description:
    "Vetted chauffeur-driven car hire and Murtala Muhammed International Airport (MMIA) pickups across Lagos, Nigeria with live flight tracking and upfront NGN pricing.",
  provider: {
    "@type": "Organization",
    name: LEGAL_CONSTANTS.companyName,
    url: SITE_ORIGIN,
  },
  areaServed: {
    "@type": "AdministrativeArea",
    name: "Lagos State, Nigeria",
  },
});

interface ServiceStructuredDataProps {
  readonly name: string;
  readonly serviceType: string;
  readonly description: string;
  readonly url: string;
}

export function ServiceStructuredData({
  name,
  serviceType,
  description,
  url,
}: ServiceStructuredDataProps) {
  return (
    <StructuredData
      value={{
        "@context": "https://schema.org",
        "@type": "Service",
        name,
        serviceType,
        description,
        url,
        provider: {
          "@type": "Organization",
          name: LEGAL_CONSTANTS.companyName,
          url: SITE_ORIGIN,
        },
        areaServed: {
          "@type": "AdministrativeArea",
          name: "Lagos State, Nigeria",
        },
      }}
    />
  );
}

export function HomeStructuredData() {
  return (
    <>
      <RawStructuredData json={HOME_LOCAL_BUSINESS_JSON} />
      <RawStructuredData json={HOME_WEBSITE_JSON} />
      <RawStructuredData json={HOME_SERVICE_JSON} />
      <FaqStructuredData items={HOME_FAQ_ITEMS} />
    </>
  );
}
