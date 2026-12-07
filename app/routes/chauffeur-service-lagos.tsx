import { ArrowRight, Briefcase, Car, CheckCircle2, ShieldCheck } from "lucide-react";
import { Link } from "react-router";
import { Button } from "~/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "~/components/ui/card";
import { buildPageMetadata, SITE_ORIGIN } from "~/seo/metadata";
import {
  BreadcrumbStructuredData,
  FaqStructuredData,
  ServiceStructuredData,
} from "~/seo/structured-data";

const CHAUFFEUR_BREADCRUMBS = [
  { name: "Home", url: SITE_ORIGIN },
  { name: "Chauffeur Service Lagos", url: `${SITE_ORIGIN}/chauffeur-service-lagos` },
] as const;

const CHAUFFEUR_FAQ_ITEMS = [
  {
    question: "How much does a chauffeur-driven SUV or sedan cost in Lagos per day?",
    answer:
      "Daily rates depend on the vehicle tier (Standard, Executive, Luxury, or Ultra Luxury) and booking duration. Browse live NGN rates on Tripdly Search and see the full itemized total — including promotions, optional add-ons, fuel upgrade, platform fee, and VAT — before paying.",
  },
  {
    question: "What chauffeur booking durations can I choose in Lagos?",
    answer:
      "Choose Day Hire (12 hours, starting between 7:00 AM and 11:00 AM Lagos time; same-day bookings close at 11:00 AM), Night Service (6 hours, 11:00 PM to 5:00 AM), Full Day Charter (24 hours, starting between 6:00 AM and 11:00 PM), or Airport Pickup from MMIA.",
  },
  {
    question: "Which parts of Lagos do your chauffeurs cover?",
    answer:
      "Tripdly covers the whole of Lagos State, Nigeria — mainland and island, including Ikoyi, Victoria Island, Lekki, Ajah, Ikeja, Maryland, Yaba, Surulere, Lagos Island, Apapa, Festac, Ikorodu, Badagry, and Epe.",
  },
  {
    question: "Can I modify, extend, or cancel a confirmed Lagos chauffeur booking?",
    answer:
      "Confirmed paid bookings can be modified or cancelled up to 12 hours before pickup. Active or confirmed Day Hire bookings can also be extended online subject to vehicle and chauffeur availability.",
  },
] as const;

const BOOKING_OPTIONS = [
  {
    title: "Day Hire (12 Hours)",
    detail:
      "Ideal for business meetings, errands, weddings, and family visits across Lagos. Starts 7:00 AM–11:00 AM (WAT).",
    href: "/search?bookingType=DAY",
  },
  {
    title: "Full Day Charter (24 Hours)",
    detail:
      "Round-the-clock dedicated vehicle and chauffeur coverage starting any time between 6:00 AM and 11:00 PM (WAT).",
    href: "/search?bookingType=FULL_DAY",
  },
  {
    title: "Night Service (6 Hours)",
    detail:
      "Evening dinners, events, and late-night Lagos mobility from 11:00 PM to 5:00 AM (WAT).",
    href: "/search?bookingType=NIGHT",
  },
  {
    title: "Airport Pickup (MMIA)",
    detail:
      "24/7 pickups from Murtala Muhammed International Airport with automated flight tracking.",
    href: "/lagos-airport-transfer",
  },
] as const;

export const meta = () =>
  buildPageMetadata({
    title: "Chauffeur Service Lagos — Private Driver & Car Hire | Tripdly",
    description:
      "Book vetted chauffeur-driven sedans, SUVs, and luxury cars in Lagos for 12-hour day hire, 24-hour full day charter, night service, corporate travel, and events with upfront NGN pricing.",
    path: "/chauffeur-service-lagos",
  });

export { staticPageHeaders as headers } from "~/seo/metadata";

