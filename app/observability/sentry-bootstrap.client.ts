import { isValidSentryDsn, type PublicSentryConfig } from "./sentry-shared";

export type ClientErrorMechanism = {
  handled: boolean;
  type?: string;
};

export type ClientErrorContext = {
  source: string;
  mechanism?: ClientErrorMechanism;
  componentStack?: string;
  loggedLocally?: boolean;
};

export type QueuedClientError = {
  error: unknown;
  context?: ClientErrorContext;
};

const MAX_QUEUED_ERRORS = 20;
const SENTRY_META_NAME = "tripdly-sentry";

const queuedErrors: QueuedClientError[] = [];
const loggedFallbackErrors = new WeakSet<QueuedClientError>();
let earlyListenersInstalled = false;
let loadScheduled = false;
let loadPromise: Promise<void> | null = null;
let loadedCaptureFn: ((error: unknown, context?: ClientErrorContext) => void) | null = null;
let windowErrorListener: ((event: ErrorEvent) => void) | null = null;
let unhandledRejectionListener: ((event: PromiseRejectionEvent) => void) | null = null;

export function readClientSentryConfig(): PublicSentryConfig | null {
  if (typeof document === "undefined") {
    return null;
  }

  const meta = document.querySelector(`meta[name="${SENTRY_META_NAME}"]`);
  const content = meta?.getAttribute("content");
  if (!content) {
    return null;
  }

  try {
    const parsed: unknown = JSON.parse(content);
    if (typeof parsed !== "object" || parsed === null) {
      return null;
    }

    const record = parsed as Record<string, unknown>;
    const dsn = typeof record.dsn === "string" ? record.dsn.trim() : "";
    const environment =
      typeof record.environment === "string" && record.environment.trim()
        ? record.environment.trim()
        : "development";
    const release =
      typeof record.release === "string" && record.release.trim() ? record.release.trim() : "local";

    if (!isValidSentryDsn(dsn)) {
      return null;
    }

    return { dsn, environment, release };
  } catch {
    return null;
  }
}

function removeEarlyGlobalListeners(): void {
  if (typeof window === "undefined") {
    return;
  }

  if (windowErrorListener) {
    window.removeEventListener("error", windowErrorListener);
    windowErrorListener = null;
  }

  if (unhandledRejectionListener) {
    window.removeEventListener("unhandledrejection", unhandledRejectionListener);
    unhandledRejectionListener = null;
  }
}

function logFallbackClientError(item: QueuedClientError): void {
  if (
    item.context?.loggedLocally ||
    item.context?.source === "window-error" ||
    item.context?.source === "unhandled-rejection" ||
    loggedFallbackErrors.has(item)
  ) {
    return;
  }

  loggedFallbackErrors.add(item);

  if (item.context?.componentStack) {
    console.error(item.error, item.context.componentStack);
  } else {
    console.error(item.error);
  }
}

function loadSentryClient(): Promise<void> {
  if (loadPromise) {
    return loadPromise;
  }

  const config = readClientSentryConfig();
  if (!config) {
    return Promise.resolve();
  }

  loadPromise = import("./sentry.client")
    .then((mod) => {
      const pending = [...queuedErrors];
      mod.initSentryClient(config, pending);
      queuedErrors.splice(0, pending.length);
      loadedCaptureFn = mod.captureLoadedClientError;
      removeEarlyGlobalListeners();
    })
    .catch(() => {
      loadPromise = null;
      for (const item of queuedErrors) {
        logFallbackClientError(item);
      }
    });

  return loadPromise;
}

export function reportClientError(error: unknown, context?: ClientErrorContext): void {
  if (loadedCaptureFn) {
    loadedCaptureFn(error, context);
    return;
  }

  const config = readClientSentryConfig();
  if (!config) {
    return;
  }

  if (queuedErrors.length < MAX_QUEUED_ERRORS) {
    queuedErrors.push({ error, context });
  } else {
    logFallbackClientError({ error, context });
  }

  void loadSentryClient();
}

export function installEarlyClientErrorCapture(): void {
  if (earlyListenersInstalled || loadedCaptureFn || typeof window === "undefined") {
    return;
  }

  if (!readClientSentryConfig()) {
    return;
  }

  earlyListenersInstalled = true;

  windowErrorListener = (event) => {
    if (loadedCaptureFn) {
      return;
    }

    reportClientError(event.error ?? new Error(event.message || "Unhandled window error"), {
      source: "window-error",
      mechanism: {
        handled: false,
        type: "auto.browser.global_handlers.onerror",
      },
    });
  };

  unhandledRejectionListener = (event) => {
    if (loadedCaptureFn) {
      return;
    }

    reportClientError(event.reason, {
      source: "unhandled-rejection",
      mechanism: {
        handled: false,
        type: "auto.browser.global_handlers.onunhandledrejection",
      },
    });
  };

  window.addEventListener("error", windowErrorListener);
  window.addEventListener("unhandledrejection", unhandledRejectionListener);
}

export function scheduleSentryClientLoad(): void {
  if (loadScheduled || typeof window === "undefined" || typeof document === "undefined") {
    return;
  }

  if (!readClientSentryConfig()) {
    return;
  }

  loadScheduled = true;

  let timerId: number | undefined;

  const triggerLoad = () => {
    window.removeEventListener("pointerdown", triggerLoad);
    window.removeEventListener("keydown", triggerLoad);
    if (timerId !== undefined) {
      window.clearTimeout(timerId);
      timerId = undefined;
    }
    void loadSentryClient();
  };

  window.addEventListener("pointerdown", triggerLoad, { once: true, passive: true });
  window.addEventListener("keydown", triggerLoad, { once: true, passive: true });

  const scheduleFallbackTimer = () => {
    timerId = window.setTimeout(triggerLoad, 8_000);
  };

  if (document.readyState === "complete") {
    scheduleFallbackTimer();
  } else {
    window.addEventListener("load", scheduleFallbackTimer, { once: true });
  }
}
