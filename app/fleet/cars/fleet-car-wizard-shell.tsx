import { cn } from "cn";
import { ChevronRightIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";

import { Separator } from "~/components/ui/separator";

type FleetCarWizardStepHeader = {
  readonly progress: number;
  readonly stepLabel: string;
  readonly stepNumber: number;
  readonly title: string;
  readonly totalSteps?: number;
};

type FleetCarWizardShellProps = {
  readonly children: ReactNode;
  readonly contentClassName?: string;
  readonly header?: FleetCarWizardStepHeader;
};

export function FleetCarWizardShell({
  children,
  contentClassName,
  header,
}: FleetCarWizardShellProps) {
  const totalSteps = header?.totalSteps ?? 4;

  return (
    <div className="flex flex-col gap-4">
      <nav
        aria-label="Breadcrumb"
        className="flex items-center gap-2 text-xs leading-4 font-medium"
      >
        <Link
          to="/fleet-owner/cars"
          className="text-muted-foreground transition-colors hover:text-foreground"
        >
          Your fleet
        </Link>
        <ChevronRightIcon className="size-4 text-muted-foreground" aria-hidden="true" />
        <span aria-current="page" className="text-foreground">
          Add car
        </span>
      </nav>

      <div className="md:rounded-lg md:border md:border-border md:bg-card md:px-8 md:py-12">
        <div className={cn("mx-auto flex w-full max-w-[460px] flex-col gap-6", contentClassName)}>
          {header ? (
            <>
              <header className="flex flex-col gap-1">
                <h2 className="wrap-break-word text-2xl leading-8 font-semibold tracking-tight text-foreground sm:text-[30px] sm:leading-9 sm:tracking-normal">
                  {header.title}
                </h2>
                <div className="flex items-center gap-1.5 text-xs font-medium">
                  <span className="text-muted-foreground">
                    {header.stepNumber} of {totalSteps} steps
                  </span>
                  <span className="text-muted-foreground" aria-hidden="true">
                    /
                  </span>
                  <span className="text-foreground">{header.stepLabel}</span>
                </div>
                <div
                  role="progressbar"
                  aria-label="Car onboarding progress"
                  aria-valuemin={1}
                  aria-valuemax={totalSteps}
                  aria-valuenow={header.stepNumber}
                  aria-valuetext={`Step ${header.stepNumber} of ${totalSteps}: ${header.stepLabel}`}
                  className="mt-2 h-2 w-full overflow-hidden rounded-full bg-muted"
                >
                  <div
                    className="h-full rounded-full bg-foreground transition-[width] duration-300"
                    style={{ width: `${header.progress}%` }}
                  />
                </div>
              </header>
              <Separator />
            </>
          ) : null}

          {children}
        </div>
      </div>
    </div>
  );
}
