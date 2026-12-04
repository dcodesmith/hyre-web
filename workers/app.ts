import { createRequestHandler } from "react-router";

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
        const headers = new Headers(cachedResponse.headers);
        headers.set("x-request-id", requestId);
        headers.set(
          "Server-Timing",
          `app;dur=${Math.max(0, performance.now() - startedAt).toFixed(1)};desc="edge-cache"`,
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

    const hardenedResponse = applyResponsePolicy(preparedRequest, response, {
      deploymentCommit: env.DEPLOYMENT_COMMIT,
      deploymentVersion: env.DEPLOYMENT_VERSION,
      environment: env.APP_ENV,
      requestId,
      durationMs: performance.now() - startedAt,
    });

    if (cache && cacheKey && isCacheablePublicResponse(hardenedResponse)) {
      ctx.waitUntil(cache.put(cacheKey, hardenedResponse.clone()));
    }

    console.info(
      JSON.stringify({
        event: "worker.request",
        requestId,
        method: preparedRequest.method,
        status: hardenedResponse.status,
        durationMs: Math.round(performance.now() - startedAt),
      }),
    );

    return hardenedResponse;
  },
} satisfies ExportedHandler<Env>;
