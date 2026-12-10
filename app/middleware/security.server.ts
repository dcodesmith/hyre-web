import { HTTP_STATUS } from "~/api/http-status";
import { parseSentryDsnOrigin } from "~/observability/sentry-shared";
import { resolveMarkdownCanonicalPath } from "~/seo/agent-discovery";
import { CONTENT_SIGNAL_VALUE } from "~/seo/robots";
import { formatServerTiming } from "./request-timing.server";

const REQUEST_ID_HEADER = "x-request-id";
const SAFE_REQUEST_ID = /^[A-Za-z0-9._:-]{8,128}$/;
const SAFE_DEPLOYMENT_VERSION = /^[A-Za-z0-9._:-]{1,128}$/;
const SAFE_DEPLOYMENT_COMMIT = /^(?:local|[0-9a-f]{40})$/i;

const MUTATION_METHODS = new Set(["DELETE", "PATCH", "POST", "PUT"]);
export const PRIVATE_PATH_PREFIXES = [
  "/account",
  "/admin",
  "/api",
  "/auth",
  "/bookings",
  "/chauffeur",
  "/debug",
  "/fleet-owner",
  "/logout",
  "/profile",
  "/referrals",
  "/verify",
] as const;

export type DeploymentEnvironment = "development" | "local" | "preview" | "production";

const DEVELOPMENT_R2_IMAGE_SOURCE = "https://pub-7f459f6039f54e9b896f12bc832985f5.r2.dev";
const PRODUCTION_R2_IMAGE_SOURCE = "https://assets.tripdly.com";
const ENVIRONMENTS_WITH_DEVELOPMENT_R2_IMAGES = new Set<DeploymentEnvironment>([
  "development",
  "local",
  "preview",
]);

function buildContentSecurityPolicy(
  imageSources: readonly string[],
  sentryOrigin?: string,
): string {
  const connectSources = ["'self'", "ws:", "wss:", "https://cloudflareinsights.com"];
  if (sentryOrigin) {
    connectSources.push(sentryOrigin);
  }

  return [
    "default-src 'self'",
    "base-uri 'self'",
    `connect-src ${connectSources.join(" ")}`,
    "font-src 'self' https://fonts.gstatic.com",
    "form-action 'self'",
    "frame-ancestors 'self'",
    `img-src ${imageSources.join(" ")}`,
    "object-src 'none'",
    "script-src 'self' 'unsafe-inline' https://static.cloudflareinsights.com",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  ].join("; ");
}

const DEFAULT_IMAGE_SOURCES = ["'self'", "data:", "blob:"] as const;
const DEVELOPMENT_IMAGE_SOURCES = [...DEFAULT_IMAGE_SOURCES, DEVELOPMENT_R2_IMAGE_SOURCE] as const;
const PRODUCTION_IMAGE_SOURCES = [...DEFAULT_IMAGE_SOURCES, PRODUCTION_R2_IMAGE_SOURCE] as const;

const DEFAULT_CONTENT_SECURITY_POLICY = buildContentSecurityPolicy(DEFAULT_IMAGE_SOURCES);
const DEVELOPMENT_CONTENT_SECURITY_POLICY = buildContentSecurityPolicy(DEVELOPMENT_IMAGE_SOURCES);
const PRODUCTION_CONTENT_SECURITY_POLICY = buildContentSecurityPolicy(PRODUCTION_IMAGE_SOURCES);

function contentSecurityPolicy(environment: DeploymentEnvironment, sentryOrigin?: string): string {
  if (ENVIRONMENTS_WITH_DEVELOPMENT_R2_IMAGES.has(environment)) {
    return sentryOrigin
      ? buildContentSecurityPolicy(DEVELOPMENT_IMAGE_SOURCES, sentryOrigin)
      : DEVELOPMENT_CONTENT_SECURITY_POLICY;
  }

  if (environment === "production") {
    return sentryOrigin
      ? buildContentSecurityPolicy(PRODUCTION_IMAGE_SOURCES, sentryOrigin)
      : PRODUCTION_CONTENT_SECURITY_POLICY;
  }

  return sentryOrigin
    ? buildContentSecurityPolicy(DEFAULT_IMAGE_SOURCES, sentryOrigin)
    : DEFAULT_CONTENT_SECURITY_POLICY;
}

export type PreparedRequest = {
  request: Request;
  requestId: string;
};

export function resolveRequestId(request: Request): string {
  return getOrCreateRequestId(request.headers.get(REQUEST_ID_HEADER));
}

export function prepareRequest(request: Request, existingRequestId?: string): PreparedRequest {
  const requestId = existingRequestId ?? resolveRequestId(request);
  const preparedRequest = new Request(request);

  preparedRequest.headers.set(REQUEST_ID_HEADER, requestId);

  return { request: preparedRequest, requestId };
}

export function validateMutationOrigin(request: Request, parsedUrl?: URL): Response | undefined {
  if (!MUTATION_METHODS.has(request.method.toUpperCase())) {
    return undefined;
  }

  const url = parsedUrl ?? new URL(request.url);
  const origin = request.headers.get("origin");
  const fetchSite = request.headers.get("sec-fetch-site");

  if (origin === url.origin && (!fetchSite || fetchSite === "same-origin")) {
    return undefined;
  }

  return Response.json(
    {
      type: "INVALID_REQUEST_ORIGIN",
      title: "Forbidden",
      status: HTTP_STATUS.FORBIDDEN,
      detail: "The request origin could not be verified.",
      instance: url.pathname,
    },
    { status: HTTP_STATUS.FORBIDDEN },
  );
}

