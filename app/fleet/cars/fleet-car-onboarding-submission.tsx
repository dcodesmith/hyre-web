import { Link } from "react-router";

import { Button } from "~/components/ui/button";

function VerifiedBadgeIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" className="size-24 text-foreground" aria-hidden="true">
      <path
        fill="currentColor"
        d="M10.067.87a2.89 2.89 0 0 0-4.134 0l-.622.638-.89-.011a2.89 2.89 0 0 0-2.924 2.924l.01.89-.636.622a2.89 2.89 0 0 0 0 4.134l.637.622-.011.89a2.89 2.89 0 0 0 2.924 2.924l.89-.01.622.636a2.89 2.89 0 0 0 4.134 0l.622-.637.89.011a2.89 2.89 0 0 0 2.924-2.924l-.01-.89.636-.622a2.89 2.89 0 0 0 0-4.134l-.637-.622.011-.89a2.89 2.89 0 0 0-2.924-2.924l-.89.01z"
      />
      <path
        stroke="var(--background)"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M5.4 8.2 7.2 10l3.5-3.8"
      />
    </svg>
  );
}

export function CarSubmissionStep({ carId }: { readonly carId: string }) {
  return (
    <section
      aria-labelledby="car-added-heading"
      className="flex min-h-[420px] flex-col items-center justify-center py-8 text-center md:min-h-[540px]"
    >
      <VerifiedBadgeIcon />
      <h2
        id="car-added-heading"
        className="mt-6 text-2xl leading-8 font-semibold tracking-tight text-foreground sm:text-[30px] sm:leading-9"
      >
        Your car has been added
      </h2>
      <p className="mt-2 max-w-[380px] text-sm leading-5 text-muted-foreground">
        Your vehicle details, documents, photos, and pricing have been submitted for review.
        We&apos;ll notify you once it&apos;s approved.
      </p>
      <div className="mt-8 flex w-full max-w-xs flex-col gap-3 sm:flex-row sm:justify-center">
        <Button asChild className="h-11 rounded-md px-5">
          <Link to={`/fleet-owner/cars/${carId}`}>View car details</Link>
        </Button>
        <Button asChild variant="outline" className="h-11 rounded-md px-5">
          <Link to="/fleet-owner/cars">Back to fleet</Link>
        </Button>
      </div>
    </section>
  );
}
