import { cn } from "cn";
import { CalendarIcon, ReceiptTextIcon } from "lucide-react";
import { useNavigate } from "react-router";

import type {
  DashboardGroupBy,
  DashboardRange,
  FleetDashboardEarnings,
} from "~/api/fleet/dashboard/schema";
import { Card, CardContent } from "~/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/components/ui/select";
import { FleetEmptyCard } from "../fleet-empty-card";
import { buildEarningsChartSeries, formatDashboardCurrency } from "./dashboard";
import { type FleetDashboardView, fleetDashboardPath } from "./dashboard-url";
import { EarningsBarChart } from "./earnings-bar-chart";

export type DashboardEarningsData = {
  readonly range: {
    readonly from: string;
    readonly groupBy: DashboardGroupBy;
    readonly to: string;
  };
  readonly totals: Pick<FleetDashboardEarnings["totals"], "fees" | "gross" | "net" | "rides">;
  readonly series: ReadonlyArray<
    Pick<FleetDashboardEarnings["series"][number], "bucketStart" | "net" | "rides">
  >;
};

const RANGE_OPTIONS = [
  { label: "Last 7 days", value: "7d" },
  { label: "Last 30 days", value: "30d" },
  { label: "Last 90 days", value: "90d" },
] as const satisfies ReadonlyArray<{ readonly label: string; readonly value: DashboardRange }>;

const RANGE_LABEL_BY_VALUE: Readonly<Record<DashboardRange, string>> = {
  "7d": "Last 7 days",
  "30d": "Last 30 days",
  "90d": "Last 90 days",
};

type EarningsSummaryMetricProps = {
  readonly label: string;
  readonly value: string;
};

function EarningsSummaryMetric({ label, value }: EarningsSummaryMetricProps) {
  return (
    <div className="flex shrink-0 flex-col items-start gap-3">
      <span
        aria-hidden="true"
        className="flex size-8 items-center justify-center rounded-full bg-muted text-foreground/80"
      >
        <ReceiptTextIcon className="size-[18px]" strokeWidth={1.75} />
      </span>
      <div className="flex flex-col gap-1 whitespace-nowrap">
        <p className="text-xs leading-none font-medium text-muted-foreground">{label}</p>
        <p className="text-lg leading-7 font-semibold tabular-nums text-foreground">{value}</p>
      </div>
    </div>
  );
}

type DashboardEarningsSectionProps = {
  readonly earnings: DashboardEarningsData;
  readonly hasHistoricalEarnings: boolean;
  readonly isUpdating: boolean;
  readonly onRangeChange?: (range: DashboardRange) => void;
  readonly view: FleetDashboardView;
};

export function DashboardEarningsSection({
  earnings,
  hasHistoricalEarnings,
  isUpdating,
  onRangeChange,
  view,
}: DashboardEarningsSectionProps) {
  const navigate = useNavigate();
  const hasPeriodEarnings =
    earnings.series.length > 0 || earnings.totals.rides > 0 || earnings.totals.net > 0;
  const showRangeSelector = hasPeriodEarnings || hasHistoricalEarnings;
  const chartBuckets = hasPeriodEarnings
    ? buildEarningsChartSeries({ range: earnings.range, series: earnings.series })
    : [];

  const handleRangeChange = (nextValue: string) => {
    const nextRange = nextValue as DashboardRange;
    if (nextRange === view.range) {
      return;
    }

    if (onRangeChange) {
      onRangeChange(nextRange);
      return;
    }

    void navigate(fleetDashboardPath({ range: nextRange }), {
      replace: true,
      preventScrollReset: true,
    });
  };

  const rangeSelect = showRangeSelector ? (
    <Select value={view.range} onValueChange={handleRangeChange} disabled={isUpdating}>
      <SelectTrigger
        aria-label="Earnings period"
        className="w-fit gap-2 rounded-md border-border bg-background px-4 text-sm font-medium text-foreground shadow-xs data-[size=default]:h-9"
      >
        <CalendarIcon className="size-4 shrink-0 text-foreground/80" aria-hidden="true" />
        <SelectValue />
      </SelectTrigger>
      <SelectContent align="end">
        {RANGE_OPTIONS.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  ) : null;

  if (!hasPeriodEarnings) {
    return (
      <section aria-labelledby="dashboard-earnings-heading" aria-busy={isUpdating}>
        <output className="sr-only" aria-live="polite">
          {isUpdating ? "Updating earnings." : "Earnings updated."}
        </output>
        <Card className={cn("rounded-lg py-0", isUpdating && "opacity-60")}>
          <CardContent className="flex flex-col gap-6 p-4 md:gap-8 md:p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="space-y-0.5">
                <h3
                  id="dashboard-earnings-heading"
                  className="text-lg leading-6 font-semibold text-foreground"
                >
                  Earnings
                </h3>
                <p className="text-sm leading-5 text-muted-foreground">
                  Net earnings after platform fees
                </p>
              </div>
              {rangeSelect}
            </div>

            <FleetEmptyCard
              className="min-h-[350px] p-4 md:min-h-[350px]"
              title="Nothing to see yet"
              titleAs="p"
              description="Your earnings will appear here"
            />
          </CardContent>
        </Card>
      </section>
    );
  }

  return (
    <section aria-labelledby="dashboard-earnings-heading" aria-busy={isUpdating}>
      <output className="sr-only" aria-live="polite">
        {isUpdating ? "Updating earnings." : "Earnings updated."}
      </output>
      <div
        className={cn(
          "flex flex-col gap-6 md:gap-8 md:rounded-lg md:bg-card md:p-6 md:ring-1 md:ring-foreground/10",
          isUpdating && "opacity-60",
        )}
      >
        <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
          <div className="space-y-0.5">
            <h3
              id="dashboard-earnings-heading"
              className="text-lg leading-6 font-semibold text-foreground"
            >
              Earnings
            </h3>
            <p className="text-sm leading-5 text-muted-foreground">
              Net earnings after platform fees
            </p>
          </div>
          {rangeSelect}
        </div>

        <div className="scrollbar-hide -mx-1 overflow-x-auto px-1 pb-1 md:mx-0 md:overflow-visible md:px-0 md:pb-0">
          <div className="flex min-w-[536px] items-start justify-between gap-8 md:min-w-0 md:max-w-[829px]">
            <EarningsSummaryMetric
              label="Net earnings"
              value={formatDashboardCurrency(earnings.totals.net)}
            />
            <EarningsSummaryMetric
              label="Gross booking value"
              value={formatDashboardCurrency(earnings.totals.gross)}
            />
            <EarningsSummaryMetric
              label="Platform fees"
              value={formatDashboardCurrency(earnings.totals.fees)}
            />
            <EarningsSummaryMetric
              label="Completed trips"
              value={earnings.totals.rides.toLocaleString("en-NG")}
            />
          </div>
        </div>

        <div className="mt-4 md:mt-0">
          <EarningsBarChart buckets={chartBuckets} rangeLabel={RANGE_LABEL_BY_VALUE[view.range]} />
        </div>
      </div>
    </section>
  );
}
