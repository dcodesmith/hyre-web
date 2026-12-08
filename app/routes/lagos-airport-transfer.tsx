import { ArrowRight, CheckCircle2, Clock, PlaneLanding, ShieldCheck } from "lucide-react";
import { Link } from "react-router";
import { Button } from "~/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "~/components/ui/card";
import { buildPageMetadata, SITE_ORIGIN } from "~/seo/metadata";
import {
  BreadcrumbStructuredData,
  FaqStructuredData,
  ServiceStructuredData,
} from "~/seo/structured-data";

const AIRPORT_BREADCRUMBS = [
  { name: "Home", url: SITE_ORIGIN },
  { name: "Lagos Airport Transfer", url: `${SITE_ORIGIN}/lagos-airport-transfer` },
] as const;

const AIRPORT_FAQ_ITEMS = [
  {
    question: "How do I book an airport pickup from Murtala Muhammed International Airport (MMIA)?",
    answer:
      "Select Airport Pickup on Tripdly, enter your inbound Lagos (MMIA / LOS) flight number and drop-off address anywhere in Lagos State, choose your verified vehicle, and pay securely online before you fly.",
  },
  {
    question: "What happens if my flight into Lagos is delayed?",
    answer:
      "Tripdly tracks your flight number in real time. If your flight is delayed, your chauffeur's pickup window adjusts automatically and includes a 40-minute post-landing pickup buffer.",
  },
  {
    question: "Which Lagos airport terminals do you cover?",
    answer:
      "We operate 24/7 across Murtala Muhammed International Airport (MMIA), covering international arrivals (Terminal 1 & New International Terminal) and domestic arrivals (MMA2), with drop-offs anywhere in Lagos State.",
  },
  {
    question: "How does online payment work before I arrive?",
    answer:
      "Tripdly displays an exact upfront NGN breakdown before checkout — including base rate, optional add-ons, platform fee, and VAT — and processes card and bank transfer payments securely online via Flutterwave.",
  },
] as const;

const AIRPORT_HIGHLIGHTS = [
  "Terminal 1, New International Terminal & MMA2 arrivals",
  "Direct drop-offs anywhere across Lagos State — mainland and island",
  "Automatic pickup adjustment when inbound flights are delayed",
  "40-minute post-landing pickup buffer built into every booking",
] as const;

export const meta = () =>
  buildPageMetadata({
    title: "Lagos Airport Transfer (MMIA / LOS) — Vetted Chauffeur Pickups | Tripdly",
    description:
      "Pre-book a vetted chauffeur and verified SUV, sedan, crossover, or van from Murtala Muhammed International Airport (MMIA) to anywhere in Lagos State with live flight tracking and upfront NGN pricing.",
    path: "/lagos-airport-transfer",
  });

export { staticPageHeaders as headers } from "~/seo/metadata";

export default function LagosAirportTransferPage() {
  return (
    <div className="w-full">
      <BreadcrumbStructuredData items={AIRPORT_BREADCRUMBS} />
      <ServiceStructuredData
        name="Lagos Airport Transfer (Murtala Muhammed International Airport)"
        serviceType="Airport Transfer Service"
        description="24/7 pre-booked chauffeur pickups from Murtala Muhammed International Airport (MMIA / LOS) to any address across Lagos State with live flight tracking and upfront NGN pricing."
        url={`${SITE_ORIGIN}/lagos-airport-transfer`}
      />
      <FaqStructuredData items={AIRPORT_FAQ_ITEMS} />

      <div className="flex flex-col gap-16 py-10 md:py-16">
        <section className="mx-auto w-full max-w-4xl px-4 text-center">
          <p className="mb-3 text-sm font-semibold tracking-wide text-gray-600 uppercase">
            Murtala Muhammed International Airport (MMIA / LOS)
          </p>
          <h1 className="mb-6 text-4xl font-bold text-gray-900 md:text-5xl">
            Lagos Airport Pickups Without the Haggling
          </h1>
          <p className="mx-auto mb-8 max-w-3xl text-lg leading-relaxed text-gray-700 md:text-xl">
            Flying into Lagos? Pre-book a vetted chauffeur and verified SUV, sedan, crossover, or
            van before you board. We track your inbound flight in real time and take you straight to
            any address across Lagos State.
          </p>
          <div className="flex flex-wrap justify-center gap-4">
            <Button asChild size="lg" className="rounded-full">
              <Link to="/search?bookingType=AIRPORT_PICKUP">
                Book Airport Pickup
                <ArrowRight data-icon="inline-end" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="rounded-full">
              <Link to="/chauffeur-service-lagos">Explore Daily Chauffeur Hire</Link>
            </Button>
          </div>
        </section>

        <section className="mx-auto w-full max-w-6xl px-4">
          <div className="grid gap-6 md:grid-cols-3">
            <Card>
              <CardHeader>
                <PlaneLanding className="mb-2 size-6 text-gray-900" aria-hidden="true" />
                <CardTitle>Live Flight Tracking</CardTitle>
                <CardDescription>
                  Enter your inbound Lagos flight number once. If your flight is delayed, your
                  pickup schedule adjusts automatically with a 40-minute post-landing pickup buffer.
                </CardDescription>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader>
                <ShieldCheck className="mb-2 size-6 text-gray-900" aria-hidden="true" />
                <CardTitle>Vetted Chauffeurs &amp; Verified Vehicles</CardTitle>
                <CardDescription>
                  Every fleet owner, vehicle, and chauffeur is verified before approval. Travel in
                  Standard, Executive, Luxury, or Ultra Luxury sedans, SUVs, crossovers, and vans.
                </CardDescription>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader>
                <Clock className="mb-2 size-6 text-gray-900" aria-hidden="true" />
                <CardTitle>Upfront Pricing &amp; 24/7 Arrivals</CardTitle>
                <CardDescription>
                  See the complete NGN total before paying online via Flutterwave. Minimum 1 hour
                  advance notice; update drop-off details or cancel up to 12 hours before pickup.
                </CardDescription>
              </CardHeader>
            </Card>
          </div>
        </section>

        <section className="mx-auto w-full max-w-5xl px-4">
          <div className="rounded-2xl border bg-gray-50 p-8">
            <h2 className="mb-4 text-2xl font-bold text-gray-900 md:text-3xl">
              All of Lagos, Straight from Arrivals
            </h2>
            <p className="mb-6 text-base leading-relaxed text-gray-700">
              Tripdly airport pickups serve international and domestic arrivals at Murtala Muhammed
              International Airport (MMIA / LOS), with direct drop-offs across the whole of Lagos
              State — mainland and island.
            </p>
            <ul className="grid gap-3 sm:grid-cols-2">
              {AIRPORT_HIGHLIGHTS.map((highlight) => (
                <li
                  key={highlight}
                  className="flex items-center gap-2 text-sm font-medium text-gray-800"
                >
                  <CheckCircle2 className="size-4 shrink-0 text-gray-900" aria-hidden="true" />
                  <span>{highlight}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="mx-auto w-full max-w-4xl px-4">
          <h2 className="mb-6 text-2xl font-bold text-gray-900 md:text-3xl">
            Lagos Airport Pickup FAQs
          </h2>
          <div className="space-y-4">
            {AIRPORT_FAQ_ITEMS.map((item) => (
              <Card key={item.question}>
                <CardHeader>
                  <CardTitle className="text-lg">{item.question}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm leading-relaxed text-gray-700">{item.answer}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
