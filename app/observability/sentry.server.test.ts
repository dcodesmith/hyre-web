import { describe, expect, it, vi } from "vitest";

const { captureException, isInitialized, setContext, setTag, withScope } = vi.hoisted(() => ({
  captureException: vi.fn(),
  isInitialized: vi.fn(() => true),
  setContext: vi.fn(),
  setTag: vi.fn(),
  withScope: vi.fn(
    (callback: (scope: { setContext: typeof setContext; setTag: typeof setTag }) => void) => {
      callback({ setContext, setTag });
    },
  ),
}));

vi.mock("cloudflare:workers", () => ({
  env: {
    APP_ENV: "production",
    DEPLOYMENT_VERSION: "v1.2.3",
    GRAFANA_TRACES_BASE_URL: "https://gallantcricket1373.grafana.net",
    SENTRY_DSN: "https://publicKey@o123456.ingest.sentry.io/987654",
  },
}));

vi.mock("@sentry/cloudflare", () => ({
  captureException,
  isInitialized,
  withScope,
}));

import {
  buildCloudflareSentryOptions,
  buildGrafanaTraceUrl,
  captureServerException,
  getPublicSentryConfig,
  getPublicSentryConfigFromWorkerEnv,
  readGrafanaTracesBaseUrl,
  readSentryDsn,
} from "./sentry.server";

