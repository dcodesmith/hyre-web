import { index, layout, type RouteConfig, route } from "@react-router/dev/routes";

const visualRoutes =
  process.env.VISUAL_TESTING === "true"
    ? [
        route("__visual/public-shell", "routes/__visual.public-shell.tsx"),
        route("__visual/home", "routes/__visual.home.tsx"),
        route("__visual/search", "routes/__visual.search.tsx"),
        route("__visual/car", "routes/__visual.car.tsx"),
        route("__visual/bookings", "routes/__visual.bookings.tsx"),
        route("__visual/booking", "routes/__visual.booking.tsx"),
        route("__visual/booking-cancel", "routes/__visual.booking-cancel.tsx"),
        route("__visual/booking-modify", "routes/__visual.booking-modify.tsx"),
        route("__visual/booking-review", "routes/__visual.booking-review.tsx"),
        route("__visual/booking-extend", "routes/__visual.booking-extend.tsx"),
        route("__visual/profile", "routes/__visual.profile.tsx"),
        route("__visual/referrals", "routes/__visual.referrals.tsx"),
        route("__visual/user-nav", "routes/__visual.user-nav.tsx"),
      ]
    : [];

const visualChauffeurRoutes =
  process.env.VISUAL_TESTING === "true"
    ? [route("__visual/chauffeur-onboarding", "routes/__visual.chauffeur-onboarding.tsx")]
    : [];

const visualFleetRoutes =
  process.env.VISUAL_TESTING === "true"
    ? [
        route("__visual/fleet-onboarding", "routes/__visual.fleet-onboarding.tsx"),
        layout("routes/__visual.fleet-layout.tsx", [
          route("__visual/car-plate", "routes/__visual.car-plate.tsx"),
          route("__visual/car-onboarding", "routes/__visual.car-onboarding.tsx"),
          route("__visual/fleet-cars", "routes/__visual.fleet-cars.tsx"),
          route("__visual/fleet-chauffeurs", "routes/__visual.fleet-chauffeurs.tsx"),
          route("__visual/fleet-dashboard", "routes/__visual.fleet-dashboard.tsx"),
          route("__visual/owner-car", "routes/__visual.owner-car.tsx"),
        ]),
      ]
    : [];