export function isCameraAllowedPath(pathname: string): boolean {
  const normalized = normalizeDataPathname(pathname);
  return normalized === "/chauffeur/onboarding" || normalized === "/fleet-owner/onboarding";
}

export function applyResponsePolicy(
  request: Request,
  response: Response,
  options: {
    deploymentCommit?: string;
    deploymentVersion?: string;
    environment: DeploymentEnvironment;
    requestId: string;
    durationMs?: number;
    apiDurationMs?: number;
    apiCalls?: number;
    sentryDsn?: string;
    url?: URL;
  },
) {
  const headers = new Headers(response.headers);
  const url = options.url ?? new URL(request.url);
  const pathname = normalizeDataPathname(url.pathname);
  const isProduction = options.environment === "production";
  const isDeployedNonProduction =
    options.environment === "development" || options.environment === "preview";
  const isPrivatePath = PRIVATE_PATH_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
  const isDataRequest =
    url.pathname.endsWith(".data") ||
    url.searchParams.has("_routes") ||
    request.headers.get("sec-fetch-dest") === "empty";
  const allowsCamera = isCameraAllowedPath(url.pathname);
  const hasSensitiveState =
    Boolean(request.headers.get("cookie")) ||
    Boolean(request.headers.get("authorization")) ||
    headers.has("set-cookie") ||
    MUTATION_METHODS.has(request.method.toUpperCase()) ||
    isPrivatePath ||
    isDataRequest;

  headers.set(REQUEST_ID_HEADER, options.requestId);
  if (options.deploymentVersion && SAFE_DEPLOYMENT_VERSION.test(options.deploymentVersion)) {
    headers.set("X-App-Version", options.deploymentVersion);
  }
  if (options.deploymentCommit && SAFE_DEPLOYMENT_COMMIT.test(options.deploymentCommit)) {
    headers.set("X-Commit-SHA", options.deploymentCommit);
  }
  const sentryOrigin = parseSentryDsnOrigin(options.sentryDsn);
  headers.set("Content-Security-Policy", contentSecurityPolicy(options.environment, sentryOrigin));
  headers.set("Cross-Origin-Opener-Policy", "same-origin");
  headers.set("Cross-Origin-Resource-Policy", "same-origin");
  headers.set(
    "Permissions-Policy",
    `camera=${allowsCamera ? "(self)" : "()"}, geolocation=(), microphone=()`,
  );
  if (!headers.has("Referrer-Policy")) {
    headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  }
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("X-DNS-Prefetch-Control", "off");
  headers.set("X-Frame-Options", "SAMEORIGIN");
  headers.set("X-Permitted-Cross-Domain-Policies", "none");

  if (url.protocol === "https:") {
    headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  }

  if (!isProduction || isPrivatePath) {
    headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  } else {
    headers.delete("X-Robots-Tag");
    if (!hasSensitiveState) {
      headers.set("Content-Signal", CONTENT_SIGNAL_VALUE);
      if (!headers.has("Link")) {
        headers.set("Link", '</.well-known/api-catalog>; rel="api-catalog"');
      }
    }
  }

  if (
    request.method.toUpperCase() === "GET" &&
    !url.pathname.endsWith(".md") &&
    resolveMarkdownCanonicalPath(url.pathname) !== null
  ) {
    appendVaryHeader(headers, "Accept");
  }

  if (hasSensitiveState) {
    headers.set("Cache-Control", "private, no-store");
  } else if (isDeployedNonProduction) {
    // Non-production HTML must stay uncached so deployments are immediately visible.
    headers.set("Cache-Control", "no-store");
  } else if (!headers.has("cache-control")) {
    // Public caching is opt-in per route once its complete cache key is known.
    headers.set("Cache-Control", "no-store");
  }

  if (options.durationMs !== undefined) {
    headers.append(
      "Server-Timing",
      formatServerTiming({
        durationMs: options.durationMs,
        apiDurationMs: options.apiDurationMs,
        apiCalls: options.apiCalls,
      }),
    );
  }

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

function appendVaryHeader(headers: Headers, value: string) {
  const existing = headers.get("vary");
  if (!existing) {
    headers.set("Vary", value);
    return;
  }

  const normalizedTarget = value.toLowerCase();
  const entries = existing
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);
  if (entries.some((entry) => entry.toLowerCase() === normalizedTarget)) {
    return;
  }

  headers.set("Vary", [...entries, value].join(", "));
}

function getOrCreateRequestId(value: string | null) {
  if (value && SAFE_REQUEST_ID.test(value)) {
    return value;
  }

  return crypto.randomUUID();
}

function normalizeDataPathname(pathname: string) {
  if (pathname.endsWith("/_.data")) {
    return pathname.slice(0, -"/_.data".length) || "/";
  }

  if (pathname.endsWith(".data")) {
    return pathname.slice(0, -".data".length) || "/";
  }

  return pathname;
}
