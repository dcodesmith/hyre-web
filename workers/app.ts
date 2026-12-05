import { createRequestHandler } from "react-router";

import {
  beginRequestTiming,
  extractTraceId,
  finishRequestTiming,
  formatServerTiming,
  sanitizePathForLog,
} from "../app/middleware/request-timing.server";
import {
  applyResponsePolicy,
  prepareRequest,
  validateMutationOrigin,
} from "../app/middleware/security.server";

const requestHandler = createRequestHandler(
  () => import("virtual:react-router/server-build"),
  import.meta.env.MODE,
);

function optimizeHtmlResponse(response: Response): Response {
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("text/html") || typeof HTMLRewriter === "undefined") {
    return response;
  }

  return new HTMLRewriter()
    .on('head > link[rel="modulepreload"]', {
      element(element) {
        element.remove();
      },
    })
    .transform(response);
}

function isCacheablePublicRequest(request: Request, env: Env): boolean {
  if (
    env.APP_ENV !== "production" ||
    request.method.toUpperCase() !== "GET" ||
    request.headers.get("cookie") ||
    request.headers.get("authorization") ||
    request.headers.get("sec-fetch-dest") === "empty"
  ) {
    return false;
  }

  const url = new URL(request.url);
  return !url.pathname.endsWith(".data") && !url.searchParams.has("_routes");
}

function isCacheablePublicResponse(response: Response): boolean {
  if (response.status !== 200 || response.headers.has("set-cookie")) {
    return false;
  }

  const cacheControl = response.headers.get("cache-control") ?? "";
  return cacheControl.includes("public") && cacheControl.includes("s-maxage=");
}

function buildEdgeCacheKey(request: Request, deploymentVersion: string): Request {
  const url = new URL(request.url);
  url.searchParams.set("__v", deploymentVersion);
  return new Request(url.toString(), { method: "GET" });
}

export default {
  async fetch(request, env, ctx) {
    const startedAt = performance.now();
    const { request: preparedRequest, requestId } = prepareRequest(request);
    const slotId = beginRequestTiming(preparedRequest);
    const traceId = extractTraceId(preparedRequest.headers.get("traceparent"));
    const pathname = sanitizePathForLog(new URL(preparedRequest.url).pathname);

    try {
      const cache =
        typeof caches !== "undefined"
          ? (caches as CacheStorage & { readonly default?: Cache }).default
          : undefined;
      const canUseEdgeCache = Boolean(cache && isCacheablePublicRequest(preparedRequest, env));
      const cacheKey = canUseEdgeCache
        ? buildEdgeCacheKey(preparedRequest, env.DEPLOYMENT_VERSION)
        : undefined;

      if (cache && cacheKey) {
        const cachedResponse = await cache.match(cacheKey);
        if (cachedResponse) {
          const totalDurationMs = performance.now() - startedAt;
          const headers = new Headers(cachedResponse.headers);
          headers.set("x-request-id", requestId);
          headers.set(
            "Server-Timing",
            formatServerTiming({ durationMs: totalDurationMs, edgeCacheHit: true }),
          );

          console.info(
            JSON.stringify({
              event: "worker.request",
              requestId,
              ...(traceId ? { traceId } : {}),
              method: preparedRequest.method,
              pathname,
              status: cachedResponse.status,
              cache: "hit",
              durationMs: Math.round(totalDurationMs),
              apiDurationMs: 0,
              workerDurationMs: Math.round(totalDurationMs),
              apiCalls: 0,
            }),
          );

          return new Response(cachedResponse.body, {
            status: cachedResponse.status,
            statusText: cachedResponse.statusText,
            headers,
          });
        }
      }

      const originError = validateMutationOrigin(preparedRequest);
      const response = originError ?? optimizeHtmlResponse(await requestHandler(preparedRequest));
      const finishedAt = performance.now();
      const timingSummary = finishRequestTiming(slotId, finishedAt);
      const totalDurationMs = finishedAt - startedAt;

      const hardenedResponse = applyResponsePolicy(preparedRequest, response, {
        deploymentCommit: env.DEPLOYMENT_COMMIT,
        deploymentVersion: env.DEPLOYMENT_VERSION,
        environment: env.APP_ENV,
        requestId,
        durationMs: totalDurationMs,
        apiDurationMs: timingSummary.apiDurationMs,
        apiCalls: timingSummary.apiCalls,
      });

      if (cache && cacheKey && isCacheablePublicResponse(hardenedResponse)) {
        ctx.waitUntil(cache.put(cacheKey, hardenedResponse.clone()));
      }

      console.info(
        JSON.stringify({
          event: "worker.request",
          requestId,
          ...(traceId ? { traceId } : {}),
          method: preparedRequest.method,
          pathname,
          status: hardenedResponse.status,
          cache: "miss",
          durationMs: Math.round(totalDurationMs),
          apiDurationMs: Math.round(timingSummary.apiDurationMs),
          workerDurationMs: Math.round(Math.max(0, totalDurationMs - timingSummary.apiDurationMs)),
          apiCalls: timingSummary.apiCalls,
        }),
      );

      return hardenedResponse;
    } finally {
      finishRequestTiming(slotId);
    }
  },
} satisfies ExportedHandler<Env>;
