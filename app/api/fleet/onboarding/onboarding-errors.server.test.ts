import { describe, expect, it } from "vitest";

import { ApiRequestError } from "~/api/api.server";
import { HTTP_STATUS } from "~/api/http-status";
import { accountErrorMessage, accountErrorReply } from "./onboarding-errors.server";

const RETRY_MESSAGE = "Unable to complete this onboarding step. Please try again.";

function apiError(
  status: number,
  detail: string,
  problem: { errorCode?: string; errors?: unknown[] } = {},
) {
  return new ApiRequestError("http", status, {
    type: "FLEET_OWNER_ONBOARDING_ERROR",
    title: "Onboarding error",
    status,
    detail,
    ...problem,
  });
}

describe("accountErrorMessage", () => {
  it("uses formErrors when the API reports a form-level account error", () => {
    expect(
      accountErrorMessage(
        apiError(HTTP_STATUS.CONFLICT, "step incomplete", {
          errorCode: "ACCOUNT_VERIFICATION_STEP_INCOMPLETE",
        }),
      ),
    ).toBe("Finish the previous step before continuing.");
  });

  it("flattens fieldErrors when there is no form error", () => {
    expect(
      accountErrorMessage(
        apiError(HTTP_STATUS.UNPROCESSABLE_ENTITY, "licence required", {
          errors: [
            { field: "driversLicense", message: "Upload your driver's licence to continue." },
            {
              field: "nin",
              message: "We couldn't verify this NIN. Check the number and try again.",
            },
          ],
        }),
      ),
    ).toBe("Upload your driver's licence to continue.");
  });

  it("uses the generic retry message for an unknown 5xx", () => {
    expect(
      accountErrorMessage(apiError(HTTP_STATUS.INTERNAL_SERVER_ERROR, "database exploded")),
    ).toBe(RETRY_MESSAGE);
  });

  it.each([
    [
      "OWNER_DRIVER_LICENSE_NOT_VERIFIED",
      "We couldn't verify this driver's licence. Check the number and try again.",
    ],
    ["OWNER_DRIVER_LICENSE_EXPIRED", "This driver's licence has expired."],
    [
      "OWNER_DRIVER_LICENSE_IDENTITY_MISMATCH",
      "This driver's licence doesn't match your verified identity.",
    ],
  ] as const)("flattens %s onto the licence number message", (errorCode, message) => {
    expect(
      accountErrorMessage(
        apiError(HTTP_STATUS.UNPROCESSABLE_ENTITY, "licence problem", { errorCode }),
      ),
    ).toBe(message);
  });
});

describe("accountErrorReply", () => {
  it.each([
    [
      "OWNER_DRIVER_LICENSE_NOT_VERIFIED",
      "We couldn't verify this driver's licence. Check the number and try again.",
    ],
    ["OWNER_DRIVER_LICENSE_EXPIRED", "This driver's licence has expired."],
    [
      "OWNER_DRIVER_LICENSE_IDENTITY_MISMATCH",
      "This driver's licence doesn't match your verified identity.",
    ],
  ] as const)("maps %s onto driversLicenseNumber", (errorCode, message) => {
    expect(
      accountErrorReply(
        apiError(HTTP_STATUS.UNPROCESSABLE_ENTITY, "licence problem", { errorCode }),
        "INDIVIDUAL",
      ),
    ).toEqual({
      fieldErrors: { driversLicenseNumber: [message] },
    });
  });

  it("accepts API field errors for driversLicenseNumber", () => {
    const error = apiError(HTTP_STATUS.UNPROCESSABLE_ENTITY, "licence number is invalid", {
      errors: [
        {
          field: "driversLicenseNumber",
          message: "Licence number is invalid.",
        },
      ],
    });

    expect(accountErrorReply(error, "INDIVIDUAL")).toEqual({
      fieldErrors: { driversLicenseNumber: ["Licence number is invalid."] },
    });
    expect(accountErrorMessage(error)).toBe("Licence number is invalid.");
  });

  it("accepts API field errors for dateOfBirth", () => {
    const error = apiError(HTTP_STATUS.BAD_REQUEST, "date of birth is invalid", {
      errors: [
        {
          field: "dateOfBirth",
          message: "You must be at least 18 years old",
        },
      ],
    });

    expect(accountErrorReply(error, "INDIVIDUAL")).toEqual({
      fieldErrors: { dateOfBirth: ["You must be at least 18 years old"] },
    });
  });

  it("maps ACCOUNT_NIN_NOT_VERIFIED onto both nin and dateOfBirth", () => {
    const error = apiError(HTTP_STATUS.UNPROCESSABLE_ENTITY, "NIN mismatch", {
      errorCode: "ACCOUNT_NIN_NOT_VERIFIED",
    });

    expect(accountErrorReply(error, "INDIVIDUAL")).toEqual({
      fieldErrors: {
        nin: ["We couldn't verify this NIN and date of birth. Check both details and try again."],
        dateOfBirth: ["Check that this matches your NIN record."],
      },
    });
    expect(accountErrorReply(error, "BUSINESS")).toEqual({
      fieldErrors: {
        nin: ["We couldn't verify this NIN and date of birth. Check both details and try again."],
        dateOfBirth: ["Check that this matches the representative's NIN record."],
      },
    });
  });

  it("also flags dateOfBirth when API returns ACCOUNT_NIN_NOT_VERIFIED with only a nin field error", () => {
    const error = apiError(HTTP_STATUS.UNPROCESSABLE_ENTITY, "NIN mismatch", {
      errorCode: "ACCOUNT_NIN_NOT_VERIFIED",
      errors: [
        {
          field: "nin",
          message:
            "We couldn't verify this NIN and date of birth. Check both details and try again.",
        },
      ],
    });

    expect(accountErrorReply(error, "INDIVIDUAL")).toEqual({
      fieldErrors: {
        nin: ["We couldn't verify this NIN and date of birth. Check both details and try again."],
        dateOfBirth: ["Check that this matches your NIN record."],
      },
    });
  });

  it("maps PROVIDER_REJECTED for individual accounts onto both nin and dateOfBirth", () => {
    const error = apiError(HTTP_STATUS.UNPROCESSABLE_ENTITY, "Provider rejected", {
      errorCode: "PROVIDER_REJECTED",
    });

    expect(accountErrorReply(error, "INDIVIDUAL")).toEqual({
      fieldErrors: {
        nin: ["We couldn't verify this NIN and date of birth. Check both details and try again."],
        dateOfBirth: ["Check that this matches your NIN record."],
      },
    });
  });

  it("maps 429 Too Many Requests to a friendly rate-limit form error", () => {
    const error = apiError(HTTP_STATUS.TOO_MANY_REQUESTS, "ThrottlerException: Too Many Requests");

    expect(accountErrorReply(error, "INDIVIDUAL")).toEqual({
      formErrors: ["Too many verification attempts. Please try again later."],
    });
    expect(accountErrorMessage(error)).toBe(
      "Too many verification attempts. Please try again later.",
    );
  });
});
