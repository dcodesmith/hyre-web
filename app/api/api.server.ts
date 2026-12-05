import type { z } from "zod";
import {
  beginApiTiming,
  extractTraceId,
  logUpstreamApiCall,
} from "~/middleware/request-timing.server";
import { HTTP_STATUS } from "./http-status";
import { normalizeProblemDetails, type ProblemDetails } from "./problem-details";

const DEFAULT_TIMEOUT_MS = 10_000;
const MAX_TRACESTATE_LENGTH = 512;
const SAFE_TRACESTATE_PATTERN = /^[\x20-\x7e]+$/;

export type ApiRequestErrorKind = "aborted" | "contract" | "http" | "network" | "timeout";

export class ApiRequestError extends Error {
  readonly name = "ApiRequestError";

  constructor(
    readonly kind: ApiRequestErrorKind,
    readonly status: number,
    readonly problem: ProblemDetails,
    readonly headers = new Headers(),
    cause?: unknown,
  ) {
    super(problem.detail, { cause });
  }
}

export function idempotencyKeyForRetry(error: unknown, currentKey: string) {
  if (
    error instanceof ApiRequestError &&
    (error.kind === "network" || error.kind === "timeout" || error.headers.has("Retry-After"))
  ) {
    return currentKey;
  }

  return crypto.randomUUID();
}

export type ApiResponse<T> = {
  data: T;
  status: number;
  headers: Headers;
};

export type ApiClientOptions = {
  apiOrigin: string;
  defaultTimeoutMs?: number;
  fetchImpl?: typeof fetch;
};

type ApiFetchOptions = {
  path: string;
  method?: "DELETE" | "GET" | "PATCH" | "POST" | "PUT";
  request?: Request;
  headers?: HeadersInit;
  formData?: FormData;
  json?: unknown;
  timeoutMs?: number;
  forwardCookie?: boolean;
  forwardOrigin?: boolean;
};

export type ApiRequestOptions<TSchema extends z.ZodType> = ApiFetchOptions & {
  schema: TSchema;
};

