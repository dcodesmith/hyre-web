import { afterEach, describe, expect, it, vi } from "vitest";

const SENTRY_META_CONTENT = JSON.stringify({
  dsn: "https://public@o123.ingest.us.sentry.io/456",
  environment: "production",
  release: "v1.0.0",
});

type Listener = (event: unknown) => void;

function createDomEnvironment() {
  const listeners = new Map<string, Set<Listener>>();

  const addEventListener = vi.fn((type: string, listener: Listener) => {
    const bucket = listeners.get(type) ?? new Set<Listener>();
    bucket.add(listener);
    listeners.set(type, bucket);
  });

  const removeEventListener = vi.fn((type: string, listener: Listener) => {
    listeners.get(type)?.delete(listener);
  });

  const dispatch = (type: string, event: unknown) => {
    for (const listener of [...(listeners.get(type) ?? [])]) {
      listener(event);
    }
  };

  vi.stubGlobal("document", {
    readyState: "complete",
    querySelector: vi.fn((selector: string) =>
      selector === 'meta[name="tripdly-sentry"]'
        ? { getAttribute: (name: string) => (name === "content" ? SENTRY_META_CONTENT : null) }
        : null,
    ),
  });

  vi.stubGlobal("window", {
    addEventListener,
    removeEventListener,
    setTimeout: vi.fn(() => 1),
    clearTimeout: vi.fn(),
  });

  return { addEventListener, removeEventListener, dispatch };
}

afterEach(() => {
  vi.doUnmock("./sentry.client");
  vi.doUnmock("@sentry/react-router");
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.resetModules();
});

