const SENTRY_DSN_HOSTNAME_RE = /^(?:[a-z0-9-]+\.)?ingest(?:\.[a-z]{2})?\.sentry\.io$|^sentry\.io$/i;
const SENTRY_DSN_PATHNAME_RE = /^\/\d+$/;
const UUID_SEGMENT = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CUID_SEGMENT = /^c[a-z0-9]{20,32}$/i;
const PUBLIC_REF_SEGMENT = /^[0-9a-f]{16}$/i;
const SLUG_WITH_PUBLIC_REF = /^[a-z0-9-]+--[0-9a-f]{16}$/i;
const NUMERIC_SEGMENT = /^\d+$/;
const SENSITIVE_HEADER_NAMES = new Set([
  "authorization",
  "cookie",
  "set-cookie",
  "x-api-key",
  "x-edge-client-secret",
]);

/** Redacts referral codes, car slugs, payment IDs, and dynamic identifier segments from request paths. */
export function sanitizePathForLog(rawPath: string): string {
  const pathname = rawPath.split("?", 1)[0] || "/";
  if (pathname === "/") {
    return "/";
  }

  const segments = pathname.split("/");
  const lastIndex = segments.length - 1;

  return segments
    .map((rawSegment, index) => {
      if (!rawSegment) {
        return "";
      }

      const isSingleFetchData =
        index === lastIndex &&
        rawSegment.endsWith(".data") &&
        rawSegment !== ".data" &&
        rawSegment !== "_.data";
      const segment = isSingleFetchData ? rawSegment.slice(0, -".data".length) : rawSegment;
      const suffix = isSingleFetchData ? ".data" : "";

      if (index === 2 && segments[1] === "r") {
        return `:code${suffix}`;
      }
      if (index === 2 && segments[1] === "cars") {
        return `:slug${suffix}`;
      }
      if (
        index === 4 &&
        segments[1] === "api" &&
        segments[2] === "payments" &&
        segments[3] === "status"
      ) {
        return `:id${suffix}`;
      }
      if (SLUG_WITH_PUBLIC_REF.test(segment)) {
        return `:slug${suffix}`;
      }
      if (
        UUID_SEGMENT.test(segment) ||
        PUBLIC_REF_SEGMENT.test(segment) ||
        CUID_SEGMENT.test(segment) ||
        NUMERIC_SEGMENT.test(segment)
      ) {
        return `:id${suffix}`;
      }
      return rawSegment;
    })
    .join("/");
}

/** Extracts the exact HTTPS origin from a valid Sentry DSN, or undefined when invalid. */
export function parseSentryDsnOrigin(dsn: string | undefined): string | undefined {
  const trimmed = dsn?.trim();
  if (!trimmed) {
    return undefined;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return undefined;
  }

  if (
    parsed.protocol !== "https:" ||
    !parsed.username ||
    !SENTRY_DSN_PATHNAME_RE.test(parsed.pathname) ||
    !SENTRY_DSN_HOSTNAME_RE.test(parsed.hostname)
  ) {
    return undefined;
  }

  return parsed.origin;
}

/** Returns true when a Sentry DSN is a valid HTTPS Sentry ingest URL. */
export function isValidSentryDsn(dsn: string | undefined): dsn is string {
  return parseSentryDsnOrigin(dsn) !== undefined;
}

/** Strips query parameters, URL fragments, and dynamic path segments from an absolute or relative URL string. */
export function sanitizeUrlWithoutQuery(rawUrl: string | undefined): string | undefined {
  if (typeof rawUrl !== "string") {
    return undefined;
  }

  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return undefined;
  }

  try {
    const parsed = new URL(trimmed);
    parsed.search = "";
    parsed.hash = "";
    parsed.pathname = sanitizePathForLog(parsed.pathname);
    return parsed.toString();
  } catch {
    return sanitizePathForLog(trimmed.split(/[?#]/, 1)[0] || "/");
  }
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export type PublicSentryConfig = {
  dsn: string;
  environment: string;
  release: string;
};

/** Scrubs PII fields, query strings, cookies, bodies, and sensitive headers from Sentry events. */
export function sanitizeSentryEvent<T extends object>(event: T): T | null {
  try {
    const sanitized: Record<string, unknown> = { ...(event as Record<string, unknown>) };
    delete sanitized.user;
    delete sanitized.breadcrumbs;

    if (isPlainRecord(sanitized.request)) {
      const request = { ...sanitized.request };
      delete request.cookies;
      delete request.data;
      delete request.query_string;

      if (typeof request.url === "string") {
        const cleanUrl = sanitizeUrlWithoutQuery(request.url);
        if (cleanUrl) {
          request.url = cleanUrl;
        } else {
          delete request.url;
        }
      }

      if (isPlainRecord(request.headers)) {
        const cleanHeaders: Record<string, unknown> = {};
        for (const [key, value] of Object.entries(request.headers)) {
          if (!SENSITIVE_HEADER_NAMES.has(key.toLowerCase())) {
            cleanHeaders[key] = value;
          }
        }
        request.headers = cleanHeaders;
      }

      sanitized.request = request;
    }

    return sanitized as T;
  } catch {
    return null;
  }
}
