import { parseWithZod } from "@conform-to/zod/v4";
import { data, redirect } from "react-router";
import { ProfilePage } from "~/account/profile-form";
import { profileFormSchema } from "~/account/profile-form-schema";
import { ApiRequestError } from "~/api/api.server";
import { getAuthSession } from "~/api/auth/auth.server";
import { hasSessionCookie } from "~/api/auth/cookie-relay.server";
import { HTTP_STATUS } from "~/api/http-status";
import { getCurrentUserProfile, updateCurrentUserProfile } from "~/api/users/users.server";
import { AUTH_NO_STORE } from "~/auth/guest-only.server";
import { authPath } from "~/auth/referer";
import { buildPageMetadata } from "~/seo/metadata";
import type { Route } from "./+types/profile";

export const meta = () =>
  buildPageMetadata({
    title: "Edit Profile | Tripdly",
    description: "Update your Tripdly profile.",
    path: "/profile",
    index: false,
  });

export function headers() {
  return AUTH_NO_STORE;
}

function loginRedirect(request: Request) {
  const url = new URL(request.url);
  return redirect(authPath("/auth", { redirectTo: `${url.pathname}${url.search}` }), {
    headers: AUTH_NO_STORE,
  });
}

export async function loader({ request }: Route.LoaderArgs) {
  if (!hasSessionCookie(request.headers.get("Cookie"))) {
    throw loginRedirect(request);
  }

  try {
    const [session, profile] = await Promise.all([
      getAuthSession({ request }),
      getCurrentUserProfile({ request }),
    ]);

    if (!session) {
      throw loginRedirect(request);
    }

    return { email: session.data.user.email, profile: profile.data };
  } catch (error) {
    if (error instanceof Response) {
      throw error;
    }

    if (error instanceof ApiRequestError && error.status === HTTP_STATUS.UNAUTHORIZED) {
      throw loginRedirect(request);
    }

    throw error;
  }
}

async function saveMarketingConsent(request: Request, formData: FormData) {
  const rawConsent = formData.get("marketingConsent");
  if (rawConsent !== "true" && rawConsent !== "false") {
    return data(
      { intent: "marketingConsent" as const, error: "Invalid marketing preference" },
      { status: HTTP_STATUS.BAD_REQUEST, headers: AUTH_NO_STORE },
    );
  }

  try {
    const response = await updateCurrentUserProfile({
      request,
      body: { marketingConsent: rawConsent === "true" },
    });

    return data(
      {
        intent: "marketingConsent" as const,
        marketingConsent: response.data.marketingConsent,
      },
      { headers: AUTH_NO_STORE },
    );
  } catch (error) {
    if (error instanceof ApiRequestError && error.status === HTTP_STATUS.UNAUTHORIZED) {
      throw loginRedirect(request);
    }

    if (error instanceof ApiRequestError && error.kind === "aborted") {
      throw error;
    }

    const detail =
      error instanceof ApiRequestError && error.status < HTTP_STATUS.INTERNAL_SERVER_ERROR
        ? error.problem.detail.trim()
        : "";
    const message = detail || "Failed to update marketing preference";

    return data(
      { intent: "marketingConsent" as const, error: message },
      {
        status: error instanceof ApiRequestError ? error.status : HTTP_STATUS.BAD_GATEWAY,
        headers: AUTH_NO_STORE,
      },
    );
  }
}

export async function action({ request }: Route.ActionArgs) {
  if (!hasSessionCookie(request.headers.get("Cookie"))) {
    throw loginRedirect(request);
  }

  const formData = await request.formData();

  if (formData.get("intent") === "marketingConsent") {
    return saveMarketingConsent(request, formData);
  }

  const submission = parseWithZod(formData, { schema: profileFormSchema });

  if (submission.status !== "success") {
    return data(submission.reply(), { status: HTTP_STATUS.BAD_REQUEST, headers: AUTH_NO_STORE });
  }

  try {
    await updateCurrentUserProfile({
      request,
      body: {
        name: submission.value.name,
        city: submission.value.city,
        address: submission.value.address,
      },
    });
  } catch (error) {
    if (error instanceof ApiRequestError && error.status === HTTP_STATUS.UNAUTHORIZED) {
      throw loginRedirect(request);
    }

    if (error instanceof ApiRequestError && error.kind === "aborted") {
      throw error;
    }

    const message =
      error instanceof ApiRequestError && error.status < HTTP_STATUS.INTERNAL_SERVER_ERROR
        ? error.problem.detail
        : "Failed to update profile";

    return data(submission.reply({ formErrors: [message] }), {
      status: error instanceof ApiRequestError ? error.status : HTTP_STATUS.BAD_GATEWAY,
      headers: AUTH_NO_STORE,
    });
  }

  return data(submission.reply(), { headers: AUTH_NO_STORE });
}

export default function ProfileRoute({ loaderData, actionData }: Route.ComponentProps) {
  const lastResult = actionData && "intent" in actionData ? undefined : actionData;

  return (
    <ProfilePage email={loaderData.email} profile={loaderData.profile} lastResult={lastResult} />
  );
}
