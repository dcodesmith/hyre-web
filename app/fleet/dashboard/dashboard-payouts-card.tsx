import { CarIcon, ChevronRightIcon, CreditCardIcon, TagIcon } from "lucide-react";
import { Link } from "react-router";

import { Card, CardContent } from "~/components/ui/card";
import { Separator } from "~/components/ui/separator";
import { formatDashboardCurrency, formatDashboardPayoutDate } from "./dashboard";

export type DashboardPayoutCardData = {
  readonly bankAccountLabel: string;
  readonly lastPayoutAmount: number | null;
  readonly lastPayoutAt: string | null;
  readonly pendingPayoutCount: number;
  readonly pendingPayouts: number;
  readonly totalPaidOut: number;
};

type DashboardPayoutsCardProps = {
  readonly payoutSummary: DashboardPayoutCardData;
};

export function DashboardPayoutsCard({ payoutSummary }: DashboardPayoutsCardProps) {
  const pendingCaption =
    payoutSummary.pendingPayoutCount > 0
      ? `${payoutSummary.pendingPayoutCount} pending ${payoutSummary.pendingPayoutCount === 1 ? "payout" : "payouts"}`
      : "No pending payouts";
  const lastPayoutValue =
    payoutSummary.lastPayoutAmount === null
      ? "—"
      : formatDashboardCurrency(payoutSummary.lastPayoutAmount);

  return (
    <section aria-labelledby="dashboard-payouts-heading" className="h-full">
      <Card className="h-full rounded-lg py-0">
        <CardContent className="flex h-full flex-col gap-4 p-4 md:p-6">
          <h3
            id="dashboard-payouts-heading"
            className="text-lg leading-6 font-semibold text-foreground"
          >
            Payouts
          </h3>

          <div className="flex flex-col gap-6">
            <div className="flex flex-col gap-2">
              <p className="text-xs leading-none font-medium text-muted-foreground">Next payout</p>
              <p className="text-[36px] leading-none font-semibold tabular-nums text-foreground">
                {formatDashboardCurrency(payoutSummary.pendingPayouts)}
              </p>
              <p className="text-xs leading-none font-medium text-muted-foreground">
                {pendingCaption}
              </p>
            </div>

            <Separator />

            <div className="flex items-start justify-between gap-4">
              <div className="flex flex-col gap-1">
                <p className="text-xs leading-none font-medium text-muted-foreground">
                  Last payout
                </p>
                <p className="text-lg leading-7 font-semibold tabular-nums text-foreground">
                  {lastPayoutValue}
                </p>
                <p className="text-xs leading-none font-medium text-muted-foreground">
                  {formatDashboardPayoutDate(payoutSummary.lastPayoutAt)}
                </p>
              </div>

              <div className="flex flex-col gap-1">
                <p className="text-xs leading-none font-medium text-muted-foreground">
                  Paid out to date
                </p>
                <p className="text-lg leading-7 font-semibold tabular-nums text-foreground">
                  {formatDashboardCurrency(payoutSummary.totalPaidOut)}
                </p>
                <p className="text-xs leading-none font-medium text-muted-foreground">
                  {payoutSummary.bankAccountLabel}
                </p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </section>
  );
}

const QUICK_ACTIONS = [
  {
    description: "List another vehicle",
    href: "/fleet-owner/cars/new",
    icon: CarIcon,
    label: "Add a car",
  },
  {
    description: "Create and manage discounts",
    href: "/fleet-owner/promotions?create=1",
    icon: TagIcon,
    label: "Create Promotion",
  },
  {
    description: "Review payout transactions",
    href: "/fleet-owner/payout-transactions",
    icon: CreditCardIcon,
    label: "Payout history",
  },
] as const;

export function DashboardQuickActionsCard() {
  return (
    <section aria-labelledby="dashboard-quick-actions-heading" className="h-full">
      <Card className="h-full rounded-lg py-0">
        <CardContent className="flex h-full flex-col gap-4 p-4 md:p-6">
          <h3
            id="dashboard-quick-actions-heading"
            className="text-lg leading-6 font-semibold text-foreground"
          >
            Quick actions
          </h3>

          <div className="flex flex-1 flex-col gap-2">
            {QUICK_ACTIONS.map((action) => (
              <Link
                key={action.href}
                to={action.href}
                className="group flex flex-1 items-center justify-between gap-3 rounded-lg bg-muted/50 px-3 py-4 transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="flex min-w-0 items-center gap-4">
                  <span
                    aria-hidden="true"
                    className="flex size-8 shrink-0 items-center justify-center rounded-full border border-border/60 bg-background text-foreground"
                  >
                    <action.icon className="size-4" strokeWidth={1.75} />
                  </span>
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="text-sm leading-5 font-semibold text-foreground">
                      {action.label}
                    </span>
                    <span className="text-xs leading-none font-medium text-muted-foreground">
                      {action.description}
                    </span>
                  </span>
                </span>
                <ChevronRightIcon
                  className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>
            ))}
          </div>
        </CardContent>
      </Card>
    </section>
  );
}
