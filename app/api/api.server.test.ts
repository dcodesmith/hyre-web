import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { beginRequestTiming, finishRequestTiming } from "~/middleware/request-timing.server";
import {
  ApiRequestError,
  createApiClient,
  idempotencyKeyForRetry,
  setEdgeClientSecret,
} from "./api.server";
import { carCategoriesResponseSchema } from "./cars/schema";
import { HTTP_STATUS, type HttpStatus } from "./http-status";
import { toPublicProblemDetails } from "./problem-details";

const okSchema = z.object({ ok: z.boolean() });

describe("createApiClient", () => {
  afterEach(() => {
    setEdgeClientSecret(undefined);
  });

  it("uses root-relative URLs and forwards tracing headers", async () => {
    let capturedUrl = "";
    let capturedInit: RequestInit | undefined;
    const fetchImpl: typeof fetch = async (input, init) => {
      capturedUrl = String(input);
      capturedInit = init;
      return jsonResponse({ ok: true }, HTTP_STATUS.OK, {
        "cache-control": "public, max-age=300",
      });
    };
    const incoming = new Request("https://hyre.example/", {
      headers: {
        cookie: "session=secret",
        origin: "https://hyre.example",
        traceparent: "00-4BF92F3577B34DA6A3CE929D0E0E4736-00F067AA0BA902B7-01",
        tracestate: "vendor=1",
        baggage: "userId=spoofed",
        "x-request-id": "request-123",
        "cf-connecting-ip": "203.0.113.10",
        "cf-ipcountry": "NG",
        "user-agent": "Hyre/1",
        "x-forwarded-for": "198.51.100.1",
      },
    });
    const client = createApiClient({
      apiOrigin: "https://api.example/",
      fetchImpl,
    });

    const response = await client.request({
      path: "/api/cars/categories?limit=50",
      request: incoming,
      schema: okSchema,
    });

    expect(capturedUrl).toBe("https://api.example/api/cars/categories?limit=50");
    const headers = new Headers(capturedInit?.headers);
    expect(headers.get("accept")).toBe("application/json");
    expect(headers.get("content-type")).toBeNull();
    expect(headers.get("x-request-id")).toBe("request-123");
    expect(headers.get("traceparent")).toBe(
      "00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01",
    );
    expect(headers.get("tracestate")).toBe("vendor=1");
    expect(headers.get("baggage")).toBeNull();
    expect(headers.get("cookie")).toBeNull();
    expect(headers.get("origin")).toBeNull();
    expect(headers.get("cf-connecting-ip")).toBe("203.0.113.10");
    expect(headers.get("cf-ipcountry")).toBe("NG");
    expect(headers.get("user-agent")).toBe("Hyre/1");
    expect(headers.get("x-hyre-edge")).toBeNull();
    expect(headers.get("x-forwarded-for")).toBe("203.0.113.10");
    expect(headers.get("x-forwarded-for")).not.toBe("198.51.100.1");
    expect(response).toMatchObject({
      data: { ok: true },
      status: HTTP_STATUS.OK,
    });
    expect(response.headers.get("cache-control")).toBe("public, max-age=300");
  });

  it("records upstream API timing into the active request slot without forwarding the internal header", async () => {
    let capturedHeaders: Headers | undefined;
    const infoSpy = vi.spyOn(console, "info").mockImplementation(() => {});

    try {
      const incoming = new Request("https://hyre.example/cars/2024-toyota--0123456789abcdef", {
        headers: {
          "x-request-id": "k6-web-run1-1-0-1",
          traceparent: "00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01",
        },
      });
      const slotId = beginRequestTiming(incoming);
      const client = createApiClient({
        apiOrigin: "https://api.example",
        fetchImpl: async (_input, init) => {
          capturedHeaders = new Headers(init?.headers);
          return jsonResponse({ ok: true });
        },
      });

      await client.request({
        path: "/api/cars/by-ref/0123456789abcdef?from=2026-12-05",
        request: incoming,
        schema: okSchema,
      });

      const summary = finishRequestTiming(slotId);
      expect(summary.apiCalls).toBe(1);
      expect(summary.apiDurationMs).toBeGreaterThanOrEqual(0);
      expect(capturedHeaders?.get("x-hyre-timing-slot")).toBeNull();

      expect(infoSpy).toHaveBeenCalledTimes(1);
      expect(JSON.parse(String(infoSpy.mock.calls[0]?.[0]))).toMatchObject({
        event: "api.request",
        requestId: "k6-web-run1-1-0-1",
        traceId: "4bf92f3577b34da6a3ce929d0e0e4736",
        method: "GET",
        path: "/api/cars/by-ref/:id",
        status: HTTP_STATUS.OK,
        outcome: "ok",
      });
    } finally {
      infoSpy.mockRestore();
    }
  });

  it("drops invalid traceparent/tracestate headers and logs Zod contract failures as warn", async () => {
    let capturedHeaders: Headers | undefined;
    const infoSpy = vi.spyOn(console, "info").mockImplementation(() => {});
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    try {
      const incoming = new Request("https://hyre.example/search", {
        headers: {
          "x-request-id": "req-contract-1",
          traceparent: "00-not-a-valid-traceparent",
          tracestate: "vendor=1",
          baggage: "secret=value",
        },
      });
      const client = createApiClient({
        apiOrigin: "https://api.example",
        fetchImpl: async (_input, init) => {
          capturedHeaders = new Headers(init?.headers);
          return jsonResponse({ unexpected: true });
        },
      });

      await expect(
        client.request({
          path: "/api/cars/categories",
          request: incoming,
          schema: okSchema,
        }),
      ).rejects.toMatchObject({ kind: "contract", status: HTTP_STATUS.BAD_GATEWAY });

      expect(capturedHeaders?.get("traceparent")).toBeNull();
      expect(capturedHeaders?.get("tracestate")).toBeNull();
      expect(capturedHeaders?.get("baggage")).toBeNull();
      expect(infoSpy).not.toHaveBeenCalled();
      expect(warnSpy).toHaveBeenCalledTimes(1);
      expect(JSON.parse(String(warnSpy.mock.calls[0]?.[0]))).toMatchObject({
        event: "api.request",
        requestId: "req-contract-1",
        method: "GET",
        path: "/api/cars/categories",
        status: HTTP_STATUS.BAD_GATEWAY,
        outcome: "contract",
      });
    } finally {
      infoSpy.mockRestore();
      warnSpy.mockRestore();
    }
  });

  it("sends the edge secret only with a Cloudflare client IP", async () => {
    setEdgeClientSecret("edge-secret-value");
    let capturedInit: RequestInit | undefined;
    const client = createApiClient({
      apiOrigin: "https://api.example",
      fetchImpl: async (_input, init) => {
        capturedInit = init;
        return jsonResponse({ ok: true }, HTTP_STATUS.OK);
      },
    });

    await client.request({
      path: "/api/cars/categories",
      request: new Request("https://hyre.example/", {
        headers: { "cf-connecting-ip": "203.0.113.10" },
      }),
      schema: okSchema,
    });

    expect(new Headers(capturedInit?.headers).get("x-hyre-edge")).toBe("edge-secret-value");
  });

  it("returns successful binary responses without consuming the body", async () => {
    let capturedInit: RequestInit | undefined;
    const body = new Uint8Array([37, 80, 68, 70]);
    const client = createApiClient({
      apiOrigin: "https://api.example",
      fetchImpl: async (_input, init) => {
        capturedInit = init;
        return new Response(body, {
          headers: { "content-type": "application/pdf" },
        });
      },
    });

    const response = await client.requestRaw({
      path: "/api/proxy-pdf/document-1",
      headers: { Accept: "application/pdf" },
    });

    expect(new Headers(capturedInit?.headers).get("accept")).toBe("application/pdf");
    expect(response.bodyUsed).toBe(false);
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(body);
  });

  it("keeps the timeout active while streaming a raw response body", async () => {
    const upstreamSignals: AbortSignal[] = [];
    const client = createApiClient({
      apiOrigin: "https://api.example",
      fetchImpl: async (_input, init) => {
        const upstreamSignal = init?.signal;
        if (upstreamSignal) {
          upstreamSignals.push(upstreamSignal);
        }
        const stream = new ReadableStream<Uint8Array>({
          start(controller) {
            const failOnAbort = () => controller.error(upstreamSignal?.reason);
            upstreamSignal?.addEventListener("abort", failOnAbort, { once: true });
          },
        });
        return new Response(stream, {
          headers: { "content-type": "application/pdf" },
        });
      },
    });

    const response = await client.requestRaw({
      path: "/api/proxy-pdf/document-1",
      timeoutMs: 5,
    });

    await expect(response.arrayBuffer()).rejects.toBeInstanceOf(DOMException);
    expect(upstreamSignals[0]?.aborted).toBe(true);
  });

  it("keeps caller cancellation active while streaming a raw response body", async () => {
    const requestController = new AbortController();
    const abortReason = new DOMException("Caller cancelled", "AbortError");
    const upstreamSignals: AbortSignal[] = [];
    const client = createApiClient({
      apiOrigin: "https://api.example",
      fetchImpl: async (_input, init) => {
        const upstreamSignal = init?.signal;
        if (upstreamSignal) {
          upstreamSignals.push(upstreamSignal);
        }
        const stream = new ReadableStream<Uint8Array>({
          start(controller) {
            const failOnAbort = () => controller.error(upstreamSignal?.reason);
            upstreamSignal?.addEventListener("abort", failOnAbort, { once: true });
          },
        });
        return new Response(stream, {
          headers: { "content-type": "application/pdf" },
        });
      },
    });
    const request = new Request("https://hyre.example/", {
      signal: requestController.signal,
    });

    const response = await client.requestRaw({
      path: "/api/proxy-pdf/document-1",
      request,
    });
    const body = response.arrayBuffer();
    requestController.abort(abortReason);

    await expect(body).rejects.toBe(abortReason);
    expect(upstreamSignals[0]?.aborted).toBe(true);
  });

  it("does not forward a spoofed x-forwarded-for without CF-Connecting-IP", async () => {
    let capturedInit: RequestInit | undefined;
    const fetchImpl: typeof fetch = async (_input, init) => {
      capturedInit = init;
      return jsonResponse({ ok: true });
    };
    const client = createApiClient({
      apiOrigin: "https://api.example",
      fetchImpl,
    });

    await client.request({
      path: "/api/example",
      request: new Request("https://hyre.example/", {
        headers: { "x-forwarded-for": "198.51.100.1" },
      }),
      schema: okSchema,
    });

    const headers = new Headers(capturedInit?.headers);
    expect(headers.get("cf-connecting-ip")).toBeNull();
    expect(headers.get("x-forwarded-for")).toBeNull();
  });

  it("forwards cookies and origins only when explicitly enabled", async () => {
    let capturedInit: RequestInit | undefined;
    const fetchImpl: typeof fetch = async (_input, init) => {
      capturedInit = init;
      return jsonResponse({ ok: true });
    };
    const request = new Request("https://hyre.example/", {
      headers: {
        cookie: "session=secret",
        origin: "https://hyre.example",
      },
    });
    const client = createApiClient({
      apiOrigin: "https://api.example",
      fetchImpl,
    });

    await client.request({
      path: "/api/example",
      method: "POST",
      request,
      schema: okSchema,
      json: { value: 1 },
      forwardCookie: true,
      forwardOrigin: true,
    });

    const headers = new Headers(capturedInit?.headers);
    expect(headers.get("content-type")).toBe("application/json");
    expect(headers.get("cookie")).toBe("session=secret");
    expect(headers.get("origin")).toBe("https://hyre.example");
    expect(capturedInit?.body).toBe('{"value":1}');
  });

  it("forwards multipart bodies without setting the content type boundary", async () => {
    let capturedInit: RequestInit | undefined;
    const fetchImpl: typeof fetch = async (_input, init) => {
      capturedInit = init;
      return jsonResponse({ ok: true });
    };
    const client = createApiClient({
      apiOrigin: "https://api.example",
      fetchImpl,
    });
    const formData = new FormData();
    formData.set("file", new File(["replacement"], "car.jpg", { type: "image/jpeg" }));

    await client.request({
      path: "/api/fleet-owner/cars/car-1/images/image-1/file",
      method: "PUT",
      schema: okSchema,
      formData,
    });

    const headers = new Headers(capturedInit?.headers);
    expect(headers.get("content-type")).toBeNull();
    expect(capturedInit?.body).toBe(formData);
  });

  it("rejects requests with both JSON and multipart bodies", async () => {
    const client = createApiClient({
      apiOrigin: "https://api.example",
      fetchImpl: async () => jsonResponse({ ok: true }),
    });

    await expect(
      client.request({
        path: "/api/example",
        schema: okSchema,
        formData: new FormData(),
        json: { value: 1 },
      }),
    ).rejects.toThrow("cannot include both JSON and multipart bodies");
  });

  it("does not classify JSON serialization errors as network failures", async () => {
    let fetchCalled = false;
    const circular: Record<string, unknown> = {};
    circular.self = circular;
    const client = createApiClient({
      apiOrigin: "https://api.example",
      fetchImpl: async () => {
        fetchCalled = true;
        return jsonResponse({ ok: true });
      },
    });

    await expect(
      client.request({
        path: "/api/example",
        method: "POST",
        schema: okSchema,
        json: circular,
      }),
    ).rejects.toThrow(TypeError);
    expect(fetchCalled).toBe(false);
  });

  it("rejects absolute and protocol-relative caller paths", async () => {
    const client = createApiClient({
      apiOrigin: "https://api.example",
      fetchImpl: async () => jsonResponse({ ok: true }),
    });

    await expect(
      client.request({
        path: "https://attacker.example/api",
        schema: okSchema,
      }),
    ).rejects.toThrow("root-relative");

    await expect(
      client.request({
        path: "//attacker.example/api",
        schema: okSchema,
      }),
    ).rejects.toThrow("root-relative");

    await expect(
      client.request({
        path: "/\\attacker.example/api",
        schema: okSchema,
      }),
    ).rejects.toThrow("must stay within API_ORIGIN");
  });

  it("rejects API origins that include paths or credentials", () => {
    expect(() => createApiClient({ apiOrigin: "" })).toThrow("API_ORIGIN is required");
    expect(() => createApiClient({ apiOrigin: "   " })).toThrow("API_ORIGIN is required");
    expect(() => createApiClient({ apiOrigin: "not-a-url" })).toThrow("valid absolute URL");
    expect(() => createApiClient({ apiOrigin: "https://api.example/base" })).toThrow(
      "must not include",
    );
    expect(() => createApiClient({ apiOrigin: "https://user:secret@api.example" })).toThrow(
      "must not include",
    );
  });

  it("preserves upstream Problem Details and status", async () => {
    const client = createApiClient({
      apiOrigin: "https://api.example",
      fetchImpl: async () =>
        jsonResponse(
          {
            type: "VALIDATION_ERROR",
            title: "Validation Failed",
            status: HTTP_STATUS.BAD_REQUEST,
            detail: "One or more validation errors occurred",
            instance: "/api/cars/categories",
            errors: [{ field: "limit", message: "Too large" }],
          },
          HTTP_STATUS.BAD_REQUEST,
          { "x-request-id": "upstream-request" },
        ),
    });

    const error = await client
      .request({
        path: "/api/cars/categories?limit=101",
        schema: okSchema,
      })
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiRequestError);
    expect(error).toMatchObject({
      kind: "http",
      status: HTTP_STATUS.BAD_REQUEST,
      problem: {
        type: "VALIDATION_ERROR",
        title: "Validation Failed",
        status: HTTP_STATUS.BAD_REQUEST,
        instance: "/api/cars/categories",
      },
    });
    expect((error as ApiRequestError).headers.get("x-request-id")).toBe("upstream-request");
  });

  it("normalizes non-JSON upstream failures", async () => {
    const client = createApiClient({
      apiOrigin: "https://api.example",
      fetchImpl: async () =>
        new Response("Service unavailable", {
          status: HTTP_STATUS.SERVICE_UNAVAILABLE,
          statusText: "Service Unavailable",
          headers: { "content-type": "text/plain" },
        }),
    });

    const error = await client
      .request({
        path: "/api/cars/categories",
        schema: okSchema,
      })
      .catch((caught: unknown) => caught);

    expect(error).toMatchObject({
      kind: "http",
      status: HTTP_STATUS.SERVICE_UNAVAILABLE,
      problem: {
        type: "UPSTREAM_HTTP_ERROR",
        title: "Upstream API error",
        status: HTTP_STATUS.SERVICE_UNAVAILABLE,
        detail: "The upstream API returned an error.",
        instance: "/api/cars/categories",
      },
    });
  });

  it("does not expose upstream diagnostics from server errors", async () => {
    const client = createApiClient({
      apiOrigin: "https://api.example",
      fetchImpl: async () =>
        jsonResponse(
          {
            type: "DATABASE_ERROR",
            title: "Query failed",
            status: HTTP_STATUS.SERVICE_UNAVAILABLE,
            detail: "select * from private_users",
            instance: "/internal/database",
            errorCode: "DB_CONNECTION_FAILED",
            errors: [{ userId: "private-user-id" }],
            details: { query: "select * from private_users" },
          },
          HTTP_STATUS.SERVICE_UNAVAILABLE,
          { "x-request-id": "upstream-request" },
        ),
    });

    const error = await client
      .request({
        path: "/api/cars/categories",
        schema: okSchema,
      })
      .catch((caught: unknown) => caught);

    expect(error).toMatchObject({
      kind: "http",
      status: HTTP_STATUS.SERVICE_UNAVAILABLE,
      problem: {
        type: "UPSTREAM_HTTP_ERROR",
        title: "Upstream API error",
        status: HTTP_STATUS.SERVICE_UNAVAILABLE,
        detail: "The upstream API returned an error.",
        instance: "/api/cars/categories",
      },
    });
    expect((error as ApiRequestError).problem).not.toHaveProperty("errors");
    expect((error as ApiRequestError).problem).not.toHaveProperty("details");
    expect((error as ApiRequestError).problem).not.toHaveProperty("errorCode");
  });

  it("preserves the upstream 5xx status while sanitizing its details", async () => {
    const client = createApiClient({
      apiOrigin: "https://api.example",
      fetchImpl: async () =>
        jsonResponse(
          {
            type: "INTERNAL_SERVER_ERROR",
            title: "Internal Server Error",
            status: HTTP_STATUS.INTERNAL_SERVER_ERROR,
            detail: "prisma query failed",
          },
          HTTP_STATUS.INTERNAL_SERVER_ERROR,
        ),
    });

    const error = await client
      .request({
        path: "/api/cars/categories",
        schema: okSchema,
      })
      .catch((caught: unknown) => caught);

    expect(error).toMatchObject({
      kind: "http",
      status: HTTP_STATUS.INTERNAL_SERVER_ERROR,
      problem: {
        type: "UPSTREAM_HTTP_ERROR",
        title: "Upstream API error",
        status: HTTP_STATUS.INTERNAL_SERVER_ERROR,
        detail: "The upstream API returned an error.",
        instance: "/api/cars/categories",
      },
    });
  });

  it("reports invalid successful responses as contract failures", async () => {
    const client = createApiClient({
      apiOrigin: "https://api.example",
      fetchImpl: async () => jsonResponse({ unexpected: true }),
    });

    const error = await client
      .request({
        path: "/api/cars/categories",
        schema: okSchema,
      })
      .catch((caught: unknown) => caught);

    expect(error).toMatchObject({
      kind: "contract",
      status: HTTP_STATUS.BAD_GATEWAY,
      problem: {
        type: "UPSTREAM_INVALID_RESPONSE",
        status: HTTP_STATUS.BAD_GATEWAY,
      },
    });
    expect(toPublicProblemDetails((error as ApiRequestError).problem)).toMatchObject({
      type: "UPSTREAM_HTTP_ERROR",
      title: "Upstream API error",
      status: HTTP_STATUS.BAD_GATEWAY,
      detail: "The upstream API returned an error.",
    });
    expect(toPublicProblemDetails((error as ApiRequestError).problem)).not.toHaveProperty(
      "details",
    );
  });

  it("classifies an upstream timeout", async () => {
    const fetchImpl: typeof fetch = async (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        const signal = init?.signal;
        const rejectWithReason = () => reject(signal?.reason);

        if (signal?.aborted) {
          rejectWithReason();
        } else {
          signal?.addEventListener("abort", rejectWithReason, { once: true });
        }
      });
    const client = createApiClient({
      apiOrigin: "https://api.example",
      fetchImpl,
    });

    const error = await client
      .request({
        path: "/api/cars/categories",
        schema: okSchema,
        timeoutMs: 5,
      })
      .catch((caught: unknown) => caught);

    expect(error).toMatchObject({
      kind: "timeout",
      status: HTTP_STATUS.GATEWAY_TIMEOUT,
      problem: { type: "UPSTREAM_TIMEOUT" },
    });
    expect((error as ApiRequestError).cause).toBeInstanceOf(DOMException);
  });

  it("keeps the timeout active while reading the response body", async () => {
    const client = createApiClient({
      apiOrigin: "https://api.example",
      fetchImpl: async (_input, init) => {
        const signal = init?.signal;
        const stream = new ReadableStream<Uint8Array>({
          start(controller) {
            const failOnAbort = () => controller.error(signal?.reason);

            if (signal?.aborted) {
              failOnAbort();
            } else {
              signal?.addEventListener("abort", failOnAbort, { once: true });
            }
          },
        });

        return new Response(stream, {
          headers: { "content-type": "application/json" },
        });
      },
    });

    const error = await client
      .request({
        path: "/api/cars/categories",
        schema: okSchema,
        timeoutMs: 5,
      })
      .catch((caught: unknown) => caught);

    expect(error).toMatchObject({
      kind: "timeout",
      status: HTTP_STATUS.GATEWAY_TIMEOUT,
    });
  });

  it("classifies caller cancellation as aborted", async () => {
    const controller = new AbortController();
    const abortReason = new DOMException("Caller cancelled", "AbortError");
    const client = createApiClient({
      apiOrigin: "https://api.example",
      fetchImpl: async (_input, init) => {
        init?.signal?.throwIfAborted();
        return jsonResponse({ ok: true });
      },
    });
    controller.abort(abortReason);

    const error = await client
      .request({
        path: "/api/cars/categories",
        schema: okSchema,
        request: new Request("https://hyre.example/", {
          signal: controller.signal,
        }),
      })
      .catch((caught: unknown) => caught);

    expect(error).toMatchObject({
      kind: "aborted",
      status: HTTP_STATUS.CLIENT_CLOSED_REQUEST,
    });
    expect((error as ApiRequestError).cause).toBe(abortReason);
  });

  it("classifies transport failures as network errors", async () => {
    const failure = new TypeError("fetch failed");
    const client = createApiClient({
      apiOrigin: "https://api.example",
      fetchImpl: async () => {
        throw failure;
      },
    });

    const error = await client
      .request({
        path: "/api/cars/categories",
        schema: okSchema,
      })
      .catch((caught: unknown) => caught);

    expect(error).toMatchObject({
      kind: "network",
      status: HTTP_STATUS.SERVICE_UNAVAILABLE,
    });
    expect((error as ApiRequestError).cause).toBe(failure);
  });
});

