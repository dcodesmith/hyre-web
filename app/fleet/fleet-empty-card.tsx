import { cn } from "cn";
import { Card, CardContent } from "~/components/ui/card";
import { FleetEmptyIllustration } from "./fleet-empty-illustration";

type FleetEmptyCardProps = {
  readonly className?: string;
  readonly description: string;
  readonly title: string;
  readonly titleAs?: "h3" | "h4" | "p";
};

export function FleetEmptyCard({
  className,
  description,
  title,
  titleAs: Title = "h3",
}: FleetEmptyCardProps) {
  return (
    <Card className="rounded-lg py-0">
      <CardContent
        className={cn(
          "flex min-h-[331px] flex-col items-center justify-center gap-8 px-6 py-12 text-center md:min-h-[428px]",
          className,
        )}
      >
        <FleetEmptyIllustration className="h-[112px] w-[132px]" />
        <div className="space-y-0.5">
          <Title className="text-base leading-6 font-semibold text-foreground">{title}</Title>
          <p className="text-sm leading-5 text-muted-foreground">{description}</p>
        </div>
      </CardContent>
    </Card>
  );
}
