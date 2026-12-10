import { describe, expect, it } from "vitest";

import { HTTP_STATUS } from "~/api/http-status";
import {
  applyResponsePolicy,
  type DeploymentEnvironment,
  prepareRequest,
  resolveRequestId,
  validateMutationOrigin,
} from "./security.server";

describe("prepareRequest", () => {
  it("preserves a safe incoming request ID", () => {
    const request = new Request("https://hyre.example/", {
      headers: { "x-request-id": "request-123" },
    });
    expect(resolveRequestId(request)).toBe("request-123");

    const prepared = prepareRequest(request);

    expect(prepared.requestId).toBe("request-123");
    expect(prepared.request.headers.get("x-request-id")).toBe("request-123");
  });

  it("reuses a pre-resolved request ID without generating a second UUID", () => {
    const request = new Request("https://hyre.example/");
    const requestId = resolveRequestId(request);
    const prepared = prepareRequest(request, requestId);

    expect(prepared.requestId).toBe(requestId);
    expect(prepared.request.headers.get("x-request-id")).toBe(requestId);
  });

  it("replaces missing or unsafe request IDs", () => {
    const missing = prepareRequest(new Request("https://hyre.example/"));
    const unsafe = prepareRequest(
      new Request("https://hyre.example/", {
        headers: { "x-request-id": "short" },
      }),
    );

    expect(missing.requestId).toMatch(/^[0-9a-f-]{36}$/);
    expect(unsafe.requestId).toMatch(/^[0-9a-f-]{36}$/);
    expect(unsafe.requestId).not.toBe("short");
  });
});

describe("validateMutationOrigin", () => {
  it("allows safe methods without origin headers", () => {
    expect(validateMutationOrigin(new Request("https://hyre.example/"))).toBeUndefined();
  });

  it("allows same-origin browser mutations", () => {
    const response = validateMutationOrigin(
      new Request("https://hyre.example/bookings", {
        method: "POST",
        headers: {
          origin: "https://hyre.example",
          "sec-fetch-site": "same-origin",
        },
      }),
    );

    expect(response).toBeUndefined();
  });

  it("rejects cross-origin and unverifiable mutations", async () => {
    const crossOrigin = validateMutationOrigin(
      new Request("https://hyre.example/bookings", {
        method: "POST",
        headers: {
          origin: "https://attacker.example",
          "sec-fetch-site": "cross-site",
        },
      }),
    );
    const missingOrigin = validateMutationOrigin(
      new Request("https://hyre.example/bookings", {
        method: "POST",
      }),
    );

    expect(crossOrigin?.status).toBe(HTTP_STATUS.FORBIDDEN);
    expect(await crossOrigin?.json()).toMatchObject({
      type: "INVALID_REQUEST_ORIGIN",
      status: HTTP_STATUS.FORBIDDEN,
      instance: "/bookings",
    });
    expect(missingOrigin?.status).toBe(HTTP_STATUS.FORBIDDEN);
  });
});

