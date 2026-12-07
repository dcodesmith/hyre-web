export interface FaqItem {
  readonly answer: string;
  readonly question: string;
}

interface FaqCategory {
  readonly id: string;
  readonly name: string;
  readonly questions: readonly FaqItem[];
}

export const FAQ_CATEGORIES: readonly FaqCategory[] = [
  {
    id: "booking",
    name: "Booking & Reservations",
    questions: [
      {
        question: "How do I book a chauffeur service in Lagos?",
        answer:
          "Visit tripdly.com, select your booking type (Airport Pickup, Day Hire, Night Service, or Full Day Charter), enter your dates and Lagos locations, choose a verified vehicle, and pay securely online. You receive instant confirmation by email and WhatsApp/SMS.",
      },
      {
        question: "How far in advance should I book?",
        answer:
          "Airport pickups require at least 1 hour of advance notice before flight arrival. Same-day Day Hire bookings must be placed before 11:00 AM Lagos time (WAT). For holidays, December travel, or weddings, we recommend booking 2–3 days ahead to lock in your preferred vehicle.",
      },
      {
        question: "Can I book for someone else?",
        answer:
          "Yes. You can book on behalf of a family member, colleague, or visiting guest by providing their contact details during checkout so they receive trip updates directly.",
      },
      {
        question: "How do I modify or cancel my booking?",
        answer:
          "Confirmed paid bookings can be modified (pickup time or Lagos locations) or cancelled online up to 12 hours before your scheduled pickup time. Approved cancellations trigger a refund back to your original payment method.",
      },
      {
        question: "What are the booking types and durations?",
        answer:
          "Tripdly offers four booking types in Lagos: Airport Pickup (Murtala Muhammed International Airport to any Lagos drop-off), Day Hire (12 hours, starting between 7:00 AM and 11:00 AM Lagos time), Night Service (6 hours, 11:00 PM to 5:00 AM), and Full Day Charter (24 hours, starting between 6:00 AM and 11:00 PM).",
      },
    ],
  },
  {
    id: "pricing",
    name: "Pricing & Payment",
    questions: [
      {
        question: "How much does a chauffeur-driven SUV or sedan cost in Lagos per day?",
        answer:
          "Rates depend on the vehicle class (Standard, Executive, Luxury, or Ultra Luxury) and booking type (Airport Pickup, 12-hour Day Hire, 6-hour Night Service, or 24-hour Full Day). Browse live NGN rates on /search and preview the exact authoritative total — including promotions, add-ons, fuel upgrade, platform fee, and VAT — before you pay.",
      },
      {
        question: "Can I pay with a UK, US, European, or Canadian card before flying into Lagos?",
        answer:
          "Yes. Payments are processed securely through Flutterwave and support international Visa and Mastercard cards as well as Nigerian cards and bank transfers. All totals are priced transparently in NGN upfront with no airport haggling.",
      },
      {
        question: "Are there any hidden fees?",
        answer:
          "No hidden fees. Before payment, Tripdly displays a complete itemized breakdown of the base vehicle rate, any active promotion discounts, optional add-ons, optional full-tank fuel upgrade, platform fee, and VAT.",
      },
      {
        question: "Can I extend my booking while my trip is in progress?",
        answer:
          "Yes. Confirmed and active Day Hire bookings can be extended directly from your booking page, subject to vehicle and chauffeur availability, with upfront NGN pricing.",
      },
      {
        question: "What is your refund policy?",
        answer:
          "Paid confirmed bookings cancelled at least 12 hours before pickup are eligible for cancellation and refund through your booking page. Refunds are processed back to your original payment method.",
      },
    ],
  },
  {
    id: "service",
    name: "Service & Vehicles",
    questions: [
      {
        question: "What types of vehicles are available?",
        answer:
          "Tripdly lists verified sedans, SUVs, crossovers, and vans across Standard, Executive, Luxury, and Ultra Luxury tiers from approved fleet owners in Lagos. Every vehicle is air-conditioned and inspected before approval.",
      },
      {
        question: "Are your chauffeurs professional and vetted?",
        answer:
          "Yes. Fleet owners onboard and verify their chauffeurs with identity and driver licence checks before they can be assigned to bookings on Tripdly.",
      },
      {
        question: "What is included in a chauffeur booking?",
        answer:
          "Every booking includes an approved air-conditioned vehicle and a vetted chauffeur for your booked window. Depending on the listing, fuel may be included or available as a full-tank add-on. Airport pickups also include automated live flight tracking.",
      },
      {
        question: "What happens if there is an issue with my assigned vehicle or chauffeur?",
        answer:
          "Contact Tripdly support immediately via your booking page, WhatsApp, or support@tripdly.com so our operations team can coordinate with the fleet owner right away.",
      },
    ],
  },
  {
    id: "airport",
    name: "Airport Transfers",
    questions: [
      {
        question:
          "How do I book a safe airport pickup from Murtala Muhammed Airport to Ikoyi, VI, or Lekki?",
        answer:
          "Choose Airport Pickup on Tripdly, enter your inbound Lagos (LOS / DNMM) flight number and your Lagos drop-off address (such as Ikoyi, Victoria Island, Lekki, or Ikeja), pick your vehicle, and confirm online before departure. Your chauffeur meets you at MMIA arrivals.",
      },
      {
        question: "What happens if my flight into Lagos is delayed?",
        answer:
          "When you enter your flight number, Tripdly uses automatic live flight tracking to monitor your arrival status. If your flight is delayed, your pickup schedule adjusts automatically so your driver meets you after landing — with a 40-minute post-landing pickup buffer built in.",
      },
      {
        question: "Which Lagos airport terminals do you serve?",
        answer:
          "We serve Murtala Muhammed International Airport (MMIA / LOS), including international arrivals (Terminal 1 & New International Terminal) and domestic arrivals (MMA2), 24/7.",
      },
      {
        question: "Where will my chauffeur meet me at the airport?",
        answer:
          "Your chauffeur meets you at the arrivals exit and coordinates directly with you once you land so you can skip airport haggling and head straight to your hotel, short-let, or residence.",
      },
      {
        question: "Can my chauffeur help with luggage?",
        answer:
          "Yes. Your chauffeur assists with loading and unloading your luggage. If you are travelling with extra suitcases or a large family group, filter by passenger capacity or select an SUV or van when booking.",
      },
    ],
  },
  {
    id: "coverage",
    name: "Service Areas",
    questions: [
      {
        question: "Which areas in Lagos do you cover?",
        answer:
          "Tripdly serves the whole of Lagos State, Nigeria — mainland and island, including Murtala Muhammed International Airport (MMIA), Ikoyi, Victoria Island, Lekki, Ajah, Ikeja, Maryland, Yaba, Surulere, Lagos Island, Apapa, Festac, Ikorodu, Badagry, and Epe.",
      },
      {
        question: "Do you offer pickups or drop-offs outside Lagos?",
        answer:
          "Not yet. At launch, all Tripdly pickups and drop-offs — including airport transfers — cover the whole of Lagos State, Nigeria so we can maintain reliable chauffeur availability and verified vehicle standards.",
      },
      {
        question: "Can I make multiple stops during a Day Hire or Full Day booking?",
        answer:
          "Yes. Day Hire (12 hours) and Full Day (24 hours) bookings are ideal for multi-stop itineraries across Lagos — meetings, weddings, family visits, and errands — within your booked window.",
      },
      {
        question: "Do you operate 24/7 including late-night flights and peak Lagos traffic?",
        answer:
          "Yes. Airport pickups run 24/7 to match international arrival schedules, and Night Service (11:00 PM–5:00 AM) and Full Day (24 hours) options cover late-night and all-day travel.",
      },
    ],
  },
  {
    id: "safety",
    name: "Safety & Security",
    questions: [
      {
        question: "How does Tripdly verify fleet owners, vehicles, and chauffeurs?",
        answer:
          "Fleet owners and chauffeurs complete identity, driver licence, and vehicle registration verification before their vehicles are approved for public booking on Tripdly.",
      },
      {
        question: "How is my payment protected?",
        answer:
          "All online payments are processed over HTTPS via Flutterwave with upfront itemized pricing, digital receipts, and verified booking confirmation.",
      },
      {
        question: "How can I reach customer support?",
        answer:
          "Reach our support team at support@tripdly.com or +234 704 800 3350 for booking assistance.",
      },
    ],
  },
] as const;

export const FAQ_ITEMS: readonly FaqItem[] = FAQ_CATEGORIES.flatMap(
  (category) => category.questions,
);
