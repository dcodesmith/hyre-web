import { PlusIcon } from "lucide-react";
import { Link } from "react-router";

import type { FleetCar } from "~/api/fleet/cars/schema";
import { Button } from "~/components/ui/button";
import { Card, CardContent } from "~/components/ui/card";
import { FleetEmptyCard } from "../fleet-empty-card";
import { FleetCarSummaryCards } from "./fleet-car-summary-cards";
import { FleetCarsTable } from "./fleet-cars-table";

export function FleetCarsList({
  allowAdd = true,
  cars,
}: {
  readonly allowAdd?: boolean;
  readonly cars: FleetCar[];
}) {
  return (
    <section aria-labelledby="fleet-cars-heading" className="space-y-6">
      <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2
            id="fleet-cars-heading"
            className="text-2xl leading-8 font-semibold tracking-tight text-foreground md:text-[30px] md:leading-none"
          >
            Cars
          </h2>
          <p className="mt-0.5 text-sm leading-5 text-muted-foreground">
            View vehicle status, approval, and pricing details
          </p>
        </div>

        {allowAdd ? (
          <Button asChild className="h-12 rounded-md px-4">
            <Link to="/fleet-owner/cars/new">
              <PlusIcon data-icon="inline-start" aria-hidden="true" />
              Add car
            </Link>
          </Button>
        ) : null}
      </div>

      <FleetCarSummaryCards cars={cars} />

      {cars.length > 0 ? (
        <Card className="rounded-lg py-0">
          <CardContent className="space-y-5 p-4 sm:p-6">
            <div>
              <h3 className="text-lg leading-6 font-semibold text-foreground">Your fleet</h3>
              <p className="mt-0.5 text-sm leading-5 text-muted-foreground">
                Manage your vehicles, track approval status, and update pricing.
              </p>
            </div>
            <FleetCarsTable cars={cars} />
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          <div>
            <h3 className="text-lg leading-6 font-semibold text-foreground">Your fleet</h3>
            <p className="mt-0.5 text-sm leading-5 text-muted-foreground">
              Manage your vehicles, track approval status, and update pricing.
            </p>
          </div>
          <FleetEmptyCard title="Nothing to see yet" description="Your fleet will appear here" />
        </div>
      )}
    </section>
  );
}
