import { StrictMode, startTransition } from "react";
import { hydrateRoot } from "react-dom/client";
import type {
  ClientInstrumentation,
  InstrumentationClientRouterResult,
  InstrumentationHandlerResult,
} from "react-router";
import { isRouteErrorResponse } from "react-router";
import { HydratedRouter } from "react-router/dom";

import { HTTP_STATUS } from "~/api/http-status";
import {
  type ClientErrorContext,
  installEarlyClientErrorCapture,
  readClientSentryConfig,
  reportClientError,
  scheduleSentryClientLoad,
} from "~/observability/sentry-bootstrap.client";

function reportEntryError(
  error: unknown,
  context: ClientErrorContext,
  componentStack?: string | null,
): void {
  const loggedLocally = import.meta.env.DEV || !readClientSentryConfig();
  if (loggedLocally) {
    if (componentStack) {
      console.error(error, componentStack);
    } else {
      console.error(error);
    }
  }

  reportClientError(error, {
    ...context,
    ...(componentStack ? { componentStack } : {}),
    ...(loggedLocally ? { loggedLocally: true } : {}),
  });
}

const performanceInstrumentation: ClientInstrumentation = {
  router({ instrument }) {
    instrument({
      navigate: (callNavigate) => measureRouterOperation("navigation", callNavigate),
      fetch: (callFetch) => measureRouterOperation("fetcher", callFetch),
    });
  },
  route({ instrument, id }) {
    instrument({
      loader: (callLoader, { pattern }) => measureRouteOperation("loader", id, pattern, callLoader),
      action: (callAction, { pattern }) => measureRouteOperation("action", id, pattern, callAction),
      middleware: (callMiddleware, { pattern }) =>
        measureRouteOperation("middleware", id, pattern, callMiddleware),
    });
  },
};

installEarlyClientErrorCapture();

startTransition(() => {
  hydrateRoot(
    document,
    <StrictMode>
      <HydratedRouter
        instrumentations={[performanceInstrumentation]}
        onError={(error, info) => {
          if (isRouteErrorResponse(error) && error.status < HTTP_STATUS.INTERNAL_SERVER_ERROR) {
            return;
          }

          reportEntryError(
            error,
            { source: "react-router-client" },
            info.errorInfo?.componentStack,
          );
        }}
      />
    </StrictMode>,
    {
      onUncaughtError(error, errorInfo) {
        reportEntryError(
          error,
          {
            source: "react-uncaught",
            mechanism: {
              handled: false,
              type: "react.uncaught",
            },
          },
          errorInfo.componentStack,
        );
      },
      onCaughtError(error, errorInfo) {
        if (isRouteErrorResponse(error) && error.status < HTTP_STATUS.INTERNAL_SERVER_ERROR) {
          return;
        }

        reportEntryError(error, { source: "react-caught" }, errorInfo.componentStack);
      },
    },
  );
});

scheduleSentryClientLoad();

async function measureRouterOperation(
  operation: "fetcher" | "navigation",
  call: () => Promise<InstrumentationClientRouterResult>,
) {
  const startedAt = performance.now();
  const result = await call();
  const pattern = result.meta?.pattern ?? "unknown";

  performance.measure(`react-router.${operation}:${pattern}`, {
    start: startedAt,
    duration: performance.now() - startedAt,
  });
}

async function measureRouteOperation(
  operation: "action" | "loader" | "middleware",
  routeId: string,
  pattern: string,
  call: () => Promise<InstrumentationHandlerResult>,
) {
  const startedAt = performance.now();

  await call();
  performance.measure(`react-router.${operation}:${routeId}:${pattern}`, {
    start: startedAt,
    duration: performance.now() - startedAt,
  });
}
