import { afterEach, describe, expect, it, vi } from "vitest";

import {
  getDateOfBirthBounds,
  onboardingDriverLicenseReplacementFormSchema,
  onboardingDrivingFormSchema,
  onboardingIdentityFormSchema,
  onboardingPayoutFormSchema,
  onboardingPhoneCheckFormSchema,
  onboardingPhoneFormSchema,
  onboardingSelfieReplacementFormSchema,
} from "./onboarding-form-schema";

const individualIdentity = {
  accountType: "INDIVIDUAL",
  nin: "12345678901",
  dateOfBirth: "1990-01-01",
} as const;

const businessIdentity = {
  accountType: "BUSINESS",
  nin: "12345678901",
  dateOfBirth: "1990-01-01",
  businessName: "Hyre Mobility Limited",
  registrationNumber: "RC123456",
  registrationType: "RC",
} as const;

const payout = {
  bankCode: "058",
  accountNumber: "0123456789",
} as const;

const VALID_LICENSE_NUMBER = "ABC-12345-DE67";
const CANONICAL_LICENSE_NUMBER = "ABC12345DE67";
const LICENSE_NUMBER_REQUIRED = "Driver's licence number is required for owner-drivers";
const LICENSE_NUMBER_INVALID = "Enter a valid driver's licence number";
const DRIVER_CREDENTIALS_OWNER_ONLY = "Driver credentials are only accepted for owner-drivers";

function documentFile(name = "license.pdf", type = "application/pdf", size = 1024) {
  return new File([new Uint8Array(size)], name, { type });
}

function selfieFile() {
  return new File([new Uint8Array(1024)], "selfie.jpg", { type: "image/jpeg" });
}

function drivingFieldIssue(input: unknown, field: string) {
  const parsed = onboardingDrivingFormSchema.safeParse(input);
  if (parsed.success) {
    throw new Error("expected invalid driving form");
  }
  return parsed.error.issues.find((issue) => issue.path[0] === field)?.message ?? "";
}

