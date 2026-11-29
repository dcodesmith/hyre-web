import { BadgeCheckIcon, Clock3Icon, MailIcon, ShieldCheckIcon, XCircleIcon } from "lucide-react";
import type { ReactNode } from "react";

import type { ChauffeurOnboarding } from "~/api/chauffeurs/schema";
import { CookieConsentBanner } from "~/components/cookie-consent-banner";
import { BrandLink } from "~/components/layout/brand-link";
import { Alert, AlertDescription, AlertTitle } from "~/components/ui/alert";
import { useRevalidateInterval } from "~/hooks/use-revalidate-interval";
import type { ChauffeurOnboardingActionData } from "./chauffeur-onboarding-form-schema";
import {
  ChauffeurConsentForm,
  ChauffeurDrivingForm,
  ChauffeurNinForm,
  ChauffeurSelfieForm,
} from "./chauffeur-onboarding-forms";
import { ChauffeurPhoneForm } from "./chauffeur-phone-forms";

const DRIVING_APPROVAL_POLL_MS = 4_000;

const stages = [
  { key: "consent", label: "Consent", stepNumber: 1, progress: 25 },
  { key: "phone", label: "Phone verification", stepNumber: 2, progress: 50 },
  { key: "nin", label: "Identity verification", stepNumber: 3, progress: 75 },
  { key: "driving", label: "Driving credentials", stepNumber: 4, progress: 100 },
] as const;

type ChauffeurOnboardingPageProps = {
  readonly actionData?: ChauffeurOnboardingActionData;
  readonly idempotencyKey: string;
  readonly onboarding: ChauffeurOnboarding | null;
};

function getActiveStage(onboarding: ChauffeurOnboarding) {
  if (!onboarding.steps.consent) return stages[0];
  if (!onboarding.steps.phone) return stages[1];
  if (!onboarding.steps.nin) return stages[2];
  return stages[3];
}

function isCenteredStatusScreen(onboarding: ChauffeurOnboarding | null) {
  if (!onboarding) return true;
  if (!onboarding.steps.consent || !onboarding.steps.phone || !onboarding.steps.nin) {
    return false;
  }
  if (onboarding.steps.rejected) return true;
  if (onboarding.steps.driving) return true;
  return onboarding.steps.drivingSubmitted && !onboarding.steps.selfieRetakeRequired;
}

function CenteredStatusView({
  icon,
  title,
  description,
}: {
  readonly icon: ReactNode;
  readonly title: string;
  readonly description: string;
}) {
  return (
    <div className="flex min-h-[calc(100vh-60px)] items-center justify-center px-5 py-12 md:min-h-[calc(100vh-70px)]">
      <div className="flex w-full max-w-[460px] flex-col items-center gap-14 text-center">
        {icon}
        <div className="flex flex-col items-center gap-1">
          <h1 className="text-2xl font-semibold leading-8 tracking-tight text-foreground sm:text-3xl sm:leading-9 sm:tracking-normal">
            {title}
          </h1>
          <p className="max-w-[409px] text-base leading-6 text-muted-foreground">{description}</p>
        </div>
      </div>
    </div>
  );
}

function DrivingApprovalWaiting() {
  useRevalidateInterval(DRIVING_APPROVAL_POLL_MS);

  return (
    <CenteredStatusView
      icon={
        <BadgeCheckIcon
          className="size-24 fill-foreground text-background"
          strokeWidth={1.75}
          aria-hidden="true"
        />
      }
      title="Submitted for review"
      description="Thanks for your submission. Kindly check your email for updates as we review your details"
    />
  );
}

function UnavailableInvitation() {
  return (
    <CenteredStatusView
      icon={
        <span className="flex size-24 items-center justify-center rounded-full bg-muted text-foreground">
          <Clock3Icon className="size-11" aria-hidden="true" />
        </span>
      }
      title="This invitation is unavailable"
      description="The link may have expired or already been used. Ask your fleet owner to send a new invitation."
    />
  );
}

function OnboardingHeader({ onboarding }: { readonly onboarding: ChauffeurOnboarding }) {
  const activeStage = getActiveStage(onboarding);

  return (
    <div className="flex flex-col gap-1">
      <h1 className="text-2xl font-semibold leading-8 tracking-tight text-foreground sm:text-3xl sm:leading-9 sm:tracking-normal">
        Become a chauffeur
      </h1>
      <div className="flex items-center gap-1.5 text-xs font-medium">
        <span className="text-muted-foreground">
          {activeStage.stepNumber} of {stages.length} steps
        </span>
        <span className="text-muted-foreground" aria-hidden="true">
          /
        </span>
        <span className="text-foreground">{activeStage.label}</span>
      </div>
      <div
        role="progressbar"
        aria-label="Verification progress"
        aria-valuemin={1}
        aria-valuemax={stages.length}
        aria-valuenow={activeStage.stepNumber}
        aria-valuetext={`Step ${activeStage.stepNumber} of ${stages.length}: ${activeStage.label}`}
        className="mt-2 h-2 w-full overflow-hidden rounded-full bg-muted"
      >
        <div
          className="h-full rounded-full bg-foreground transition-[width] duration-300"
          style={{ width: `${activeStage.progress}%` }}
        />
      </div>
    </div>
  );
}

