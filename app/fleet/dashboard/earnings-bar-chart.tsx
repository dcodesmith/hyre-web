import { cn } from "cn";
import { useState } from "react";

import {
  computeChartScale,
  type EarningsChartBucket,
  formatChartTickCompact,
  formatChartTickFull,
  formatDashboardCurrency,
} from "./dashboard";

type EarningsBarChartProps = {
  readonly buckets: readonly EarningsChartBucket[];
  readonly rangeLabel: string;
};

export function EarningsBarChart({ buckets, rangeLabel }: EarningsBarChartProps) {
  const [activeBucketKey, setActiveBucketKey] = useState<string | null>(null);

  let maxNet = 0;
  for (const bucket of buckets) {
    if (bucket.net > maxNet) {
      maxNet = bucket.net;
    }
  }

  const { maxTick, ticks } = computeChartScale(maxNet);
  const gridTicks = ticks.slice(0, -1);

  return (
    <figure className="w-full" aria-label={`Net earnings chart for ${rangeLabel.toLowerCase()}`}>
      <div className="grid grid-cols-[2rem_minmax(0,1fr)] gap-x-2 md:grid-cols-[5rem_minmax(0,1fr)] md:gap-x-3">
        <div
          aria-hidden="true"
          className="flex h-[343px] flex-col justify-between pt-4 pb-3 text-right text-xs leading-none tabular-nums text-muted-foreground md:h-[426px] md:pt-[15px] md:pb-7 md:text-sm"
        >
          {ticks.map((tick) => (
            <span key={tick}>
              <span className="md:hidden">{formatChartTickCompact(tick)}</span>
              <span className="hidden md:inline">{formatChartTickFull(tick)}</span>
            </span>
          ))}
        </div>

        <div className="relative h-[343px] border-b border-l border-border md:h-[426px]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-4 bottom-3 flex flex-col justify-between md:top-[15px] md:bottom-7"
          >
            {gridTicks.map((tick) => (
              <div key={tick} className="w-full border-t border-dashed border-border" />
            ))}
            <div className="h-px w-full" />
          </div>

          <ul
            aria-label="Net earnings by period"
            className="relative flex h-full items-end gap-2 px-2 pt-4 pb-3 md:pt-[15px] md:pr-4 md:pb-7 md:pl-8"
          >
            {buckets.map((bucket) => {
              const heightPercent = maxTick > 0 ? Math.min(100, (bucket.net / maxTick) * 100) : 0;
              const isActive = activeBucketKey === bucket.bucketStart;
              const ridesLabel = `${bucket.rides} ${bucket.rides === 1 ? "trip" : "trips"}`;

              return (
                <li
                  key={bucket.bucketStart}
                  className="relative flex h-full min-w-0 flex-1 items-end justify-center"
                >
                  <button
                    type="button"
                    aria-label={`${bucket.tooltipLabel}: ${formatDashboardCurrency(bucket.net)}, ${ridesLabel}`}
                    className="group relative flex h-full w-full items-end justify-center focus-visible:outline-none"
                    onMouseEnter={() => setActiveBucketKey(bucket.bucketStart)}
                    onMouseLeave={() => setActiveBucketKey(null)}
                    onFocus={() => setActiveBucketKey(bucket.bucketStart)}
                    onBlur={() => setActiveBucketKey(null)}
                  >
                    <span
                      className={cn(
                        "block w-full rounded-[2px] bg-gray-800 transition-colors group-hover:bg-gray-900 group-focus-visible:ring-2 group-focus-visible:ring-ring group-focus-visible:ring-offset-2 dark:bg-zinc-200 dark:group-hover:bg-white",
                        buckets.length <= 4 ? "max-w-36" : undefined,
                      )}
                      style={{
                        height: `${heightPercent}%`,
                        minHeight: bucket.net > 0 ? "4px" : "0px",
                      }}
                    />

                    {isActive ? (
                      <span
                        role="tooltip"
                        className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-2 -translate-x-1/2 whitespace-nowrap rounded-md border border-border bg-popover px-2.5 py-1.5 text-left text-xs text-popover-foreground shadow-md"
                      >
                        <span className="block font-semibold text-foreground">
                          {bucket.tooltipLabel}
                        </span>
                        <span className="block tabular-nums text-foreground">
                          {formatDashboardCurrency(bucket.net)}
                        </span>
                        <span className="block text-muted-foreground">{ridesLabel}</span>
                      </span>
                    ) : null}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        <div aria-hidden="true" />

        <div
          aria-hidden="true"
          className="flex gap-2 px-2 pt-2.5 text-center text-sm leading-none text-muted-foreground md:pr-4 md:pl-8"
        >
          {buckets.map((bucket) => (
            <span key={bucket.bucketStart} className="min-w-0 flex-1 truncate">
              {bucket.axisLabel}
            </span>
          ))}
        </div>
      </div>
    </figure>
  );
}