export function createApiClient({
  apiOrigin,
  defaultTimeoutMs = DEFAULT_TIMEOUT_MS,
  fetchImpl = fetch,
}: ApiClientOptions) {
  const origin = normalizeApiOrigin(apiOrigin);

  async function send(options: ApiFetchOptions, readBody: boolean, deferSuccessLog = false) {
    const url = buildApiUrl(origin, options.path);
    const hasFormDataBody = options.formData !== undefined;
    const hasJsonBody = options.json !== undefined;
    const hasRequestBody = hasFormDataBody || hasJsonBody;
    const method = options.method ?? (hasRequestBody ? "POST" : "GET");

    if (hasFormDataBody && hasJsonBody) {
      throw new TypeError("API requests cannot include both JSON and multipart bodies");
    }

    if (hasRequestBody && (method === "GET" || method === "DELETE")) {
      throw new TypeError(`${method} requests cannot include a body`);
    }

    const timeoutMs = options.timeoutMs ?? defaultTimeoutMs;
    const headers = buildHeaders(options, hasJsonBody);
    const requestBody = hasJsonBody ? JSON.stringify(options.json) : options.formData;
    const abort = createAbortContext(options.request?.signal, timeoutMs);
    const startedAt = performance.now();
    const finishApiTiming = beginApiTiming(options.request, startedAt);

    let response: Response;
    let responseBody: unknown;
    let keepAbortAlive = false;
    let logStatus: number | undefined;
    let logOutcome: "ok" | ApiRequestErrorKind = "ok";
    let durationMs = 0;

    try {
      response = await fetchImpl(url, {
        method,
        headers,
        body: requestBody,
        signal: abort.signal,
        redirect: "manual",
      });
      logStatus = response.status;
      if (readBody || !response.ok) {
        responseBody = await readResponseBody(response);
      } else {
        keepAbortAlive = true;
      }
      if (!response.ok) {
        logOutcome = "http";
      }
    } catch (cause) {
      const error = classifyFetchError(
        abort.didTimeout(),
        Boolean(options.request?.signal.aborted),
        options.path,
        cause,
      );
      logStatus = error.status;
      logOutcome = error.kind;
      throw error;
    } finally {
      const finishedAt = performance.now();
      durationMs = finishedAt - startedAt;
      finishApiTiming(finishedAt);
      if (!deferSuccessLog || logOutcome !== "ok") {
        logUpstreamApiCall({
          request: options.request,
          method,
          path: options.path,
          status: logStatus,
          outcome: logOutcome,
          durationMs,
          isServerError: logStatus !== undefined && logStatus >= HTTP_STATUS.INTERNAL_SERVER_ERROR,
        });
      }
      if (!keepAbortAlive) {
        abort.cleanup();
      }
    }

    if (!response.ok) {
      const title = response.statusText || "Upstream request failed";
      const problem = normalizeProblemDetails(responseBody, {
        status: response.status,
        title,
        detail: title,
        instance: options.path,
      });

      throw new ApiRequestError("http", response.status, problem, new Headers(response.headers));
    }

    return { response, responseBody, cleanup: abort.cleanup, durationMs, method };
  }

  return {
    async request<TSchema extends z.ZodType>(
      options: ApiRequestOptions<TSchema>,
    ): Promise<ApiResponse<z.output<TSchema>>> {
      const { response, responseBody, durationMs, method } = await send(options, true, true);
      const responseHeaders = new Headers(response.headers);

      const parsed = await options.schema.safeParseAsync(responseBody);

      if (!parsed.success) {
        logUpstreamApiCall({
          request: options.request,
          method,
          path: options.path,
          status: HTTP_STATUS.BAD_GATEWAY,
          outcome: "contract",
          durationMs,
          isServerError: true,
        });
        throw new ApiRequestError(
          "contract",
          HTTP_STATUS.BAD_GATEWAY,
          {
            type: "UPSTREAM_INVALID_RESPONSE",
            title: "Invalid upstream response",
            status: HTTP_STATUS.BAD_GATEWAY,
            detail: "The upstream API returned an unexpected response shape.",
            instance: options.path,
            details: {
              issues: parsed.error.issues.map((issue) => ({
                code: issue.code,
                path: issue.path.map(String).join("."),
                message: issue.message,
              })),
            },
          },
          responseHeaders,
        );
      }

      logUpstreamApiCall({
        request: options.request,
        method,
        path: options.path,
        status: response.status,
        outcome: "ok",
        durationMs,
      });

      return {
        data: parsed.data,
        status: response.status,
        headers: responseHeaders,
      };
    },
    async requestRaw(options: ApiFetchOptions) {
      const { response, cleanup } = await send(options, false);
      return manageResponseBody(response, cleanup);
    },
  };
}

function manageResponseBody(response: Response, cleanup: () => void) {
  if (!response.body) {
    cleanup();
    return response;
  }

  const reader = response.body.getReader();
  let settled = false;
  const settle = () => {
    if (!settled) {
      settled = true;
      cleanup();
    }
  };

  const body = new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const { done, value } = await reader.read();
        if (done) {
          settle();
          controller.close();
          return;
        }
        controller.enqueue(value);
      } catch (cause) {
        settle();
        controller.error(cause);
      }
    },
    async cancel(reason) {
      try {
        await reader.cancel(reason);
      } finally {
        settle();
      }
    },
  });

  return new Response(body, {
    status: response.status,
    statusText: response.statusText,
    headers: response.headers,
  });
}

function normalizeApiOrigin(value: string) {
  if (value.trim() === "") {
    throw new TypeError("API_ORIGIN is required");
  }

  let url: URL;

  try {
    url = new URL(value);
  } catch {
    throw new TypeError("API_ORIGIN must be a valid absolute URL");
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new TypeError("API_ORIGIN must use http or https");
  }

  if (url.username || url.password || url.pathname !== "/" || url.search || url.hash) {
    throw new TypeError("API_ORIGIN must not include credentials, path, query, or hash");
  }

  return url.origin;
}

function buildApiUrl(origin: string, path: string) {
  if (!path.startsWith("/") || path.startsWith("//")) {
    throw new TypeError("API paths must be root-relative");
  }

  const url = new URL(path, origin);

  if (url.origin !== origin || url.hash) {
    throw new TypeError("API paths must stay within API_ORIGIN");
  }

  return url;
}

