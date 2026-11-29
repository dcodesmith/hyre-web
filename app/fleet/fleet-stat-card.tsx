import type { ReactNode } from "react";
import { Card, CardContent } from "~/components/ui/card";

type FleetStatCardProps = {
  readonly caption: string;
  readonly icon: ReactNode;
  readonly label: string;
  readonly value: string;
};

export function FleetStatCard({ caption, icon, label, value }: FleetStatCardProps) {
  return (
    <Card className="rounded-lg py-0">
      <CardContent className="flex flex-col gap-8 p-4">
        <div className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-foreground"
          >
            {icon}
          </span>
          <p className="text-xs leading-none font-semibold text-foreground">{label}</p>
        </div>

        <div className="flex flex-col gap-1">
          <p className="text-2xl leading-none font-semibold tracking-tight tabular-nums text-foreground">
            {value}
          </p>
          <p className="text-xs leading-none font-medium text-muted-foreground">{caption}</p>
        </div>
      </CardContent>
    </Card>
  );
}
