import { Link } from "react-router";

import { LegalPageLayout } from "~/components/legal/legal-page-layout";
import { LEGAL_CONSTANTS } from "~/content/legal";
import { buildPageMetadata } from "~/seo/metadata";

export const meta = () =>
  buildPageMetadata({
    title: "Safety & Security | Tripdly",
    description:
      "How Tripdly vets fleet owners, chauffeurs, and vehicles, monitors airport pickups, and protects payments across Lagos.",
    path: "/safety",
  });

export { staticPageHeaders as headers } from "~/seo/metadata";

export default function SafetyPage() {
  const { companyName, supportEmail, supportPhone, supportPhoneDisplay } = LEGAL_CONSTANTS;

  return (
    <LegalPageLayout path="/safety" title="Safety & Security">
      <section className="mb-8">
        <p className="mb-4 text-gray-600">
          At {companyName}, passenger safety and booking reliability start before a vehicle ever
          appears on the platform. Here is how we verify partners, review vehicles, support your
          trip, and safeguard payments.
        </p>
      </section>

      <section className="mb-8">
        <h2 className="mb-4 text-xl font-semibold text-gray-900">
          1. Fleet Owner &amp; Chauffeur Vetting
        </h2>
        <ul className="mb-4 list-disc space-y-2 pl-6 text-gray-600">
          <li>
            <strong>Fleet owner verification:</strong> Fleet owners complete National Identification
            Number (NIN) identity verification and payout bank account verification during
            onboarding.
          </li>
          <li>
            <strong>Chauffeur verification:</strong> Chauffeurs submit their driver&rsquo;s license
            and complete live selfie identity verification, with staff review whenever manual checks
            are required.
          </li>
        </ul>
      </section>

      <section className="mb-8">
        <h2 className="mb-4 text-xl font-semibold text-gray-900">
          2. Vehicle Review &amp; Standards
        </h2>
        <p className="mb-4 text-gray-600">
          Before a car is published for booking on {companyName}, our team reviews submitted vehicle
          photographs along with registration and insurance documents to verify that the vehicle
          matches its listing.
        </p>
      </section>

      <section className="mb-8">
        <h2 className="mb-4 text-xl font-semibold text-gray-900">
          3. Airport Pickup &amp; Trip Monitoring
        </h2>
        <ul className="mb-4 list-disc space-y-2 pl-6 text-gray-600">
          <li>
            <strong>Flight-status tracking:</strong> Airport pickup bookings use FlightAware flight
            tracking so pickup coordination reflects flight status updates.
          </li>
          <li>
            <strong>Scheduled reminders &amp; chauffeur details:</strong> Customers receive
            scheduled trip reminders and assigned chauffeur details ahead of pickup so you know who
            to expect.
          </li>
        </ul>
      </section>

      <section className="mb-8">
        <h2 className="mb-4 text-xl font-semibold text-gray-900">
          4. Secure Payments &amp; Cancellation Protection
        </h2>
        <p className="mb-4 text-gray-600">
          Payments are processed securely through Flutterwave checkout. Eligible booking
          cancellations are refunded automatically in line with our{" "}
          <Link to="/terms" className="text-primary hover:underline">
            Terms of Service
          </Link>
          .
        </p>
      </section>

      <section className="mb-8">
        <h2 className="mb-4 text-xl font-semibold text-gray-900">
          5. 24/7 Support &amp; Incident Reporting
        </h2>
        <p className="mb-4 text-gray-600">
          If you have a safety concern, booking issue, or incident to report before, during, or
          after a trip, contact our support team directly. You can also review common booking
          answers on our{" "}
          <Link to="/faq" className="text-primary hover:underline">
            FAQ
          </Link>{" "}
          page or read our{" "}
          <Link to="/terms" className="text-primary hover:underline">
            Terms of Service
          </Link>
          .
        </p>
        <address className="not-italic text-gray-600">
          <strong>{companyName} Support</strong>
          <br />
          Email:{" "}
          <a href={`mailto:${supportEmail}`} className="text-primary hover:underline">
            {supportEmail}
          </a>
          <br />
          Phone:{" "}
          <a href={`tel:${supportPhone}`} className="text-primary hover:underline">
            {supportPhoneDisplay}
          </a>
          <br />
          Lagos, Nigeria
        </address>
      </section>
    </LegalPageLayout>
  );
}