describe("onboarding form schemas", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("enforces exact UTC age cutoffs aligned with the calendar bounds", () => {
    const now = new Date("2026-06-15T00:30:00Z");
    vi.useFakeTimers();
    vi.setSystemTime(now);

    const bounds = getDateOfBirthBounds(now);
    const toIso = (date: Date) =>
      `${String(date.getFullYear()).padStart(4, "0")}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

    expect(toIso(bounds.maxDate)).toBe("2008-06-15");
    expect(toIso(bounds.minDate)).toBe("1906-01-01");

    expect(
      onboardingIdentityFormSchema.safeParse({
        ...individualIdentity,
        dateOfBirth: "2008-06-15",
      }).success,
    ).toBe(true);
    expect(
      onboardingIdentityFormSchema.safeParse({
        ...individualIdentity,
        dateOfBirth: "2008-06-16",
      }).success,
    ).toBe(false);
    expect(
      onboardingIdentityFormSchema.safeParse({
        ...individualIdentity,
        dateOfBirth: "1906-01-01",
      }).success,
    ).toBe(true);
    expect(
      onboardingIdentityFormSchema.safeParse({
        ...individualIdentity,
        dateOfBirth: "1905-06-16",
      }).success,
    ).toBe(true);
    expect(
      onboardingIdentityFormSchema.safeParse({
        ...individualIdentity,
        dateOfBirth: "1905-06-15",
      }).success,
    ).toBe(false);
  });

  it("accepts E.164 phone numbers and rejects local formats", () => {
    expect(onboardingPhoneFormSchema.parse({ phoneNumber: "+2348012345678" })).toEqual({
      phoneNumber: "+2348012345678",
    });
    expect(onboardingPhoneFormSchema.safeParse({ phoneNumber: "08012345678" }).success).toBe(false);
  });

  it("accepts a 4-10 digit OTP with the phone number", () => {
    expect(
      onboardingPhoneCheckFormSchema.parse({
        phoneNumber: "+2348012345678",
        code: "1234",
      }),
    ).toEqual({ phoneNumber: "+2348012345678", code: "1234" });
    expect(
      onboardingPhoneCheckFormSchema.parse({
        phoneNumber: "+2348012345678",
        code: "1234567890",
      }).code,
    ).toBe("1234567890");
    expect(
      onboardingPhoneCheckFormSchema.safeParse({
        phoneNumber: "+2348012345678",
        code: "123",
      }).success,
    ).toBe(false);
    expect(
      onboardingPhoneCheckFormSchema.safeParse({
        phoneNumber: "+2348012345678",
        code: "12345678901",
      }).success,
    ).toBe(false);
    expect(
      onboardingPhoneCheckFormSchema.safeParse({
        phoneNumber: "+2348012345678",
        code: "12a456",
      }).success,
    ).toBe(false);
  });

  it("requires business fields only for business identity", () => {
    expect(onboardingIdentityFormSchema.parse(individualIdentity)).toEqual(individualIdentity);
    expect(onboardingIdentityFormSchema.parse(businessIdentity)).toEqual(businessIdentity);
    expect(
      onboardingIdentityFormSchema.safeParse({
        ...individualIdentity,
        accountType: "BUSINESS",
      }).success,
    ).toBe(false);
    expect(
      onboardingIdentityFormSchema.safeParse({
        ...individualIdentity,
        businessName: "Ignored for individuals",
      }).success,
    ).toBe(true);
  });

  it("requires an 11-digit NIN", () => {
    expect(onboardingIdentityFormSchema.parse(individualIdentity).nin).toBe("12345678901");
    expect(
      onboardingIdentityFormSchema.safeParse({ ...individualIdentity, nin: "1234567890" }).success,
    ).toBe(false);
  });

  it.each([
    ["empty string", "", "Date of birth is required"],
    ["non-ISO format", "01/01/1990", "Enter a valid date of birth"],
    ["impossible calendar date", "1990-02-30", "Enter a valid date of birth"],
    ["under 18", `${new Date().getUTCFullYear() - 17}-01-01`, "You must be at least 18 years old"],
    ["future date", `${new Date().getUTCFullYear() + 1}-01-01`, "Enter a valid date of birth"],
    [
      "over 120 years old",
      `${new Date().getUTCFullYear() - 121}-01-01`,
      "Enter a valid date of birth",
    ],
  ] as const)("rejects an invalid date of birth (%s)", (_label, dateOfBirth, message) => {
    const parsed = onboardingIdentityFormSchema.safeParse({
      ...individualIdentity,
      dateOfBirth,
    });
    expect(parsed.success).toBe(false);
    if (parsed.success) return;

    expect(parsed.error.issues.find((issue) => issue.path[0] === "dateOfBirth")?.message).toBe(
      message,
    );
  });

  it.each([
    ["nin", { ...individualIdentity, nin: undefined }, "NIN is required"],
    ["dateOfBirth", { ...individualIdentity, dateOfBirth: undefined }, "Date of birth is required"],
  ] as const)("uses a useful required message for identity %s", (field, input, message) => {
    const parsed = onboardingIdentityFormSchema.safeParse(input);
    expect(parsed.success).toBe(false);
    if (parsed.success) return;

    expect(parsed.error.issues.find((issue) => issue.path[0] === field)?.message).toBe(message);
  });

  it.each([
    ["businessName", { ...businessIdentity, businessName: undefined }, "Business name is required"],
    [
      "registrationNumber",
      { ...businessIdentity, registrationNumber: undefined },
      "Registration number is required",
    ],
    [
      "registrationType",
      { ...businessIdentity, registrationType: undefined },
      "Select a registration type",
    ],
  ] as const)("uses a useful business required message for %s", (field, input, message) => {
    const parsed = onboardingIdentityFormSchema.safeParse(input);
    expect(parsed.success).toBe(false);
    if (parsed.success) return;

    expect(parsed.error.issues.find((issue) => issue.path[0] === field)?.message).toBe(message);
  });

  it("requires a selected bank and a 10-digit account number", () => {
    expect(onboardingPayoutFormSchema.parse(payout)).toEqual(payout);
    expect(onboardingPayoutFormSchema.parse({ ...payout, bankName: "GTBank" })).toEqual(payout);
    expect(
      onboardingPayoutFormSchema.safeParse({ ...payout, accountNumber: "012345678" }).success,
    ).toBe(false);
    expect(onboardingPayoutFormSchema.safeParse({ ...payout, bankCode: "" }).success).toBe(false);
  });

  it.each([
    ["bankCode", { ...payout, bankCode: undefined }, "Select a bank"],
    ["accountNumber", { ...payout, accountNumber: undefined }, "Account number is required"],
  ] as const)("uses a useful required message for payout %s", (field, input, message) => {
    const parsed = onboardingPayoutFormSchema.safeParse(input);
    expect(parsed.success).toBe(false);
    if (parsed.success) return;

    expect(parsed.error.issues.find((issue) => issue.path[0] === field)?.message).toBe(message);
  });

  it("requires a selfie as well as a licence for owner-drivers", () => {
    const driversLicense = documentFile();

    expect(
      drivingFieldIssue(
        {
          isOwnerDriver: "true",
          driversLicenseNumber: VALID_LICENSE_NUMBER,
          driversLicense,
        },
        "selfie",
      ),
    ).toBe("Take a clear selfie");
    expect(drivingFieldIssue({ isOwnerDriver: "false", selfie: selfieFile() }, "selfie")).toBe(
      DRIVER_CREDENTIALS_OWNER_ONLY,
    );
  });

  it("requires a drivers license number and upload for owner-drivers", () => {
    const driversLicense = documentFile();

    expect(onboardingDrivingFormSchema.parse({ isOwnerDriver: "false" })).toMatchObject({
      isOwnerDriver: false,
    });
    expect(onboardingDrivingFormSchema.safeParse({ isOwnerDriver: "true" }).success).toBe(false);
    expect(
      onboardingDrivingFormSchema.parse({
        isOwnerDriver: "true",
        driversLicenseNumber: VALID_LICENSE_NUMBER,
        driversLicense,
        selfie: selfieFile(),
      }),
    ).toMatchObject({
      isOwnerDriver: true,
      driversLicenseNumber: CANONICAL_LICENSE_NUMBER,
      driversLicense,
    });
  });

  it.each([
    ["license.jpg", "image/jpeg"],
    ["license.png", "image/png"],
    ["license.webp", "image/webp"],
    ["license.pdf", "application/pdf"],
  ] as const)("accepts owner-driver %s documents", (name, type) => {
    const driversLicense = documentFile(name, type);

    expect(
      onboardingDrivingFormSchema.parse({
        isOwnerDriver: "true",
        driversLicenseNumber: VALID_LICENSE_NUMBER,
        driversLicense,
        selfie: selfieFile(),
      }).driversLicense,
    ).toBe(driversLicense);
  });

  it("rejects owner-driver documents that are the wrong type or larger than 5MB", () => {
    expect(
      onboardingDrivingFormSchema.safeParse({
        isOwnerDriver: "true",
        driversLicenseNumber: VALID_LICENSE_NUMBER,
        driversLicense: documentFile("license.gif", "image/gif"),
      }).success,
    ).toBe(false);
    expect(
      onboardingDrivingFormSchema.safeParse({
        isOwnerDriver: "true",
        driversLicenseNumber: VALID_LICENSE_NUMBER,
        driversLicense: documentFile("license.pdf", "application/pdf", 5 * 1024 * 1024 + 1),
      }).success,
    ).toBe(false);
  });

  it("requires a typed licence number when the field is omitted for owner-drivers", () => {
    const driversLicense = documentFile();

    expect(drivingFieldIssue({ isOwnerDriver: "true" }, "driversLicenseNumber")).toBe(
      LICENSE_NUMBER_REQUIRED,
    );
    expect(
      drivingFieldIssue({ isOwnerDriver: "true", driversLicense }, "driversLicenseNumber"),
    ).toBe(LICENSE_NUMBER_REQUIRED);
  });

  it.each(["", "   "] as const)(
    "rejects an empty licence number with the required message",
    (driversLicenseNumber) => {
      expect(
        drivingFieldIssue(
          {
            isOwnerDriver: "true",
            driversLicense: documentFile(),
            driversLicenseNumber,
          },
          "driversLicenseNumber",
        ),
      ).toBe(LICENSE_NUMBER_REQUIRED);
    },
  );

  it("rejects licence numbers that are not the current FRSC shape", () => {
    const driversLicense = documentFile();

    expect(
      drivingFieldIssue(
        { isOwnerDriver: "true", driversLicense, driversLicenseNumber: "ABC12345" },
        "driversLicenseNumber",
      ),
    ).toBe(LICENSE_NUMBER_INVALID);
    expect(
      drivingFieldIssue(
        { isOwnerDriver: "true", driversLicense, driversLicenseNumber: "ABC 12345" },
        "driversLicenseNumber",
      ),
    ).toBe(LICENSE_NUMBER_INVALID);
    expect(
      drivingFieldIssue(
        { isOwnerDriver: "true", driversLicense, driversLicenseNumber: "A".repeat(31) },
        "driversLicenseNumber",
      ),
    ).toBe(LICENSE_NUMBER_INVALID);
  });

  it("accepts a hyphenated licence number and canonicalizes it", () => {
    const driversLicense = documentFile();

    expect(
      onboardingDrivingFormSchema.parse({
        isOwnerDriver: "true",
        driversLicenseNumber: "  abc-12345-de67  ",
        driversLicense,
        selfie: selfieFile(),
      }),
    ).toMatchObject({
      isOwnerDriver: true,
      driversLicenseNumber: CANONICAL_LICENSE_NUMBER,
      driversLicense,
    });
  });

  it("rejects a licence number when the owner is not an owner-driver", () => {
    expect(
      drivingFieldIssue(
        { isOwnerDriver: "false", driversLicenseNumber: VALID_LICENSE_NUMBER },
        "driversLicenseNumber",
      ),
    ).toBe(DRIVER_CREDENTIALS_OWNER_ONLY);
  });

  it("rejects driver documents when the owner is not an owner-driver", () => {
    expect(
      onboardingDrivingFormSchema.safeParse({
        isOwnerDriver: "false",
        driversLicense: documentFile(),
      }).success,
    ).toBe(false);
  });
});

describe("onboarding driver-licence replacement form schema", () => {
  function firstIssue(value: unknown) {
    const parsed = onboardingDriverLicenseReplacementFormSchema.safeParse(value);
    if (parsed.success) {
      throw new Error("expected invalid input");
    }
    return parsed.error.issues[0]?.message ?? "";
  }

  function drivingDocumentIssue(file: File) {
    const parsed = onboardingDrivingFormSchema.safeParse({
      isOwnerDriver: "true",
      driversLicenseNumber: VALID_LICENSE_NUMBER,
      driversLicense: file,
      selfie: selfieFile(),
    });
    if (parsed.success) {
      throw new Error("expected invalid driving document");
    }
    return parsed.error.issues[0]?.message ?? "";
  }

  it.each([
    ["license.jpg", "image/jpeg"],
    ["license.png", "image/png"],
    ["license.webp", "image/webp"],
    ["license.pdf", "application/pdf"],
  ] as const)("accepts replacement %s documents", (name, type) => {
    const file = documentFile(name, type);

    expect(onboardingDriverLicenseReplacementFormSchema.parse({ file })).toEqual({ file });
  });

  it("requires a replacement file", () => {
    expect(firstIssue({})).toBe("Upload a replacement driver's licence");
    expect(onboardingDriverLicenseReplacementFormSchema.safeParse({}).success).toBe(false);
    expect(
      onboardingDriverLicenseReplacementFormSchema.safeParse({
        file: documentFile("license.pdf", "application/pdf", 0),
      }).success,
    ).toBe(false);
  });

  it("uses the same driving-document MIME and 5MB rules", () => {
    const gif = documentFile("license.gif", "image/gif");
    const oversized = documentFile("license.pdf", "application/pdf", 5 * 1024 * 1024 + 1);
    const empty = documentFile("license.pdf", "application/pdf", 0);

    expect(firstIssue({ file: gif })).toBe(drivingDocumentIssue(gif));
    expect(firstIssue({ file: oversized })).toBe(drivingDocumentIssue(oversized));
    expect(firstIssue({ file: empty })).toBe(drivingDocumentIssue(empty));
    expect(firstIssue({ file: gif })).toBe("Use a JPEG, PNG, WebP, or PDF file");
    expect(firstIssue({ file: oversized })).toBe("File must not exceed 5 MB");
    expect(firstIssue({ file: empty })).toBe("The selected file is empty");
  });
});

describe("onboarding selfie replacement form schema", () => {
  it("requires a JPEG, PNG, or WebP selfie", () => {
    const selfie = selfieFile();

    expect(onboardingSelfieReplacementFormSchema.parse({ selfie })).toEqual({ selfie });
    expect(onboardingSelfieReplacementFormSchema.safeParse({}).success).toBe(false);
    expect(
      onboardingSelfieReplacementFormSchema.safeParse({
        selfie: documentFile("selfie.gif", "image/gif"),
      }).success,
    ).toBe(false);
  });
});
