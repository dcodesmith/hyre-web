import { parseWithZod } from "@conform-to/zod/v4";
import { data, redirect, type ShouldRevalidateFunctionArgs, useRevalidator } from "react-router";

import { ApiRequestError, idempotencyKeyForRetry } from "~/api/api.server";
import {
  getFleetOwnerChauffeurs,
  inviteFleetOwnerChauffeur,
  updateFleetOwnerChauffeur,
} from "~/api/chauffeurs/fleet-owner-chauffeurs.server";
import { HTTP_STATUS } from "~/api/http-status";
import { Button } from "~/components/ui/button";
import {
  type ChauffeurActionData,
  inviteChauffeurFormSchema,
  updateChauffeurFormSchema,
} from "~/fleet/chauffeurs/chauffeur-form-schema";
import {
  fleetChauffeursPath,
  parseFleetChauffeursView,
  serializeFleetChauffeursView,
  toApiChauffeurSearchParams,
} from "~/fleet/chauffeurs/chauffeurs-url";
import { FleetChauffeursPage } from "~/fleet/chauffeurs/fleet-chauffeurs-page";
import { fleetOwnerContext } from "~/fleet/fleet-owner-context";
import { buildPageMetadata } from "~/seo/metadata";
import type { Route } from "./+types/fleet-owner.chauffeurs";

const NO_STORE = { "Cache-Control": "private, no-store" };

export const meta = () =>
  buildPageMetadata({
    title: "Fleet Chauffeurs | Tripdly",
    description: "Invite and manage chauffeurs for your Tripdly fleet.",
    path: "/fleet-owner/chauffeurs",
    index: false,
  });

export function headers() {
  return NO_STORE;
}

export async function loader({ request, context }: Route.LoaderArgs) {
  if (context.get(fleetOwnerContext).onboarding.isOwnerDriver === true) {
    throw redirect("/fleet-owner", { headers: NO_STORE });
  }

  const view = parseFleetChauffeursView(new URL(request.url).searchParams);
  const response = await getFleetOwnerChauffeurs({
    request,
    searchParams: toApiChauffeurSearchParams(view),
  });
  const totalPages = Math.max(1, response.data.meta.totalPages);

  if (view.page > totalPages) {
    throw redirect(fleetChauffeursPath({ ...view, page: totalPages }), { headers: NO_STORE });
  }

  return {
    chauffeurs: response.data.items,
    idempotencyKey: crypto.randomUUID(),
    isOwnerDriver: context.get(fleetOwnerContext).onboarding.isOwnerDriver === true,
    total: response.data.meta.total,
    totalPages,
    view,
  };
}

function formSearchParams(formData: FormData) {
  const searchParams = new URLSearchParams();
  for (const key of ["q", "status", "from", "to", "page"] as const) {
    const value = formData.get(key);
    if (typeof value === "string" && value.length > 0) {
      searchParams.set(key, value);
    }
  }
  return searchParams;
}

function actionError(error: unknown, fallback: string) {
  if (error instanceof ApiRequestError && error.kind === "aborted") {
    throw error;
  }

  return {
    message:
      error instanceof ApiRequestError && error.status < HTTP_STATUS.INTERNAL_SERVER_ERROR
        ? error.problem.detail
        : fallback,
    status: error instanceof ApiRequestError ? error.status : HTTP_STATUS.BAD_GATEWAY,
  };
}