export default function ChauffeurServiceLagosPage() {
  return (
    <div className="w-full">
      <BreadcrumbStructuredData items={CHAUFFEUR_BREADCRUMBS} />
      <ServiceStructuredData
        name="Chauffeur Service Lagos"
        serviceType="Chauffeur-Driven Car Hire"
        description="Vetted chauffeur-driven sedans, SUVs, crossovers, and vans for 12-hour day hire, 24-hour full day charter, night service, and corporate or wedding travel across Lagos, Nigeria."
        url={`${SITE_ORIGIN}/chauffeur-service-lagos`}
      />
      <FaqStructuredData items={CHAUFFEUR_FAQ_ITEMS} />

      <div className="flex flex-col gap-16 py-10 md:py-16">
        <section className="mx-auto max-w-4xl px-4 text-center">
          <p className="mb-3 text-sm font-semibold tracking-wide text-gray-600 uppercase">
            Ikoyi · Victoria Island · Lekki · Ikeja · All of Lagos
          </p>
          <h1 className="mb-6 text-4xl font-bold text-gray-900 md:text-5xl">
            Chauffeur-Driven Car Hire in Lagos
          </h1>
          <p className="mx-auto mb-8 max-w-3xl text-lg leading-relaxed text-gray-700 md:text-xl">
            Choose your exact verified vehicle online, see the complete NGN price upfront, and move
            across Lagos with a vetted private chauffeur — whether you are visiting for business,
            weddings, or family trips.
          </p>
          <div className="flex flex-wrap justify-center gap-4">
            <Button asChild size="lg" className="rounded-full">
              <Link to="/search">
                Browse Lagos Fleet
                <ArrowRight data-icon="inline-end" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="rounded-full">
              <Link to="/lagos-airport-transfer">Book MMIA Airport Transfer</Link>
            </Button>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4">
          <h2 className="mb-6 text-center text-2xl font-bold text-gray-900 md:text-3xl">
            Flexible Lagos Chauffeur Options
          </h2>
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            {BOOKING_OPTIONS.map((option) => (
              <Card key={option.title} className="flex flex-col justify-between">
                <CardHeader>
                  <CardTitle className="text-lg">{option.title}</CardTitle>
                  <CardDescription>{option.detail}</CardDescription>
                </CardHeader>
                <CardContent>
                  <Button asChild variant="outline" size="sm" className="rounded-full">
                    <Link to={option.href}>
                      View Vehicles
                      <ArrowRight data-icon="inline-end" />
                    </Link>
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4">
          <div className="grid gap-6 md:grid-cols-3">
            <Card>
              <CardHeader>
                <Car className="mb-2 size-6 text-gray-900" aria-hidden="true" />
                <CardTitle>Standard to Ultra Luxury</CardTitle>
                <CardDescription>
                  Filter verified sedans, SUVs, crossovers, and vans by tier, seating capacity, fuel
                  inclusion, and active deals.
                </CardDescription>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader>
                <ShieldCheck className="mb-2 size-6 text-gray-900" aria-hidden="true" />
                <CardTitle>Verified Fleet Owners &amp; Drivers</CardTitle>
                <CardDescription>
                  Chauffeurs and vehicles undergo identity, licence, and document verification
                  before appearing on Tripdly.
                </CardDescription>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader>
                <Briefcase className="mb-2 size-6 text-gray-900" aria-hidden="true" />
                <CardTitle>Upfront Online Checkout</CardTitle>
                <CardDescription>
                  No guesswork or cash haggling. Pay securely online with international Visa or
                  Mastercard or Nigerian payment methods via Flutterwave.
                </CardDescription>
              </CardHeader>
            </Card>
          </div>
        </section>

        <section className="mx-auto max-w-4xl px-4">
          <div className="mb-10 rounded-2xl border bg-gray-50 p-8">
            <h2 className="mb-4 text-2xl font-bold text-gray-900">Why Travellers Choose Tripdly</h2>
            <ul className="grid gap-3 sm:grid-cols-2">
              {[
                "Exact vehicle selection before you pay",
                "Verified chauffeurs across all of Lagos State",
                "Itemized NGN breakdown including fees and VAT",
                "Modify or cancel confirmed bookings up to 12h before pickup",
              ].map((point) => (
                <li key={point} className="flex items-center gap-2 text-sm text-gray-800">
                  <CheckCircle2 className="size-4 shrink-0 text-gray-900" aria-hidden="true" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>

          <h2 className="mb-6 text-2xl font-bold text-gray-900 md:text-3xl">
            Lagos Chauffeur Service FAQs
          </h2>
          <div className="space-y-4">
            {CHAUFFEUR_FAQ_ITEMS.map((item) => (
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
