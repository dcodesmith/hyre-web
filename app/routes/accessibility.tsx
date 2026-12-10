import { Link } from "react-router";

import { LegalPageLayout } from "~/components/legal/legal-page-layout";
import { LEGAL_CONSTANTS } from "~/content/legal";
import { buildPageMetadata } from "~/seo/metadata";

export const meta = () =>
  buildPageMetadata({
    title: "Accessibility Statement | Tripdly",
    description:
      "Tripdly's commitment to digital accessibility across web and mobile, measures taken, third-party limitations, and accessible booking support.",
    path: "/accessibility",
  });

export { staticPageHeaders as headers } from "~/seo/metadata";

export default function AccessibilityPage() {
  const { companyName, supportEmail, supportPhone, supportPhoneDisplay } = LEGAL_CONSTANTS;

  return (
    <LegalPageLayout path="/accessibility" title="Accessibility Statement">
      <section className="mb-8">
        <h2 className="mb-4 text-xl font-semibold text-gray-900">1. Our Commitment</h2>
        <p className="mb-4 text-gray-600">
          {companyName} is committed to making our chauffeur booking platform accessible to everyone
          across both our web application and mobile app. We work toward conformance with the Web
          Content Accessibility Guidelines (WCAG 2.1 Level AA) as we build and refine our services.
        </p>
      </section>

      <section className="mb-8">
        <h2 className="mb-4 text-xl font-semibold text-gray-900">2. Measures We Take</h2>
        <ul className="mb-4 list-disc space-y-2 pl-6 text-gray-600">
          <li>
            <strong>Semantic structure &amp; landmarks:</strong> Consistent page headings,
            navigation landmarks, and accessible dialogs so screen readers can move cleanly through
            each booking step.
          </li>
          <li>
            <strong>Keyboard navigation &amp; focus visibility:</strong> Interactive controls,
            links, and menus support keyboard operation with visible focus indicators.
          </li>
          <li>
            <strong>Readable contrast &amp; typography:</strong> Clear visual hierarchy and text
            contrast across booking details, pricing summaries, and status badges.
          </li>
          <li>
            <strong>Form labels &amp; live error announcements:</strong> Explicit field labels,
            validation errors, and alert regions that announce status changes to assistive
            technology.
          </li>
        </ul>
      </section>

      <section className="mb-8">
        <h2 className="mb-4 text-xl font-semibold text-gray-900">
          3. Third-Party Content &amp; Limitations
        </h2>
        <p className="mb-4 text-gray-600">
          While we work to keep {companyName} accessible throughout the booking flow, certain steps
          rely on third-party services outside our direct control—including embedded map and address
          autocomplete suggestions and external Flutterwave payment checkout pages. These components
          may occasionally present accessibility limitations depending on your browser or assistive
          technology.
        </p>
      </section>

      <section className="mb-8">
        <h2 className="mb-4 text-xl font-semibold text-gray-900">
          4. Booking Assistance &amp; Feedback
        </h2>
        <p className="mb-4 text-gray-600">
          If you encounter an accessibility barrier or would like direct assistance completing or
          managing a booking, please contact our support team. You can also visit our{" "}
          <Link to="/faq" className="text-primary hover:underline">
            FAQ
          </Link>{" "}
          page for quick answers.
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
