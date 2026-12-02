import { cn } from "cn";
import type { ReactNode } from "react";
import { Card, CardContent } from "~/components/ui/card";

type FleetStatCardProps = {
  readonly badge?: ReactNode;
  readonly caption?: string;
  readonly icon?: ReactNode;
  readonly label: string;
  readonly value: string;
};

export function FleetStatCard({ badge, caption, icon, label, value }: FleetStatCardProps) {
  const hasIcon = icon != null;

  return (
    <Card className="rounded-lg py-0">
      <CardContent className={cn("flex flex-col p-4", hasIcon ? "gap-8" : "gap-6")}>
        <div className="flex items-center gap-2">
          {hasIcon ? (
            <span
              aria-hidden="true"
              className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-foreground"
            >
              {icon}
            </span>
          ) : null}
          <p
            className={cn(
              "text-xs leading-none font-semibold",
              hasIcon ? "text-foreground" : "text-muted-foreground",
            )}
          >
            {label}
          </p>
        </div>

        <div className={cn("flex flex-col", hasIcon ? "gap-1" : "min-h-14 justify-center gap-2")}>
          <p className="text-2xl leading-none font-semibold tracking-tight tabular-nums text-foreground">
            {value}
          </p>
          {caption ? (
            <p className="text-xs leading-none font-medium text-muted-foreground">{caption}</p>
          ) : null}
          {badge}
        </div>
      </CardContent>
    </Card>
  );
}
