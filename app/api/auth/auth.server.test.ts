import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("cloudflare:workers", () => ({
  env: {
    API_ORIGIN: "https://api.example",
    APP_ORIGIN: "https://tripdly.com",
  },
}));

import { verifySignInOtp } from "./auth.server";

describe("verifySignInOtp", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("includes referralCode in the sign-in request body when provided and omits it when absent", async () => {
    const bodies: Array<Record<string, unknown>> = [];
    vi.spyOn(globalThis, "fetch").mockImplementation(async (_input, init) => {
      bodies.push(JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>);
      return new Response(
        JSON.stringify({
          user: {
            id: "018f47a2-7b3c-7d4e-8f90-123456789461",
            email: "ada@example.com",
            roles: ["user"],
          },
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    });

    await verifySignInOtp({
      email: "ada@example.com",
      otp: "123456",
      role: "user",
      referralCode: "ABCD2345",
    });
    await verifySignInOtp({
      email: "ada@example.com",
      otp: "123456",
      role: "user",
      referralCode: "",
    });
    await verifySignInOtp({
      email: "ada@example.com",
      otp: "123456",
      role: "user",
    });

    expect(bodies[0]).toEqual({
      email: "ada@example.com",
      otp: "123456",
      role: "user",
      referralCode: "ABCD2345",
    });
    expect(bodies[1]).toEqual({
      email: "ada@example.com",
      otp: "123456",
      role: "user",
    });
    expect(Object.hasOwn(bodies[1] ?? {}, "referralCode")).toBe(false);
    expect(bodies[2]).toEqual({
      email: "ada@example.com",
      otp: "123456",
      role: "user",
    });
    expect(Object.hasOwn(bodies[2] ?? {}, "referralCode")).toBe(false);
  });
});