const CURRENT_IDEMPOTENCY_KEY = "18aa029c-4bb1-4ca7-b25e-cfc802c4bf8c";
const FRESH_IDEMPOTENCY_KEY = "9c4e2a71-6d3f-4b18-a5e2-7f1c0d8e4b92";

function requestError(kind: ApiRequestError["kind"], status: number, headers?: Headers) {
  return new ApiRequestError(
    kind,
    status,
    {
      type: "TEST_ERROR",
      title: "Test error",
      status,
      detail: "test",
    },
    headers,
  );
}

describe("idempotencyKeyForRetry", () => {
  it.each([
    ["network", requestError("network", HTTP_STATUS.SERVICE_UNAVAILABLE)],
    ["timeout", requestError("timeout", HTTP_STATUS.GATEWAY_TIMEOUT)],
    [
      "Retry-After",
      requestError("http", HTTP_STATUS.TOO_MANY_REQUESTS, new Headers({ "Retry-After": "30" })),
    ],
  ] as const)("preserves the current key for %s errors", (_label, error) => {
    const uuid = vi.spyOn(crypto, "randomUUID").mockReturnValue(FRESH_IDEMPOTENCY_KEY);

    try {
      expect(idempotencyKeyForRetry(error, CURRENT_IDEMPOTENCY_KEY)).toBe(CURRENT_IDEMPOTENCY_KEY);
      expect(uuid).not.toHaveBeenCalled();
    } finally {
      uuid.mockRestore();
    }
  });

  it.each([
    ["http", requestError("http", HTTP_STATUS.CONFLICT)],
    ["contract", requestError("contract", HTTP_STATUS.BAD_GATEWAY)],
    ["unknown", new Error("boom")],
  ] as const)("mints a fresh key for %s errors", (_label, error) => {
    const uuid = vi.spyOn(crypto, "randomUUID").mockReturnValue(FRESH_IDEMPOTENCY_KEY);

    try {
      expect(idempotencyKeyForRetry(error, CURRENT_IDEMPOTENCY_KEY)).toBe(FRESH_IDEMPOTENCY_KEY);
      expect(uuid).toHaveBeenCalledOnce();
    } finally {
      uuid.mockRestore();
    }
  });
});