async function inviteAction(request: Request, formData: FormData, isOwnerDriver: boolean) {
  const submission = parseWithZod(formData, { schema: inviteChauffeurFormSchema });

  if (submission.status !== "success") {
    const idempotencyKey = formData.get("idempotencyKey");
    const lastName = formData.get("lastName");
    const missingLastName = typeof lastName !== "string" || lastName.trim() === "";
    const validationError = Object.values(submission.error ?? {})
      .flat()
      .find((message): message is string => typeof message === "string");
    return data<ChauffeurActionData>(
      {
        intent: "invite",
        idempotencyKey: typeof idempotencyKey === "string" ? idempotencyKey : "",
        error:
          formData.get("reinvite") === "1"
            ? missingLastName
              ? "This invitation has no last name. Use Invite chauffeur and enter the name on their NIN."
              : validationError
            : undefined,
        revalidate: false,
        submission: submission.reply(),
      },
      { status: HTTP_STATUS.BAD_REQUEST, headers: NO_STORE },
    );
  }

  if (isOwnerDriver) {
    return data<ChauffeurActionData>(
      {
        intent: "invite",
        idempotencyKey: submission.value.idempotencyKey,
        error: "Owner-driver accounts cannot invite another chauffeur.",
        revalidate: false,
        submission: submission.reply(),
      },
      { status: HTTP_STATUS.FORBIDDEN, headers: NO_STORE },
    );
  }

  try {
    await inviteFleetOwnerChauffeur({
      request,
      idempotencyKey: submission.value.idempotencyKey,
      body: {
        firstName: submission.value.firstName,
        lastName: submission.value.lastName,
        email: submission.value.email,
        phoneNumber: submission.value.phoneNumber,
      },
    });
    const returnPath =
      formData.get("reinvite") === "1"
        ? fleetChauffeursPath(parseFleetChauffeursView(formSearchParams(formData)))
        : "/fleet-owner/chauffeurs";
    return redirect(returnPath, { headers: NO_STORE });
  } catch (error) {
    const result = actionError(error, "Unable to send the invitation. Please try again.");
    return data<ChauffeurActionData>(
      {
        intent: "invite",
        idempotencyKey: idempotencyKeyForRetry(error, submission.value.idempotencyKey),
        error: result.message,
        revalidate: false,
        submission: submission.reply(),
      },
      { status: result.status, headers: NO_STORE },
    );
  }
}

async function updateAction(request: Request, formData: FormData) {
  const parsed = updateChauffeurFormSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return data<ChauffeurActionData>(
      {
        intent: "update",
        error: "This chauffeur could not be updated.",
        revalidate: false,
      },
      { status: HTTP_STATUS.BAD_REQUEST, headers: NO_STORE },
    );
  }

  try {
    await updateFleetOwnerChauffeur({
      request,
      chauffeurId: parsed.data.chauffeurId,
      isActive: parsed.data.isActive,
    });
    return data<ChauffeurActionData>(
      { intent: "update", chauffeurId: parsed.data.chauffeurId },
      { headers: NO_STORE },
    );
  } catch (error) {
    const result = actionError(error, "Unable to update this chauffeur. Please try again.");
    return data<ChauffeurActionData>(
      {
        intent: "update",
        chauffeurId: parsed.data.chauffeurId,
        error: result.message,
        revalidate: false,
      },
      { status: result.status, headers: NO_STORE },
    );
  }
}

export async function action({ request, context }: Route.ActionArgs) {
  const formData = await request.formData();
  const intent = formData.get("intent");

  if (intent === "invite") {
    return inviteAction(
      request,
      formData,
      context.get(fleetOwnerContext).onboarding.isOwnerDriver === true,
    );
  }
  if (intent === "update") {
    return updateAction(request, formData);
  }

  throw data(null, { status: HTTP_STATUS.BAD_REQUEST, headers: NO_STORE });
}

export function shouldRevalidate({
  actionResult,
  currentUrl,
  defaultShouldRevalidate,
  formMethod,
  nextUrl,
}: ShouldRevalidateFunctionArgs) {
  if ((actionResult as ChauffeurActionData | undefined)?.revalidate === false) {
    return false;
  }
  if (
    !formMethod &&
    currentUrl.pathname === nextUrl.pathname &&
    currentUrl.search !== nextUrl.search &&
    serializeFleetChauffeursView(parseFleetChauffeursView(currentUrl.searchParams)).toString() ===
      serializeFleetChauffeursView(parseFleetChauffeursView(nextUrl.searchParams)).toString()
  ) {
    return false;
  }
  return defaultShouldRevalidate;
}

export default function FleetOwnerChauffeursRoute({
  actionData,
  loaderData,
}: Route.ComponentProps) {
  return <FleetChauffeursPage actionData={actionData} {...loaderData} />;
}

export function ErrorBoundary() {
  const revalidator = useRevalidator();
  return (
    <div className="mx-auto flex min-h-80 max-w-lg flex-col items-center justify-center text-center">
      <h2 className="text-xl font-semibold">Unable to load your chauffeurs</h2>
      <p className="mt-2 text-sm text-muted-foreground">Please try again.</p>
      <Button
        type="button"
        className="mt-5"
        disabled={revalidator.state !== "idle"}
        onClick={() => revalidator.revalidate()}
      >
        {revalidator.state === "idle" ? "Retry" : "Retrying…"}
      </Button>
    </div>
  );
}