describe("applyResponsePolicy", () => {
  it("allows the camera only on the chauffeur and fleet-owner onboarding routes", () => {
    const permissionsPolicy = (path: string) =>
      applyResponsePolicy(new Request(`https://hyre.example${path}`), new Response(null), {
        environment: "production",
        requestId: "request-123",
      }).headers.get("permissions-policy");

    expect(permissionsPolicy("/chauffeur/onboarding")).toBe(
      "camera=(self), geolocation=(), microphone=()",
    );
    expect(permissionsPolicy("/chauffeur/onboarding.data")).toBe(
      "camera=(self), geolocation=(), microphone=()",
    );
    expect(permissionsPolicy("/fleet-owner/onboarding")).toBe(
      "camera=(self), geolocation=(), microphone=()",
    );
    expect(permissionsPolicy("/fleet-owner/onboarding.data")).toBe(
      "camera=(self), geolocation=(), microphone=()",
    );
    expect(permissionsPolicy("/")).toBe("camera=(), geolocation=(), microphone=()");
    expect(permissionsPolicy("/admin/interventions")).toBe(
      "camera=(), geolocation=(), microphone=()",
    );
    expect(permissionsPolicy("/chauffeur/onboarding/extra")).toBe(
      "camera=(), geolocation=(), microphone=()",
    );
    expect(permissionsPolicy("/fleet-owner/onboarding/extra")).toBe(
      "camera=(), geolocation=(), microphone=()",
    );
    expect(permissionsPolicy("/chauffeur/onboarding.data.data")).toBe(
      "camera=(), geolocation=(), microphone=()",
    );
    expect(permissionsPolicy("/fleet-owner/onboarding.data.data")).toBe(
      "camera=(), geolocation=(), microphone=()",
    );
  });

  it("adds security, request ID, timing, and preview noindex headers", () => {
    const response = applyResponsePolicy(
      new Request("https://preview.example/"),
      new Response("<html></html>", {
        headers: { "content-type": "text/html" },
      }),
      {
        deploymentCommit: "a".repeat(40),
        deploymentVersion: "pr-57-aaaaaaa",
        environment: "preview",
        requestId: "request-123",
        durationMs: 12.34,
      },
    );

    expect(response.headers.get("x-request-id")).toBe("request-123");
    expect(response.headers.get("x-app-version")).toBe("pr-57-aaaaaaa");
    expect(response.headers.get("x-commit-sha")).toBe("a".repeat(40));
    expect(response.headers.get("content-security-policy")).toContain("default-src 'self'");
    expect(response.headers.get("content-security-policy")).toContain(
      "https://static.cloudflareinsights.com",
    );
    expect(response.headers.get("content-security-policy")).toContain(
      "https://cloudflareinsights.com",
    );
    expect(response.headers.get("content-security-policy")).toContain(
      "img-src 'self' data: blob: https://pub-7f459f6039f54e9b896f12bc832985f5.r2.dev",
    );
    expect(response.headers.get("content-security-policy")).not.toContain("amazonaws.com");
    expect(response.headers.get("strict-transport-security")).toContain("max-age=31536000");
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(response.headers.get("x-robots-tag")).toBe("noindex, nofollow, noarchive");
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("server-timing")).toBe("app;dur=12.3");
  });

  it("emits split API and total app Server-Timing entries when upstream calls ran", () => {
    const response = applyResponsePolicy(
      new Request("https://development.example/search"),
      new Response("<html></html>", {
        headers: { "content-type": "text/html" },
      }),
      {
        environment: "development",
        requestId: "request-123",
        durationMs: 185.6,
        apiDurationMs: 142.3,
        apiCalls: 2,
      },
    );

    expect(response.headers.get("server-timing")).toBe(
      'api;dur=142.3;desc="2 calls", app;dur=185.6',
    );
  });

  it("allows each environment's exact R2 image host in img-src", () => {
    const developmentR2Host = "https://pub-7f459f6039f54e9b896f12bc832985f5.r2.dev";
    const productionR2Host = "https://assets.tripdly.com";
    const developmentImgSrc = `img-src 'self' data: blob: ${developmentR2Host}`;
    const policyCsp = (environment: DeploymentEnvironment) =>
      applyResponsePolicy(new Request("https://hyre.example/"), new Response(null), {
        environment,
        requestId: "request-123",
      }).headers.get("content-security-policy") ?? "";
    const imgSrcSources = (csp: string) => {
      const imgSrc = csp.split("; ").find((directive) => directive.startsWith("img-src "));

      expect(imgSrc).toEqual(expect.stringMatching(/^img-src /));
      return imgSrc ? imgSrc.slice("img-src ".length).split(" ") : [];
    };

    for (const environment of ["local", "development", "preview"] as const) {
      const csp = policyCsp(environment);
      const sources = imgSrcSources(csp);

      expect(csp).toContain(developmentImgSrc);
      expect(csp).not.toContain("amazonaws.com");
      expect(sources).toContain(developmentR2Host);
      expect(sources).not.toContain(productionR2Host);
      expect(sources).not.toContain("https:");
      expect(sources).not.toContain("*.r2.dev");
      expect(csp).not.toContain("*.r2.dev");
    }

    const productionCsp = policyCsp("production");
    const productionSources = imgSrcSources(productionCsp);

    expect(productionSources).toEqual(["'self'", "data:", "blob:", productionR2Host]);
    expect(productionCsp).not.toContain("amazonaws.com");
    expect(productionCsp).not.toContain(developmentR2Host);
    expect(productionCsp).not.toContain("*.r2.dev");

    const unknownEnvironmentCsp = policyCsp("staging" as DeploymentEnvironment);

    expect(unknownEnvironmentCsp).not.toContain("amazonaws.com");
    expect(unknownEnvironmentCsp).not.toContain(developmentR2Host);
    expect(unknownEnvironmentCsp).not.toContain(productionR2Host);
    expect(imgSrcSources(unknownEnvironmentCsp)).toEqual(["'self'", "data:", "blob:"]);
  });

  it("omits unsafe deployment metadata headers", () => {
    const response = applyResponsePolicy(
      new Request("https://preview.example/"),
      new Response("<html></html>"),
      {
        deploymentCommit: "not-a-commit",
        deploymentVersion: "unsafe\nversion",
        environment: "preview",
        requestId: "request-123",
      },
    );

    expect(response.headers.get("x-app-version")).toBeNull();
    expect(response.headers.get("x-commit-sha")).toBeNull();
  });

  it("overrides public cache headers on preview", () => {
    const response = applyResponsePolicy(
      new Request("https://preview.example/"),
      new Response("<html></html>", {
        headers: { "cache-control": "public, max-age=300" },
      }),
      {
        environment: "preview",
        requestId: "request-123",
      },
    );

    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("x-robots-tag")).toBe("noindex, nofollow, noarchive");
  });

  it("prevents caching and indexing the development deployment", () => {
    const response = applyResponsePolicy(
      new Request("https://development.example/"),
      new Response("<html></html>", {
        headers: { "cache-control": "public, max-age=300" },
      }),
      {
        environment: "development",
        requestId: "request-123",
      },
    );

    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("x-robots-tag")).toBe("noindex, nofollow, noarchive");
  });

  it("keeps opt-in public cache headers in local", () => {
    const response = applyResponsePolicy(
      new Request("http://localhost:5173/about"),
      new Response("<html></html>", {
        headers: { "cache-control": "public, max-age=300" },
      }),
      {
        environment: "local",
        requestId: "request-123",
      },
    );

    expect(response.headers.get("cache-control")).toBe("public, max-age=300");
  });

  it("keeps public production pages indexable", () => {
    const response = applyResponsePolicy(
      new Request("https://hyre.example/about"),
      new Response(null, {
        headers: { "cache-control": "public, max-age=60" },
      }),
      {
        environment: "production",
        requestId: "request-123",
      },
    );

    expect(response.headers.get("x-robots-tag")).toBeNull();
    expect(response.headers.get("content-signal")).toBe("ai-train=no, search=yes, ai-input=yes");
    expect(response.headers.get("link")).toBe('</.well-known/api-catalog>; rel="api-catalog"');
    expect(response.headers.get("cache-control")).toBe("public, max-age=60");
  });

  it("prevents caching and indexing private or cookie-bearing responses", () => {
    const privateResponse = applyResponsePolicy(
      new Request("https://hyre.example/bookings"),
      new Response(null),
      {
        environment: "production",
        requestId: "request-123",
      },
    );
    const cookieResponse = applyResponsePolicy(
      new Request("https://hyre.example/", {
        headers: { cookie: "session=secret" },
      }),
      new Response(null, {
        headers: { "cache-control": "public, max-age=300" },
      }),
      {
        environment: "production",
        requestId: "request-456",
      },
    );

    expect(privateResponse.headers.get("x-robots-tag")).toBe("noindex, nofollow, noarchive");
    expect(privateResponse.headers.get("cache-control")).toBe("private, no-store");
    expect(privateResponse.headers.get("content-signal")).toBeNull();
    expect(cookieResponse.headers.get("cache-control")).toBe("private, no-store");
    expect(cookieResponse.headers.get("content-signal")).toBeNull();
  });

  it("appends Vary: Accept on negotiated public HTML routes without overwriting existing Vary", () => {
    const publicFaq = applyResponsePolicy(
      new Request("https://hyre.example/faq"),
      new Response(null, {
        headers: {
          "cache-control": "public, s-maxage=86400",
          vary: "Accept-Encoding",
        },
      }),
      {
        environment: "production",
        requestId: "request-789",
      },
    );
    const nonNegotiated = applyResponsePolicy(
      new Request("https://hyre.example/cars/lexus--0123456789abcdef"),
      new Response(null, {
        headers: { "cache-control": "public, s-maxage=60" },
      }),
      {
        environment: "production",
        requestId: "request-790",
      },
    );

    expect(publicFaq.headers.get("vary")).toBe("Accept-Encoding, Accept");
    expect(publicFaq.headers.get("content-signal")).toBe("ai-train=no, search=yes, ai-input=yes");
    expect(nonNegotiated.headers.get("vary")).toBeNull();
  });

  it("recognizes React Router data URLs for private routes", () => {
    const response = applyResponsePolicy(
      new Request("https://hyre.example/bookings.data"),
      new Response(null, {
        headers: { "cache-control": "public, max-age=300" },
      }),
      {
        environment: "production",
        requestId: "request-123",
      },
    );

    expect(response.headers.get("x-robots-tag")).toBe("noindex, nofollow, noarchive");
    expect(response.headers.get("cache-control")).toBe("private, no-store");
  });

  it("prevents caching authorization-bearing requests", () => {
    const response = applyResponsePolicy(
      new Request("https://hyre.example/", {
        headers: { authorization: "Bearer secret" },
      }),
      new Response(null, {
        headers: { "cache-control": "public, max-age=300" },
      }),
      {
        environment: "production",
        requestId: "request-123",
      },
    );

    expect(response.headers.get("cache-control")).toBe("private, no-store");
  });

  it("does not emit HSTS over local HTTP", () => {
    const response = applyResponsePolicy(
      new Request("http://localhost:5173/"),
      new Response(null),
      {
        environment: "local",
        requestId: "request-123",
      },
    );

    expect(response.headers.get("strict-transport-security")).toBeNull();
  });

  it("preserves a stricter route-level referrer policy", () => {
    const response = applyResponsePolicy(
      new Request("https://hyre.example/bookings/guest?token=secret"),
      new Response(null, {
        headers: { "referrer-policy": "no-referrer" },
      }),
      {
        environment: "production",
        requestId: "request-123",
      },
    );

    expect(response.headers.get("referrer-policy")).toBe("no-referrer");
  });

  it("allows only the exact Sentry ingest origin in connect-src when a valid DSN is configured", () => {
    const connectSrc = (sentryDsn?: string) => {
      const csp =
        applyResponsePolicy(new Request("https://hyre.example/"), new Response(null), {
          environment: "production",
          requestId: "request-123",
          sentryDsn,
        }).headers.get("content-security-policy") ?? "";
      return csp.split("; ").find((directive) => directive.startsWith("connect-src ")) ?? "";
    };

    expect(connectSrc("https://publicKey@o123456.ingest.sentry.io/987654")).toBe(
      "connect-src 'self' ws: wss: https://cloudflareinsights.com https://o123456.ingest.sentry.io",
    );
    expect(connectSrc("https://publicKey@o42.ingest.de.sentry.io/123")).toBe(
      "connect-src 'self' ws: wss: https://cloudflareinsights.com https://o42.ingest.de.sentry.io",
    );
    expect(connectSrc("https://publicKey@evil.example.com/123")).toBe(
      "connect-src 'self' ws: wss: https://cloudflareinsights.com",
    );
    expect(connectSrc(undefined)).toBe(
      "connect-src 'self' ws: wss: https://cloudflareinsights.com",
    );
    expect(connectSrc("https://publicKey@o123456.ingest.sentry.io/987654")).not.toContain(
      "*.sentry.io",
    );
  });
});