describe("carCategoriesResponseSchema", () => {
  it("validates the current public categories API contract", () => {
    const car = {
      id: "018f47a2-7b3c-7d4e-8f90-1234567890ae",
      publicRef: "0123456789abcdea",
      make: "Toyota",
      model: "Camry",
      year: 2024,
      color: "Silver",
      dayRate: 50_000,
      passengerCapacity: 4,
      pricingIncludesFuel: true,
      vehicleType: "SEDAN",
      serviceTier: "STANDARD",
      images: [{ url: "https://images.example/car.jpg" }],
      promotion: null,
      averageRating: 4.5,
      totalReviews: 10,
    };

    expect(
      carCategoriesResponseSchema.parse({
        categories: [
          {
            name: "sedan",
            title: "Sedan",
            type: "vehicleType",
            cars: [car],
          },
        ],
        allCars: [car],
        total: 1,
      }),
    ).toMatchObject({ total: 1 });
  });

  it("accepts optional createdAt ISO timestamps from the API", () => {
    const car = {
      id: "018f47a2-7b3c-7d4e-8f90-1234567890ae",
      publicRef: "0123456789abcdea",
      make: "Toyota",
      model: "Camry",
      year: 2024,
      color: "Silver",
      dayRate: 50_000,
      passengerCapacity: 4,
      pricingIncludesFuel: true,
      vehicleType: "SEDAN",
      serviceTier: "STANDARD",
      images: [{ url: "https://images.example/car.jpg" }],
      createdAt: "2026-08-11T09:00:00.000Z",
      promotion: null,
      averageRating: 4.5,
      totalReviews: 10,
    };

    expect(
      carCategoriesResponseSchema.parse({
        categories: [],
        allCars: [car],
        total: 1,
      }).allCars[0]?.createdAt,
    ).toBe("2026-08-11T09:00:00.000Z");
  });
});

function jsonResponse(
  body: unknown,
  status: HttpStatus = HTTP_STATUS.OK,
  headers: HeadersInit = {},
) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json",
      ...Object.fromEntries(new Headers(headers)),
    },
  });
}
