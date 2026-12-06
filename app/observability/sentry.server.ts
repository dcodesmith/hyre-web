import { env as workerEnv } from "cloudflare:workers";
import type { CloudflareOptions } from "@sentry/cloudflare";
import * as Sentry from "@sentry/cloudflare";
import { isRouteErrorResponse } from "react-router";

import {
  isValidSentryDsn,
  type PublicSentryConfig,
  sanitizePathForLog,
  sanitizeSentryEvent,
} from "./sentry-shared";

export type ServerErrorEventName = "react-router.request-error" | "react-router.stream-error";

export function readGrafanaTracesBaseUrl(envObject: unknown): string | undefined {
  if (
    typeof envObject !== "object" ||
    envObject === null ||
    !("GRAFANA_TRACES_BASE_URL" in envObject)
  ) {
    return undefined;
  }

  const raw = (envObject as { GRAFANA_TRACES_BASE_URL?: unknown }).GRAFANA_TRACES_BASE_URL;
  if (typeof raw !== "string") {
    return undefined;
  }

  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === "https:" ? parsed.origin : undefined;
  } catch {
    return undefined;
  }
}

export function buildGrafanaTraceUrl(
  traceId: string,
  baseUrl: string | undefined,
  occurredAtMs: number = Date.now(),
): string | undefined {
  if (!baseUrl || !/^[0-9a-f]{32}$/i.test(traceId) || /^0{32}$/.test(traceId)) {
    return undefined;
  }

  try {
    const origin = new URL(baseUrl);
    if (origin.protocol !== "https:") {
      return undefined;
    }

    const datasource = { uid: "grafanacloud-traces", type: "tempo" };
    const panes = JSON.stringify({
      trc: {
        datasource: datasource.uid,
        queries: [{ datasource, query: traceId.toLowerCase(), queryType: "traceql", refId: "A" }],
        range: {
          from: String(occurredAtMs - 60 * 60 * 1000),
          to: String(occurredAtMs + 15 * 60 * 1000),
        },
      },
    });
    const url = new URL("/explore", origin.origin);
    url.searchParams.set("panes", panes);
    url.searchParams.set("schemaVersion", "1");
    url.searchParams.set("orgId", "1");
    return url.toString();
  } catch {
    return undefined;
  }
}

export function readSentryDsn(envObject: unknown): string | undefined {
  if (typeof envObject !== "object" || envObject === null || !("SENTRY_DSN" in envObject)) {
    return undefined;
  }

  const raw = (envObject as { SENTRY_DSN?: unknown }).SENTRY_DSN;
  if (typeof raw !== "string") {
    return undefined;
  }

  const trimmed = raw.trim();
  return trimmed || undefined;
}

export function getPublicSentryConfig(envObject: unknown): PublicSentryConfig | null {
  const dsn = readSentryDsn(envObject);
  if (!isValidSentryDsn(dsn)) {
    return null;
  }

  const record =
    typeof envObject === "object" && envObject !== null
      ? (envObject as { APP_ENV?: unknown; DEPLOYMENT_VERSION?: unknown })
      : {};

  return {
    dsn,
    environment:
      typeof record.APP_ENV === "string" && record.APP_ENV.trim()
        ? record.APP_ENV.trim()
        : "development",
    release:
      typeof record.DEPLOYMENT_VERSION === "string" && record.DEPLOYMENT_VERSION.trim()
        ? record.DEPLOYMENT_VERSION.trim()
        : "local",
  };
}

export function getPublicSentryConfigFromWorkerEnv(): PublicSentryConfig | null {
  return getPublicSentryConfig(workerEnv);
}

export function buildCloudflareSentryOptions(envObject: Env): CloudflareOptions {
  const dsn = readSentryDsn(envObject);
  const valid = isValidSentryDsn(dsn);

  return {
    dsn: valid ? dsn : undefined,
    enabled: valid,
    environment: envObject.APP_ENV || "development",
    release: envObject.DEPLOYMENT_VERSION || "local",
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
    isStreamingResponse: (response) => {
      if (!response.body) {
        return false;
      }

      const contentType = response.headers.get("content-type") ?? "";
      if (/^text\/html\b/i.test(contentType) && !response.headers.has("content-length")) {
        return true;
      }

      return undefined;
    },
    beforeSend: (event) => sanitizeSentryEvent(event),
  };
}

function safePathname(rawUrl: string): string {
  try {
    return sanitizePathForLog(new URL(rawUrl).pathname);
  } catch {
    return "/";
  }
}

export function captureServerException(
  error: unknown,
  context: {
    request: Request;
    event: ServerErrorEventName;
    requestId?: string;
    traceId?: string;
  },
): void {
  if (context.request.signal.aborted) {
    return;
  }

  if (isRouteErrorResponse(error) && error.status < 500) {
    return;
  }

  if (!Sentry.isInitialized()) {
    return;
  }

  Sentry.withScope((scope) => {
    scope.setTag("error.source", "worker");
    scope.setTag("error.event", context.event);
    scope.setTag("http.method", context.request.method);
    scope.setTag("http.pathname", safePathname(context.request.url));

    if (context.requestId) {
      scope.setTag("request.id", context.requestId);
    }
    if (context.traceId) {
      scope.setTag("otel.trace_id", context.traceId);
      const grafanaUrl = buildGrafanaTraceUrl(context.traceId, readGrafanaTracesBaseUrl(workerEnv));
      if (grafanaUrl) {
        scope.setContext("grafana", { "View trace": grafanaUrl });
      }
    }

    Sentry.captureException(error);
  });
}
