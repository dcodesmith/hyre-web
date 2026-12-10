import { data, redirect, redirectDocument } from "react-router";

import { HTTP_STATUS } from "~/api/http-status";
import { AUTH_NO_STORE } from "~/auth/guest-only.server";
import { fleetOwnerAuthPath, safeFleetOwnerRedirectPath } from "~/auth/referer";
import { readAuthSessionUser } from "~/auth/session.server";
import { isCameraAllowedPath } from "~/middleware/security.server";

export async function redirectAuthenticatedFleetOwner(request: Request) {
  const user = await readAuthSessionUser(request);

  if (!user) {
    return;
  }

  if (!user.roles.includes("fleetOwner")) {
    throw redirect("/", { headers: AUTH_NO_STORE });
  }

  const redirectTo = new URL(request.url).searchParams.get("redirectTo");
  const destination = safeFleetOwnerRedirectPath(redirectTo);
  const destinationPath = new URL(destination, "https://tripdly.com").pathname;
  throw (isCameraAllowedPath(destinationPath) ? redirectDocument : redirect)(destination, {
    headers: AUTH_NO_STORE,
  });
}

export async function requireFleetOwner(request: Request) {
  const user = await readAuthSessionUser(request);

  if (!user) {
    const url = new URL(request.url);
    const redirectTo = `${url.pathname}${url.search}`;
    const loginLocation = fleetOwnerAuthPath("/fleet-owner/login", redirectTo);
    throw (isCameraAllowedPath(url.pathname) ? redirectDocument : redirect)(loginLocation, {
      headers: AUTH_NO_STORE,
    });
  }

  if (!user.roles.includes("fleetOwner")) {
    throw data(null, { status: HTTP_STATUS.FORBIDDEN, headers: AUTH_NO_STORE });
  }

  return user;
}
