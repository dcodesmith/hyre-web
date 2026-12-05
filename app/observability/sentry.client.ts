import * as Sentry from "@sentry/react-router";

import type { ClientErrorContext, QueuedClientError } from "./sentry-bootstrap.client";
import { type PublicSentryConfig, sanitizeSentryEvent } from "./sentry-shared";

export function captureLoadedClientError(error: unknown, context?: ClientErrorContext): void {
  if (!Sentry.isInitialized()) {
    return;
  }

  Sentry.withScope((scope) => {
    if (context?.source) {
      scope.setTag("error.source", context.source);
    }

    if (context?.mechanism) {
      Sentry.captureException(error, { mechanism: context.mechanism });
      return;
    }

    Sentry.captureException(error);
  });
}

export function initSentryClient(
  config: PublicSentryConfig,
  queuedErrors: QueuedClientError[],
): void {
  if (!Sentry.isInitialized()) {
    Sentry.init({
      dsn: config.dsn,
      environment: config.environment,
      release: config.release,
      tracesSampleRate: 0,
      replaysSessionSampleRate: 0,
      replaysOnErrorSampleRate: 0,
      maxBreadcrumbs: 0,
      sendClientReports: false,
      integrations: (defaults) =>
        defaults.filter((integration) => integration.name !== "BrowserSession"),
      dataCollection: {
        userInfo: false,
        cookies: false,
        httpHeaders: { request: false, response: false },
        httpBodies: [],
        urlQueryParams: false,
      },
      beforeSend: (event) => sanitizeSentryEvent(event),
    });
  }

  for (const item of queuedErrors) {
    captureLoadedClientError(item.error, item.context);
  }
}