describe("sentry-bootstrap.client", () => {
  it("queues pre-init global errors with unhandled mechanism and removes listeners once SDK loads", async () => {
    const dom = createDomEnvironment();
    const initSentryClient = vi.fn();
    const captureLoadedClientError = vi.fn();

    vi.doMock("./sentry.client", () => ({
      initSentryClient,
      captureLoadedClientError,
    }));

    const bootstrap = await import("./sentry-bootstrap.client");
    bootstrap.installEarlyClientErrorCapture();

    const preInitError = new Error("early window failure");
    const preInitRejection = new Error("early unhandled rejection");
    dom.dispatch("error", { error: preInitError, message: preInitError.message });
    dom.dispatch("unhandledrejection", { reason: preInitRejection });

    expect(initSentryClient).not.toHaveBeenCalled();

    await vi.waitFor(() => {
      expect(initSentryClient).toHaveBeenCalledTimes(1);
    });

    expect(initSentryClient).toHaveBeenCalledWith(
      {
        dsn: "https://public@o123.ingest.us.sentry.io/456",
        environment: "production",
        release: "v1.0.0",
      },
      [
        {
          error: preInitError,
          context: {
            source: "window-error",
            mechanism: {
              handled: false,
              type: "auto.browser.global_handlers.onerror",
            },
          },
        },
        {
          error: preInitRejection,
          context: {
            source: "unhandled-rejection",
            mechanism: {
              handled: false,
              type: "auto.browser.global_handlers.onunhandledrejection",
            },
          },
        },
      ],
    );

    expect(dom.removeEventListener).toHaveBeenCalledWith("error", expect.any(Function));
    expect(dom.removeEventListener).toHaveBeenCalledWith(
      "unhandledrejection",
      expect.any(Function),
    );

    // Post-init global events must not trigger duplicate manual capture alongside GlobalHandlers.
    dom.dispatch("unhandledrejection", { reason: "network unavailable" });
    dom.dispatch("error", { error: new Error("late error") });
    expect(captureLoadedClientError).not.toHaveBeenCalled();

    // Explicit React error reporting still uses captureLoadedClientError post-init.
    const reactBoundaryError = new Error("render boom");
    bootstrap.reportClientError(reactBoundaryError, { source: "root-error-boundary" });
    expect(captureLoadedClientError).toHaveBeenCalledTimes(1);
    expect(captureLoadedClientError).toHaveBeenCalledWith(reactBoundaryError, {
      source: "root-error-boundary",
    });
  });

  it("preserves queued errors and listeners when initSentryClient throws and retries on subsequent error", async () => {
    const dom = createDomEnvironment();
    let shouldThrow = true;
    const initSentryClient = vi.fn(() => {
      if (shouldThrow) {
        throw new Error("init failed");
      }
    });
    const captureLoadedClientError = vi.fn();

    vi.doMock("./sentry.client", () => ({
      initSentryClient,
      captureLoadedClientError,
    }));

    const bootstrap = await import("./sentry-bootstrap.client");
    bootstrap.installEarlyClientErrorCapture();

    const firstError = new Error("first error");
    dom.dispatch("error", { error: firstError, message: firstError.message });

    await vi.waitFor(() => {
      expect(initSentryClient).toHaveBeenCalledTimes(1);
    });

    expect(dom.removeEventListener).not.toHaveBeenCalled();

    shouldThrow = false;
    const secondRejection = new Error("second rejection");
    dom.dispatch("unhandledrejection", { reason: secondRejection });

    await vi.waitFor(() => {
      expect(initSentryClient).toHaveBeenCalledTimes(2);
    });

    expect(initSentryClient).toHaveBeenLastCalledWith(
      {
        dsn: "https://public@o123.ingest.us.sentry.io/456",
        environment: "production",
        release: "v1.0.0",
      },
      [
        {
          error: firstError,
          context: {
            source: "window-error",
            mechanism: {
              handled: false,
              type: "auto.browser.global_handlers.onerror",
            },
          },
        },
        {
          error: secondRejection,
          context: {
            source: "unhandled-rejection",
            mechanism: {
              handled: false,
              type: "auto.browser.global_handlers.onunhandledrejection",
            },
          },
        },
      ],
    );
    expect(dom.removeEventListener).toHaveBeenCalledWith("error", expect.any(Function));
    expect(dom.removeEventListener).toHaveBeenCalledWith(
      "unhandledrejection",
      expect.any(Function),
    );
  });

  it("logs queued React errors to console once when chunk load fails or queue overflows", async () => {
    createDomEnvironment();
    const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    vi.doMock("./sentry.client", () => {
      throw new Error("chunk load failed");
    });

    const bootstrap = await import("./sentry-bootstrap.client");

    const caughtError = new Error("caught render boom");
    bootstrap.reportClientError(caughtError, {
      source: "react-caught",
      componentStack: "\n  at App",
    });

    const alreadyLoggedError = new Error("already logged in dev");
    bootstrap.reportClientError(alreadyLoggedError, {
      source: "react-router-client",
      loggedLocally: true,
    });

    await vi.waitFor(() => {
      expect(consoleErrorSpy).toHaveBeenCalledTimes(1);
    });
    expect(consoleErrorSpy).toHaveBeenCalledWith(caughtError, "\n  at App");

    // Fill the remaining queue slots up to MAX_QUEUED_ERRORS (20) and trigger a failed retry.
    const fillerErrors: Error[] = [];
    for (let i = 0; i < 18; i += 1) {
      const filler = new Error(`queued-${i}`);
      fillerErrors.push(filler);
      bootstrap.reportClientError(filler, { source: "react-caught" });
    }

    await vi.waitFor(() => {
      expect(consoleErrorSpy).toHaveBeenCalledTimes(19);
    });
    // Original caughtError must not be logged a second time on retry.
    expect(consoleErrorSpy.mock.calls.filter((call) => call[0] === caughtError)).toHaveLength(1);

    // 21st error overflows MAX_QUEUED_ERRORS and still logs to console immediately.
    const overflowError = new Error("overflow render error");
    bootstrap.reportClientError(overflowError, {
      source: "root-error-boundary",
    });

    expect(consoleErrorSpy).toHaveBeenCalledWith(overflowError);
  });
});

describe("sentry.client captureLoadedClientError", () => {
  it("forwards mechanism hint for unhandled errors and leaves handled errors unset", async () => {
    const captureException = vi.fn();
    const setTag = vi.fn();

    vi.doMock("@sentry/react-router", () => ({
      isInitialized: () => true,
      withScope: (callback: (scope: { setTag: typeof setTag }) => void) => callback({ setTag }),
      captureException,
      init: vi.fn(),
    }));

    const { captureLoadedClientError } = await import("./sentry.client");

    const unhandledError = new Error("unhandled rejection");
    captureLoadedClientError(unhandledError, {
      source: "unhandled-rejection",
      mechanism: {
        handled: false,
        type: "auto.browser.global_handlers.onunhandledrejection",
      },
    });

    expect(setTag).toHaveBeenCalledWith("error.source", "unhandled-rejection");
    expect(captureException).toHaveBeenCalledWith(unhandledError, {
      mechanism: {
        handled: false,
        type: "auto.browser.global_handlers.onunhandledrejection",
      },
    });

    const caughtError = new Error("caught boundary error");
    captureLoadedClientError(caughtError, { source: "react-caught" });

    expect(setTag).toHaveBeenCalledWith("error.source", "react-caught");
    expect(captureException).toHaveBeenLastCalledWith(caughtError);
  });
});
