import { useSearchParams } from "react-router";

import type { FleetCar } from "~/api/fleet/cars/schema";
import { FleetCarsList } from "~/fleet/cars/fleet-cars-list";

const fixtureCars: FleetCar[] = [
  {
    id: "018f47a2-7b3c-7d4e-8f90-123456789101",
    publicRef: "0123456789abc101",
    make: "Toyota",
    model: "Camry",
    year: 2022,
    createdAt: "2026-08-01T10:00:00.000Z",
    updatedAt: "2026-08-20T10:00:00.000Z",
    color: "Black",
    ownerId: "018f47a2-7b3c-7d4e-8f90-123456789461",
    registrationNumber: "KJA123AB",
    status: "AVAILABLE",
    approvalStatus: "APPROVED",
    approvalNotes: null,
    submittedAt: "2026-08-02T10:00:00.000Z",
    hourlyRate: 15_000,
    dayRate: 95_000,
    nightRate: 70_000,
    fuelUpgradeRate: 25_000,
    fullDayRate: 170_000,
    airportPickupRate: 55_000,
    vehicleType: "SEDAN",
    serviceTier: "STANDARD",
    passengerCapacity: 4,
    pricingIncludesFuel: false,
    owner: {
      id: "018f47a2-7b3c-7d4e-8f90-123456789461",
      name: "Ada Lovelace",
      username: null,
      email: "owner@example.com",
    },
    images: [],
    documents: [],
    insuranceVerifications: [],
    promotion: null,
  },
  {
    id: "018f47a2-7b3c-7d4e-8f90-123456789102",
    publicRef: "0123456789abc102",
    make: "Lexus",
    model: "RX 350",
    year: 2023,
    createdAt: "2026-08-05T10:00:00.000Z",
    updatedAt: "2026-08-22T10:00:00.000Z",
    color: "Silver",
    ownerId: "018f47a2-7b3c-7d4e-8f90-123456789461",
    registrationNumber: "LND842KL",
    status: "BOOKED",
    approvalStatus: "APPROVED",
    approvalNotes: null,
    submittedAt: "2026-08-06T10:00:00.000Z",
    hourlyRate: 25_000,
    dayRate: 145_000,
    nightRate: 100_000,
    fuelUpgradeRate: null,
    fullDayRate: 240_000,
    airportPickupRate: 75_000,
    vehicleType: "SUV",
    serviceTier: "LUXURY",
    passengerCapacity: 4,
    pricingIncludesFuel: true,
    owner: {
      id: "018f47a2-7b3c-7d4e-8f90-123456789461",
      name: "Ada Lovelace",
      username: null,
      email: "owner@example.com",
    },
    images: [],
    documents: [],
    insuranceVerifications: [],
    promotion: null,
  },
];

export default function FleetCarsVisualFixture() {
  const [searchParams] = useSearchParams();
  const isEmpty = searchParams.get("state") === "empty";

  return <FleetCarsList cars={isEmpty ? [] : fixtureCars} />;
}