describe("sentry.server", () => {
  it("reads and validates SENTRY_DSN without exposing server secrets", () => {
    expect(readSentryDsn({ SENTRY_DSN: "  https://key@o1.ingest.sentry.io/2  " })).toBe(
      "https://key@o1.ingest.sentry.io/2",
    );
    expect(readSentryDsn({ SENTRY_DSN: "   " })).toBeUndefined();
    expect(readSentryDsn(undefined)).toBeUndefined();

    expect(
      getPublicSentryConfig({
        APP_ENV: "production",
        DEPLOYMENT_VERSION: "v1.0.0",
        SENTRY_DSN: "https://key@o1.ingest.sentry.io/2",
        WEB_SESSION_SECRET: "super-secret",
      }),
    ).toEqual({
      dsn: "https://key@o1.ingest.sentry.io/2",
      environment: "production",
      release: "v1.0.0",
    });

    expect(
      getPublicSentryConfig({
        APP_ENV: "production",
        SENTRY_DSN: "https://key@evil.example.com/2",
      }),
    ).toBeNull();

    expect(getPublicSentryConfigFromWorkerEnv()).toEqual({
      dsn: "https://publicKey@o123456.ingest.sentry.io/987654",
      environment: "production",
      release: "v1.2.3",
    });
  });

  it("builds errors-only, PII-hardened Cloudflare Sentry options", () => {
    const enabled = buildCloudflareSentryOptions({
      APP_ENV: "production",
      DEPLOYMENT_VERSION: "v1.0.0",
      SENTRY_DSN: "https://key@o1.ingest.sentry.io/2",
    } as unknown as Env);

    expect(enabled).toMatchObject({
      dsn: "https://key@o1.ingest.sentry.io/2",
      enabled: true,
      environment: "production",
      release: "v1.0.0",
      tracesSampleRate: 0,
      maxBreadcrumbs: 0,
      sendClientReports: false,
      dataCollection: {
        userInfo: false,
        cookies: false,
        httpHeaders: { request: false, response: false },
        httpBodies: [],
        urlQueryParams: false,
      },
    });

    const disabled = buildCloudflareSentryOptions({
      APP_ENV: "development",
      DEPLOYMENT_VERSION: "local",
    } as unknown as Env);

    expect(disabled.enabled).toBe(false);
    expect(disabled.dsn).toBeUndefined();

    const streamedHtml = new Response(new ReadableStream(), {
      headers: { "content-type": "text/html; charset=utf-8" },
    });
    const bufferedHtml = new Response("<html></html>", {
      headers: { "content-type": "text/html; charset=utf-8", "content-length": "13" },
    });
    const jsonResponse = new Response(new ReadableStream(), {
      headers: { "content-type": "application/json" },
    });
    const emptyResponse = new Response(null, { status: 204 });

    expect(enabled.isStreamingResponse?.(streamedHtml, new Request("https://tripdly.com/"))).toBe(
      true,
    );
    expect(
      enabled.isStreamingResponse?.(bufferedHtml, new Request("https://tripdly.com/")),
    ).toBeUndefined();
    expect(
      enabled.isStreamingResponse?.(jsonResponse, new Request("https://tripdly.com/")),
    ).toBeUndefined();
    expect(enabled.isStreamingResponse?.(emptyResponse, new Request("https://tripdly.com/"))).toBe(
      false,
    );
  });

  it("redacts sensitive path segments in http.pathname tag", () => {
    for (const [rawPath, expectedPath] of [
      ["/r/MYCODE", "/r/:code"],
      ["/bookings/550e8400-e29b-41d4-a716-446655440000", "/bookings/:id"],
      ["/api/payments/status/pay_123", "/api/payments/status/:id"],
    ] as const) {
      captureException.mockClear();
      setTag.mockClear();

      captureServerException(new Error("Boom"), {
        request: new Request(`https://tripdly.com${rawPath}`),
        event: "react-router.request-error",
      });

      expect(setTag).toHaveBeenCalledWith("http.pathname", expectedPath);
    }
  });

  it("skips aborted requests and 4xx route responses while capturing 5xx errors with safe tags", () => {
    captureException.mockClear();
    setTag.mockClear();

    const controller = new AbortController();
    controller.abort();
    captureServerException(new Error("aborted"), {
      request: new Request("https://tripdly.com/search", { signal: controller.signal }),
      event: "react-router.request-error",
    });
    expect(captureException).not.toHaveBeenCalled();

    captureServerException(
      { status: 404, statusText: "Not Found", internal: false, data: null },
      {
        request: new Request("https://tripdly.com/missing"),
        event: "react-router.request-error",
      },
    );
    expect(captureException).not.toHaveBeenCalled();

    const serverRouteErr = {
      status: 500,
      statusText: "Internal Server Error",
      internal: true,
      data: null,
    };
    captureServerException(serverRouteErr, {
      request: new Request("https://tripdly.com/broken"),
      event: "react-router.request-error",
    });
    expect(captureException).toHaveBeenCalledWith(serverRouteErr);
    captureException.mockClear();
    setTag.mockClear();

    const err = new Error("Boom");
    captureServerException(err, {
      request: new Request("https://tripdly.com/bookings/guest?token=secret", { method: "POST" }),
      event: "react-router.request-error",
      requestId: "req-abc",
      traceId: "4bf92f3577b34da6a3ce929d0e0e4736",
    });

    expect(captureException).toHaveBeenCalledWith(err);
    expect(setTag).toHaveBeenCalledWith("error.source", "worker");
    expect(setTag).toHaveBeenCalledWith("error.event", "react-router.request-error");
    expect(setTag).toHaveBeenCalledWith("http.method", "POST");
    expect(setTag).toHaveBeenCalledWith("http.pathname", "/bookings/guest");
    expect(setTag).toHaveBeenCalledWith("request.id", "req-abc");
    expect(setTag).toHaveBeenCalledWith("otel.trace_id", "4bf92f3577b34da6a3ce929d0e0e4736");
    expect(setContext).toHaveBeenCalledWith("grafana", {
      "View trace": expect.stringContaining("https://gallantcricket1373.grafana.net/explore?"),
    });
  });

  it("validates GRAFANA_TRACES_BASE_URL and builds HTTPS Tempo explore URLs", () => {
    expect(
      readGrafanaTracesBaseUrl({
        GRAFANA_TRACES_BASE_URL: "https://gallantcricket1373.grafana.net/explore",
      }),
    ).toBe("https://gallantcricket1373.grafana.net");
    expect(
      readGrafanaTracesBaseUrl({
        GRAFANA_TRACES_BASE_URL: "http://gallantcricket1373.grafana.net",
      }),
    ).toBeUndefined();

    const url = buildGrafanaTraceUrl(
      "4bf92f3577b34da6a3ce929d0e0e4736",
      "https://gallantcricket1373.grafana.net",
      1_700_000_000_000,
    );
    expect(url).toBeDefined();
    const parsed = new URL(url ?? "");
    expect(parsed.origin).toBe("https://gallantcricket1373.grafana.net");
    expect(parsed.pathname).toBe("/explore");
    expect(JSON.parse(parsed.searchParams.get("panes") ?? "")).toMatchObject({
      trc: {
        datasource: "grafanacloud-traces",
        queries: [{ query: "4bf92f3577b34da6a3ce929d0e0e4736", queryType: "traceql" }],
      },
    });
    expect(buildGrafanaTraceUrl("not-a-trace", "https://gallantcricket1373.grafana.net")).toBe(
      undefined,
    );
  });
});
