import { TriangleAlertIcon } from "lucide-react";

import type { FleetCar } from "~/api/fleet/cars/schema";
import { Alert, AlertDescription, AlertTitle } from "~/components/ui/alert";
import type { FleetCarOnboardingActionData } from "./car-onboarding-form-schema";
import { getFleetCarOnboardingStep } from "./fleet-car";
import { CarDocumentStep, CarImageStep } from "./fleet-car-onboarding-assets";
import { CarPricingStep } from "./fleet-car-onboarding-pricing";
import { CarSubmissionStep } from "./fleet-car-onboarding-submission";
import { FleetCarWizardShell } from "./fleet-car-wizard-shell";

type PageProps = {
  readonly actionData?: FleetCarOnboardingActionData;
  readonly car: FleetCar;
  readonly submitted?: boolean;
};

const STEP_HEADERS = {
  documents: { progress: 50, stepLabel: "Vehicle documents", stepNumber: 2 },
  photos: { progress: 75, stepLabel: "Car photos", stepNumber: 3 },
  pricing: { progress: 100, stepLabel: "Pricing setup", stepNumber: 4 },
  submit: { progress: 100, stepLabel: "Pricing setup", stepNumber: 4 },
} as const;

export function FleetCarOnboardingPage({ actionData, car, submitted = false }: PageProps) {
  if (submitted) {
    return (
      <FleetCarWizardShell>
        <CarSubmissionStep carId={car.id} />
      </FleetCarWizardShell>
    );
  }

  const step = getFleetCarOnboardingStep(car);
  const stepHeader = STEP_HEADERS[step];

  return (
    <FleetCarWizardShell
      header={{
        ...stepHeader,
        title: `Set up ${car.make} ${car.model}`,
      }}
    >
      {actionData?.error ? (
        <Alert variant="destructive">
          <TriangleAlertIcon aria-hidden="true" />
          <AlertTitle>Unable to complete this step</AlertTitle>
          <AlertDescription>{actionData.error}</AlertDescription>
        </Alert>
      ) : null}

      {step === "documents" ? <CarDocumentStep actionData={actionData} /> : null}
      {step === "photos" ? <CarImageStep actionData={actionData} /> : null}
      {step === "pricing" || step === "submit" ? (
        <CarPricingStep actionData={actionData} car={car} />
      ) : null}
    </FleetCarWizardShell>
  );
}