function InvitationBanner({
  chauffeurName,
  fleetOwnerName,
}: {
  readonly chauffeurName: string;
  readonly fleetOwnerName: string | null;
}) {
  const trimmedName = chauffeurName.trim();

  return (
    <div className="flex items-start gap-3 rounded-xl bg-muted px-3.5 py-3.5 text-sm">
      <MailIcon className="mt-0.5 size-5 shrink-0 text-foreground" aria-hidden="true" />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="font-semibold leading-4 text-foreground">
          {trimmedName ? `Invitation for ${trimmedName}` : "Chauffeur invitation"}
        </p>
        <p className="leading-5 text-muted-foreground">
          Sent by{" "}
          <strong className="font-semibold text-foreground">
            {fleetOwnerName ?? "your fleet owner"}
          </strong>
          . Complete these checks so you can receive Tripdly bookings.
        </p>
      </div>
    </div>
  );
}

function ActiveStep({
  actionData,
  idempotencyKey,
  onboarding,
}: {
  readonly actionData?: ChauffeurOnboardingActionData;
  readonly idempotencyKey: string;
  readonly onboarding: ChauffeurOnboarding;
}) {
  if (!onboarding.steps.consent) {
    return <ChauffeurConsentForm actionData={actionData} />;
  }

  if (!onboarding.steps.phone) {
    return <ChauffeurPhoneForm actionData={actionData} phoneNumber={onboarding.phoneNumber} />;
  }

  if (!onboarding.steps.nin) {
    return (
      <ChauffeurNinForm
        actionData={actionData}
        idempotencyKey={actionData?.idempotencyKey ?? idempotencyKey}
      />
    );
  }

  if (onboarding.steps.selfieRetakeRequired) {
    return (
      <ChauffeurSelfieForm
        actionData={actionData}
        idempotencyKey={actionData?.idempotencyKey ?? idempotencyKey}
      />
    );
  }

  return (
    <ChauffeurDrivingForm
      actionData={actionData}
      idempotencyKey={actionData?.idempotencyKey ?? idempotencyKey}
    />
  );
}

function StatusScreen({ onboarding }: { readonly onboarding: ChauffeurOnboarding | null }) {
  if (!onboarding) {
    return <UnavailableInvitation />;
  }

  if (onboarding.steps.rejected) {
    return (
      <CenteredStatusView
        icon={
          <span className="flex size-24 items-center justify-center rounded-full bg-destructive/10 text-destructive">
            <XCircleIcon className="size-11" aria-hidden="true" />
          </span>
        }
        title="Verification not approved"
        description="Staff could not approve your driving verification. Contact your fleet owner for help."
      />
    );
  }

  if (onboarding.steps.driving) {
    return (
      <CenteredStatusView
        icon={
          <span className="flex size-24 items-center justify-center rounded-full bg-green-100 text-green-700">
            <ShieldCheckIcon className="size-11" aria-hidden="true" />
          </span>
        }
        title="Verification complete"
        description={`You are approved to drive for ${onboarding.fleetOwnerName ?? "your fleet owner"}. They can now assign bookings to you.`}
      />
    );
  }

  return <DrivingApprovalWaiting />;
}

function isErrorHandledInline(
  onboarding: ChauffeurOnboarding,
  actionData?: ChauffeurOnboardingActionData,
) {
  if (!actionData?.error) return false;
  if (!onboarding.steps.consent) return actionData.intent === "accept-consent";
  if (!onboarding.steps.phone) {
    return actionData.intent === "send-phone" || actionData.intent === "check-phone";
  }
  if (!onboarding.steps.nin) return actionData.intent === "verify-nin";
  if (onboarding.steps.selfieRetakeRequired) return actionData.intent === "replace-selfie";
  return actionData.intent === "verify-driving";
}

export function ChauffeurOnboardingPage({
  actionData,
  idempotencyKey,
  onboarding,
}: ChauffeurOnboardingPageProps) {
  const showStatusScreen = isCenteredStatusScreen(onboarding);
  const showTopError =
    Boolean(onboarding && actionData?.error && !actionData.submission) &&
    !(onboarding && isErrorHandledInline(onboarding, actionData));

  return (
    <>
      <a
        href="#main-content"
        className="fixed top-3 left-3 z-60 -translate-y-20 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-lg transition-transform focus:translate-y-0 focus:ring-2 focus:ring-ring motion-reduce:transition-none"
      >
        Skip to main content
      </a>
      <div className="min-h-screen bg-background">
        <header className="flex h-[60px] items-center border-b border-border bg-muted px-6 md:h-[70px] md:px-10">
          <BrandLink className="text-3xl leading-9 text-foreground" />
        </header>
        <main id="main-content" tabIndex={-1}>
          {showStatusScreen || !onboarding ? (
            <StatusScreen onboarding={onboarding} />
          ) : (
            <div className="mx-auto flex w-full max-w-[460px] flex-col gap-6 px-5 pt-8 pb-16 sm:px-0 sm:pt-[88px] sm:pb-20">
              <OnboardingHeader onboarding={onboarding} />
              <InvitationBanner
                chauffeurName={onboarding.name}
                fleetOwnerName={onboarding.fleetOwnerName}
              />
              {showTopError && actionData?.error ? (
                <Alert variant="destructive">
                  <AlertTitle>We could not complete that step</AlertTitle>
                  <AlertDescription>{actionData.error}</AlertDescription>
                </Alert>
              ) : null}
              <ActiveStep
                actionData={actionData}
                idempotencyKey={idempotencyKey}
                onboarding={onboarding}
              />
            </div>
          )}
        </main>
      </div>
      <CookieConsentBanner />
    </>
  );
}
