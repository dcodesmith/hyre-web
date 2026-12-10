import { beforeEach, describe, expect, it, vi } from "vitest";

const { updateCurrentUserProfile } = vi.hoisted(() => ({
  updateCurrentUserProfile: vi.fn(),
}));

vi.mock("cloudflare:workers", () => ({
  env: {
    API_ORIGIN: "https://api.example",
    APP_ORIGIN: "https://tripdly.com",
  },
}));

vi.mock("~/api/users/users.server", () => ({
  getCurrentUserProfile: vi.fn(),
  updateCurrentUserProfile,
}));

import { ApiRequestError } from "~/api/api.server";
import { HTTP_STATUS } from "~/api/http-status";
import { action } from "./profile";

const SESSION_COOKIE = "better-auth.session_token=test-session";

const updatedProfile = {
  name: "Ada Lovelace",
  phoneNumber: "+2348012345678",
  phoneVerified: true,
  city: "Lagos",
  address: "12 Marina",
  marketingConsent: true,
};

function apiError(status: number, detail: string, kind: "aborted" | "http" = "http") {
  return new ApiRequestError(kind, status, {
    type: "PROFILE_ERROR",
    title: "Profile error",
    status,
    detail,
  });
}

function submitProfile(fields: Record<string, string>, cookie = SESSION_COOKIE) {
  const formData = new FormData();
  for (const [key, value] of Object.entries(fields)) {
    formData.set(key, value);
  }

  return action({
    request: new Request("https://tripdly.com/profile", {
      method: "POST",
      headers: cookie ? { cookie } : undefined,
      body: formData,
    }),
    params: {},
  } as Parameters<typeof action>[0]);
}

describe("profile action", () => {
  beforeEach(() => {
    updateCurrentUserProfile.mockReset();
  });

  it("saves marketingConsent on its own intent without touching personal info", async () => {
    updateCurrentUserProfile.mockResolvedValueOnce({
      data: updatedProfile,
      status: HTTP_STATUS.OK,
      headers: new Headers(),
    });

    const result = await submitProfile({
      intent: "marketingConsent",
      marketingConsent: "true",
    });

    expect(updateCurrentUserProfile).toHaveBeenCalledWith({
      request: expect.any(Request),
      body: { marketingConsent: true },
    });
    expect(result).toMatchObject({
      data: { intent: "marketingConsent", marketingConsent: true },
    });
  });

  it("rejects an invalid marketingConsent value with 400", async () => {
    const result = await submitProfile({
      intent: "marketingConsent",
      marketingConsent: "maybe",
    });

    expect(updateCurrentUserProfile).not.toHaveBeenCalled();
    expect(result).toMatchObject({
      data: { intent: "marketingConsent", error: "Invalid marketing preference" },
      init: { status: HTTP_STATUS.BAD_REQUEST },
    });
  });

  it("returns an error payload when updating marketingConsent fails", async () => {
    updateCurrentUserProfile.mockRejectedValueOnce(
      apiError(HTTP_STATUS.INTERNAL_SERVER_ERROR, "upstream exploded"),
    );

    const result = await submitProfile({
      intent: "marketingConsent",
      marketingConsent: "true",
    });

    expect(result).toMatchObject({
      data: {
        intent: "marketingConsent",
        error: "Failed to update marketing preference",
      },
      init: { status: HTTP_STATUS.INTERNAL_SERVER_ERROR },
    });
  });

  it("falls back to a default message when a 4xx marketingConsent error has empty detail", async () => {
    updateCurrentUserProfile.mockRejectedValueOnce(apiError(HTTP_STATUS.BAD_REQUEST, "   "));

    const result = await submitProfile({
      intent: "marketingConsent",
      marketingConsent: "true",
    });

    expect(result).toMatchObject({
      data: {
        intent: "marketingConsent",
        error: "Failed to update marketing preference",
      },
      init: { status: HTTP_STATUS.BAD_REQUEST },
    });
  });

  it("surfaces a non-empty 4xx detail when updating marketingConsent fails", async () => {
    updateCurrentUserProfile.mockRejectedValueOnce(
      apiError(HTTP_STATUS.UNPROCESSABLE_ENTITY, "Consent preference cannot be changed."),
    );

    const result = await submitProfile({
      intent: "marketingConsent",
      marketingConsent: "false",
    });

    expect(result).toMatchObject({
      data: {
        intent: "marketingConsent",
        error: "Consent preference cannot be changed.",
      },
      init: { status: HTTP_STATUS.UNPROCESSABLE_ENTITY },
    });
  });

  it("redirects expired sessions to login on marketingConsent failure", async () => {
    updateCurrentUserProfile.mockRejectedValueOnce(
      apiError(HTTP_STATUS.UNAUTHORIZED, "Unauthorized"),
    );

    const response = await submitProfile({
      intent: "marketingConsent",
      marketingConsent: "false",
    }).catch((error: unknown) => error);

    expect(response).toBeInstanceOf(Response);
    expect((response as Response).headers.get("location")).toBe("/auth?redirectTo=%2Fprofile");
  });

  it("rethrows aborted marketingConsent requests", async () => {
    const aborted = apiError(HTTP_STATUS.CLIENT_CLOSED_REQUEST, "Aborted", "aborted");
    updateCurrentUserProfile.mockRejectedValueOnce(aborted);

    await expect(
      submitProfile({
        intent: "marketingConsent",
        marketingConsent: "true",
      }),
    ).rejects.toBe(aborted);
  });

  it("saves personal information without overwriting marketingConsent", async () => {
    updateCurrentUserProfile.mockResolvedValueOnce({
      data: updatedProfile,
      status: HTTP_STATUS.OK,
      headers: new Headers(),
    });

    await submitProfile({
      name: "Ada Lovelace",
      city: "Lagos",
      address: "12 Marina",
    });

    expect(updateCurrentUserProfile).toHaveBeenCalledWith({
      request: expect.any(Request),
      body: {
        name: "Ada Lovelace",
        city: "Lagos",
        address: "12 Marina",
      },
    });
  });
});
