import { withSentry } from "@sentry/cloudflare";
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
  resolveRequestId,
  validateMutationOrigin,
} from "../app/middleware/security.server";
import { buildCloudflareSentryOptions, readSentryDsn } from "../app/observability/sentry.server";
import {
  MARKDOWN_CONTENT_TYPE,
  prefersMarkdown,
  renderPublicPageMarkdown,
  resolvePublicApiOrigin,
} from "../app/seo/agent-discovery";
import { SITE_ORIGIN } from "../app/seo/metadata";

type ReactRouterRequestHandler = ReturnType<typeof createRequestHandler>;

const devRequestHandler = import.meta.env.DEV
  ? createRequestHandler(() => import("virtual:react-router/server-build"), import.meta.env.MODE)
  : undefined;

let prodRequestHandler: ReactRouterRequestHandler | undefined;
let prodRequestHandlerPromise: Promise<ReactRouterRequestHandler> | undefined;

function getRequestHandler(): ReactRouterRequestHandler | Promise<ReactRouterRequestHandler> {
  if (devRequestHandler) {
    return devRequestHandler;
  }

  if (prodRequestHandler) {
    return prodRequestHandler;
  }

  if (!prodRequestHandlerPromise) {
    prodRequestHandlerPromise = import("virtual:react-router/server-build").then(
      (serverBuild) => {
        const handler = createRequestHandler(serverBuild, import.meta.env.MODE);
        prodRequestHandler = handler;
        return handler;
      },
      (error) => {
        prodRequestHandlerPromise = undefined;
        throw error;
      },
    );
  }

  return prodRequestHandlerPromise;
}

const modulepreloadRewriter =
  typeof HTMLRewriter !== "undefined"
    ? new HTMLRewriter().on('head > link[rel="modulepreload"]', {
        element(element) {
          element.remove();
        },
      })
    : undefined;

function optimizeHtmlResponse(response: Response): Response {
  const contentType = response.headers.get("content-type") ?? "";
  if (!modulepreloadRewriter || !contentType.includes("text/html")) {
    return response;
  }

  return modulepreloadRewriter.transform(response);
}

function isCacheablePublicRequest(request: Request, url: URL, env: Env): boolean {
  if (
    env.APP_ENV !== "production" ||
    request.method.toUpperCase() !== "GET" ||
    request.headers.get("cookie") ||
    request.headers.get("authorization") ||
    request.headers.get("sec-fetch-dest") === "empty"
  ) {
    return false;
  }

  return !url.pathname.endsWith(".data") && !url.searchParams.has("_routes");
}

function isCacheablePublicResponse(response: Response): boolean {
  if (response.status !== 200 || response.headers.has("set-cookie")) {
    return false;
  }

  const cacheControl = response.headers.get("cache-control") ?? "";
  return cacheControl.includes("public") && cacheControl.includes("s-maxage=");
}

function buildEdgeCacheKey(url: URL, deploymentVersion: string, format: "html" | "md"): Request {
  const cacheUrl = new URL(url.href);
  cacheUrl.searchParams.set("__v", deploymentVersion);
  cacheUrl.searchParams.set("__fmt", format);
  return new Request(cacheUrl.toString(), { method: "GET" });
}

function maybeBuildMarkdownResponse(request: Request, url: URL, env: Env): Response | undefined {
  if (!prefersMarkdown(request)) {
    return undefined;
  }

  const origin = env.APP_ENV === "production" ? SITE_ORIGIN : env.APP_ORIGIN || SITE_ORIGIN;
  const markdown = renderPublicPageMarkdown(
    url.pathname,
    origin,
    resolvePublicApiOrigin(env.API_ORIGIN),
  );
  if (!markdown) {
    return undefined;
  }

  return new Response(markdown, {
    headers: {
      "Content-Type": MARKDOWN_CONTENT_TYPE,
      "Cache-Control": "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400",
      Vary: "Accept",
    },
  });
}

export default withSentry((env) => buildCloudflareSentryOptions(env), {
  async fetch(request, env, ctx) {
    const startedAt = performance.now();
    const requestUrl = new URL(request.url);
    const requestId = resolveRequestId(request);
    const traceId = extractTraceId(request.headers.get("traceparent"));
    const pathname = sanitizePathForLog(requestUrl.pathname);

    const wantsMarkdown = prefersMarkdown(request);
    const cache =
      typeof caches !== "undefined"
        ? (caches as CacheStorage & { readonly default?: Cache }).default
        : undefined;
    const canUseEdgeCache = Boolean(cache && isCacheablePublicRequest(request, requestUrl, env));
    const cacheKey = canUseEdgeCache
      ? buildEdgeCacheKey(requestUrl, env.DEPLOYMENT_VERSION, wantsMarkdown ? "md" : "html")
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
            method: request.method,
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

    const { request: preparedRequest } = prepareRequest(request, requestId);
    const slotId = beginRequestTiming(preparedRequest);

    try {
      const originError = validateMutationOrigin(preparedRequest, requestUrl);
      const markdownResponse =
        originError === undefined
          ? maybeBuildMarkdownResponse(preparedRequest, requestUrl, env)
          : undefined;
      const response =
        originError ??
        markdownResponse ??
        optimizeHtmlResponse(await (await getRequestHandler())(preparedRequest));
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
        sentryDsn: readSentryDsn(env),
        url: requestUrl,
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
} satisfies ExportedHandler<Env>);