export default [
  route("api/places/autocomplete", "routes/api.places.autocomplete.ts"),
  route("api/places/resolve", "routes/api.places.resolve.ts"),
  route("api/search-flight", "routes/api.search-flight.ts"),
  route("api/calculate-trip-duration", "routes/api.calculate-trip-duration.ts"),
  route("api/booking-pricing-preview", "routes/api.booking-pricing-preview.ts"),
  route("api/referral-credits", "routes/api.referral-credits.ts"),
  route("api/phone-verification", "routes/api.phone-verification.ts"),
  route("api/ai-search", "routes/api.ai-search.ts"),
  route("api/account/delete", "routes/api.account.delete.ts"),
  route("robots.txt", "routes/robots.txt.ts"),
  route("sitemap.xml", "routes/sitemap.xml.ts"),
  route("llms.txt", "routes/llms.txt.ts"),
  route(".well-known/api-catalog", "routes/well-known.api-catalog.ts"),
  route("index.md", "routes/public-markdown.ts", { id: "markdown-index" }),
  route("lagos-airport-transfer.md", "routes/public-markdown.ts", {
    id: "markdown-lagos-airport-transfer",
  }),
  route("chauffeur-service-lagos.md", "routes/public-markdown.ts", {
    id: "markdown-chauffeur-service-lagos",
  }),
  route("faq.md", "routes/public-markdown.ts", { id: "markdown-faq" }),
  route("about.md", "routes/public-markdown.ts", { id: "markdown-about" }),
  route("search.md", "routes/public-markdown.ts", { id: "markdown-search" }),
  route("r/:code", "routes/r.$code.ts"),
  route("chauffeur/onboarding", "routes/chauffeur.onboarding.tsx"),
  ...visualChauffeurRoutes,
  layout("routes/_public.tsx", [
    index("routes/home.tsx"),
    route("lagos-airport-transfer", "routes/lagos-airport-transfer.tsx"),
    route("chauffeur-service-lagos", "routes/chauffeur-service-lagos.tsx"),
    route("search", "routes/search.tsx"),
    route("cars/:carSlug", "routes/cars.$carSlug.tsx"),
    route("bookings/payment-status", "routes/payment-status.tsx"),
    route("about", "routes/about.tsx"),
    route("faq", "routes/faq.tsx"),
    route("safety", "routes/safety.tsx"),
    route("terms", "routes/terms.tsx"),
    route("privacy", "routes/privacy.tsx"),
    route("cookies", "routes/cookies.tsx"),
    route("accessibility", "routes/accessibility.tsx"),
    route("bookings", "routes/bookings.tsx"),
    route("bookings/lookup", "routes/bookings.lookup.tsx"),
    route("bookings/guest", "routes/bookings.guest.ts"),
    route("bookings/:bookingId", "routes/bookings.$bookingId.tsx"),
    route("bookings/:bookingId/extend", "routes/bookings.$bookingId.extend.tsx"),
    route("bookings/:bookingId/receipt", "routes/bookings.$bookingId.receipt.ts"),
    route("profile", "routes/profile.tsx"),
    route("referrals", "routes/referrals.tsx"),
    route("logout", "routes/logout.ts"),
    ...visualRoutes,
  ]),
  layout("routes/_auth.tsx", [
    route("auth", "routes/auth.tsx"),
    route("verify", "routes/verify.tsx"),
    route("fleet-owner/login", "routes/fleet-owner.login.tsx"),
    route("fleet-owner/verify", "routes/fleet-owner.verify.tsx"),
    route("admin/login", "routes/admin.login.tsx"),
    route("admin/verify", "routes/admin.verify.tsx"),
  ]),
  route("fleet-owner/logout", "routes/fleet-owner.logout.ts"),
  route("fleet-owner", "routes/fleet-owner.tsx", [
    layout("routes/fleet-owner.dashboard.tsx", [index("routes/fleet-owner._index.tsx")]),
    route("onboarding", "routes/fleet-owner.onboarding.tsx"),
    route("bookings", "routes/fleet-owner.bookings.tsx"),
    route("bookings/:bookingId", "routes/fleet-owner.bookings.$bookingId.tsx"),
    route("cars", "routes/fleet-owner.cars.tsx"),
    route("cars/new", "routes/fleet-owner.cars.new.tsx"),
    route("cars/:carId/onboarding", "routes/fleet-owner.cars.$carId.onboarding.tsx"),
    route("cars/:carId", "routes/fleet-owner.cars.$carId.tsx"),
    route("cars/:carId/edit", "routes/fleet-owner.cars.$carId.edit.tsx"),
    route("chauffeurs", "routes/fleet-owner.chauffeurs.tsx"),
    route("promotions", "routes/fleet-owner.promotions.tsx"),
    route("payout-transactions", "routes/fleet-owner.payout-transactions.tsx"),
  ]),
  route("admin/logout", "routes/admin.logout.ts"),
  route("admin", "routes/admin.tsx", [
    index("routes/admin._index.tsx"),
    route("cars", "routes/admin.cars.tsx"),
    route("cars/:carId", "routes/admin.cars.$carId.tsx"),
    route("documents/:documentId", "routes/admin.documents.$documentId.ts"),
    route("interventions", "routes/admin.interventions.tsx"),
    route("interventions/:interventionId", "routes/admin.interventions.$interventionId.tsx"),
    route(
      "interventions/:interventionId/evidence/:evidence",
      "routes/admin.interventions.$interventionId.evidence.$evidence.ts",
    ),
    route("financials", "routes/admin.financials.tsx"),
    route("financials/refunds/:paymentId", "routes/admin.financials.refunds.$paymentId.tsx"),
    route(
      "financials/payouts/:payoutTransactionId",
      "routes/admin.financials.payouts.$payoutTransactionId.tsx",
    ),
    route("fees", "routes/admin.fees.tsx"),
    route("addon-rates", "routes/admin.addon-rates.tsx"),
    route("referrals", "routes/admin.referrals.tsx"),
    route("staff", "routes/admin.staff.tsx"),
  ]),
  ...visualFleetRoutes,
] satisfies RouteConfig;