function buildHeaders(options: ApiFetchOptions, hasJsonBody: boolean) {
  const headers = new Headers(options.headers);
  if (!headers.has("Accept")) {
    headers.set("Accept", "application/json");
  }

  if (hasJsonBody) {
    headers.set("Content-Type", "application/json");
  } else {
    headers.delete("Content-Type");
  }

  const incomingHeaders = options.request?.headers;

  if (!incomingHeaders) {
    return headers;
  }

  copyHeader(incomingHeaders, headers, "x-request-id");

  const traceparent = incomingHeaders.get("traceparent")?.trim();
  if (traceparent && extractTraceId(traceparent)) {
    headers.set("traceparent", traceparent.toLowerCase());
    const tracestate = incomingHeaders.get("tracestate")?.trim();
    if (
      tracestate &&
      tracestate.length <= MAX_TRACESTATE_LENGTH &&
      SAFE_TRACESTATE_PATTERN.test(tracestate)
    ) {
      headers.set("tracestate", tracestate);
    }
  }

  if (options.forwardCookie) {
    copyHeader(incomingHeaders, headers, "cookie");
  }

  if (options.forwardOrigin) {
    copyHeader(incomingHeaders, headers, "origin");
  }

  const clientIp = incomingHeaders.get("cf-connecting-ip");

  if (clientIp) {
    headers.set("cf-connecting-ip", clientIp);
    headers.set("x-forwarded-for", clientIp);
  }

  copyHeader(incomingHeaders, headers, "user-agent");
  copyHeader(incomingHeaders, headers, "cf-ipcountry");

  const edgeSecret = edgeClientSecret();
  if (clientIp && edgeSecret) {
    headers.set("x-hyre-edge", edgeSecret);
  }

  return headers;
}

let edgeClientSecretValue: string | undefined;

export function setEdgeClientSecret(value: string | undefined) {
  edgeClientSecretValue = value && value.length > 0 ? value : undefined;
}

function edgeClientSecret() {
  return edgeClientSecretValue;
}

function copyHeader(source: Headers, destination: Headers, name: string) {
  const value = source.get(name);

  if (value) {
    destination.set(name, value);
  }
}

function createAbortContext(requestSignal: AbortSignal | undefined, timeoutMs: number) {
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
    throw new RangeError("API timeout must be a positive finite number");
  }

  const controller = new AbortController();
  let timedOut = false;

  const forwardAbort = () => {
    controller.abort(requestSignal?.reason);
  };

  if (requestSignal?.aborted) {
    forwardAbort();
  } else {
    requestSignal?.addEventListener("abort", forwardAbort, { once: true });
  }

  const timeout = setTimeout(() => {
    timedOut = true;
    controller.abort(new DOMException("Upstream API timeout", "TimeoutError"));
  }, timeoutMs);

  return {
    signal: controller.signal,
    didTimeout: () => timedOut && !requestSignal?.aborted,
    cleanup() {
      clearTimeout(timeout);
      requestSignal?.removeEventListener("abort", forwardAbort);
    },
  };
}

async function readResponseBody(response: Response): Promise<unknown> {
  const text = await response.text();

  if (!text) {
    return undefined;
  }

  const contentType = response.headers.get("content-type")?.toLowerCase() ?? "";
  const isJson = contentType.includes("application/json") || contentType.includes("+json");

  if (!isJson) {
    return text;
  }

  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function classifyFetchError(
  didTimeout: boolean,
  isAborted: boolean,
  instance: string,
  cause: unknown,
) {
  if (didTimeout) {
    return localApiError(
      "timeout",
      HTTP_STATUS.GATEWAY_TIMEOUT,
      "UPSTREAM_TIMEOUT",
      "Upstream API timeout",
      "The upstream API response did not complete before the request timed out.",
      instance,
      cause,
    );
  }

  if (isAborted) {
    return localApiError(
      "aborted",
      HTTP_STATUS.CLIENT_CLOSED_REQUEST,
      "REQUEST_ABORTED",
      "Request aborted",
      "The request was cancelled before the upstream API responded.",
      instance,
      cause,
    );
  }

  return localApiError(
    "network",
    HTTP_STATUS.SERVICE_UNAVAILABLE,
    "UPSTREAM_UNAVAILABLE",
    "Upstream API unavailable",
    "The upstream API response could not be completed.",
    instance,
    cause,
  );
}

function localApiError(
  kind: ApiRequestErrorKind,
  status: number,
  type: string,
  title: string,
  detail: string,
  instance: string,
  cause: unknown,
) {
  return new ApiRequestError(
    kind,
    status,
    {
      type,
      title,
      status,
      detail,
      instance,
    },
    undefined,
    cause,
  );
}
