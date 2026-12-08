import { cn } from "cn";
import { Link } from "react-router";
import { TripdlyLogo } from "~/components/layout/tripdly-logo";
import { LEGAL_CONSTANTS } from "~/content/legal";

interface BrandLinkProps {
  readonly className?: string;
}

export function BrandLink({ className }: BrandLinkProps) {
  return (
    <Link
      to="/"
      translate="no"
      prefetch="intent"
      className={cn(
        "inline-flex shrink-0 items-center text-2xl no-underline focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 md:text-3xl",
        className,
      )}
    >
      <TripdlyLogo className="h-[1em] w-auto" />
      <span className="sr-only">{LEGAL_CONSTANTS.companyName}</span>
    </Link>
  );
}
