import { CalendarCheckIcon, CarIcon, CircleCheckIcon, WrenchIcon } from "lucide-react";

import type { FleetCar } from "~/api/fleet/cars/schema";
import { FleetStatCard } from "../fleet-stat-card";
import { summarizeFleetCars } from "./fleet-car";

const countFormatter = new Intl.NumberFormat("en-NG");

export function FleetCarSummaryCards({ cars }: { readonly cars: readonly FleetCar[] }) {
  const summary = summarizeFleetCars(cars);

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <FleetStatCard
        icon={<CarIcon className="size-[18px]" strokeWidth={1.75} aria-hidden="true" />}
        label="Total no of cars"
        value={countFormatter.format(summary.total)}
      />
      <FleetStatCard
        icon={<CircleCheckIcon className="size-[18px]" strokeWidth={1.75} aria-hidden="true" />}
        label="Available cars"
        value={countFormatter.format(summary.available)}
      />
      <FleetStatCard
        icon={<CalendarCheckIcon className="size-[18px]" strokeWidth={1.75} aria-hidden="true" />}
        label="Booked cars"
        value={countFormatter.format(summary.booked)}
      />
      <FleetStatCard
        icon={<WrenchIcon className="size-[18px]" strokeWidth={1.75} aria-hidden="true" />}
        label="Cars in maintenance"
        value={countFormatter.format(summary.maintenance)}
      />
    </div>
  );
}
