/**
 * Read-only k6 load suite for the web storefront (Cloudflare Worker -> API).
 *
 * Push k6 metrics to Grafana Cloud OTLP alongside Worker/API/DB metrics:
 *   K6_OTEL_HTTP_EXPORTER_ENDPOINT=<otlp-gateway-host> \
 *   K6_OTEL_HTTP_EXPORTER_URL_PATH=/otlp/v1/metrics \
 *   K6_OTEL_HEADERS="Authorization=Basic <base64-instance-id:token>" \
 *   pnpm run load:k6:otel
 *
 * Optional correlation controls:
 *   RUN_ID=<id>           Shared run identifier attached to x-request-id and Tempo span tags
 *   SLOW_TRACE_MS=1200    Log slow request trace IDs above this latency (ms)
 */

import { check, sleep } from "k6";
import crypto from "k6/crypto";
import http from "k6/http";
import { Counter, Trend } from "k6/metrics";

const fixtureSkips = new Counter("fixture_skips");
const slowRequests = new Counter("slow_requests");
const serverTimingAppMs = new Trend("web_server_timing_app_ms", true);
const serverTimingApiMs = new Trend("web_server_timing_api_ms", true);
const workerOverheadMs = new Trend("web_worker_overhead_ms", true);

const DEFAULT_WEB_BASE_URL = "https://hyre-web-development.tripdly.workers.dev";
const DEFAULT_API_BASE_URL = "https://hyre-worker-nestjs.fly.dev";
const DEFAULT_SLOW_TRACE_MS = 1200;
const MAX_TRACE_LOGS_PER_VU = 20;
const SERVER_TIMING_APP_RE = /(?:^|,\s*)app;[^,]*?dur=([0-9.]+)/i;
const SERVER_TIMING_API_RE = /(?:^|,\s*)api;[^,]*?dur=([0-9.]+)/i;

const BLOCKED_HOSTS = new Set([
  "tripdly.com",
  "www.tripdly.com",
  "api.tripdly.com",
  "hyre-web-production.tripdly.workers.dev",
  "hyre-worker-nestjs-production.fly.dev",
]);

const FORBIDDEN_PATHS = [
  /^\/api\/auth(?:\/|$)/,
  /^\/auth(?:\/|$)/,
  /^\/api\/bookings(?:\/|$)/,
  /^\/api\/payments(?:\/|$)/,
  /verification/i,
  /^\/api\/places(?:\/|$)/,
  /^\/api\/calculate-trip-duration$/,
  /^\/api\/search-flight$/,
  /^\/api\/ai-search$/,
  /webhook/i,
  /notification/i,
];

const SEARCH_PATHS = [
  "/search?bookingType=DAY",
  "/search?bookingType=DAY&vehicleType=SUV",
  "/search?bookingType=DAY&vehicleType=SEDAN",
  "/search?bookingType=DAY&serviceTier=LUXURY",
  "/search?bookingType=DAY&serviceTier=EXECUTIVE",
];

const STATIC_PATHS = ["/about", "/faq"];

const PROFILES = {
  smoke: {
    vus: 1,
    iterations: 1,
    thresholds: {
      checks: ["rate==1"],
      http_req_failed: ["rate==0"],
    },
  },
  load: {
    stages: [
      { duration: "30s", target: 15 },
      { duration: "2m", target: 15 },
      { duration: "1m", target: 40 },
      { duration: "2m", target: 40 },
      { duration: "30s", target: 0 },
    ],
    thresholds: {
      checks: ["rate>0.99"],
      http_req_failed: ["rate<0.01"],
      http_req_duration: ["p(95)<1200", "p(99)<2500"],
    },
  },
  stress: {
    stages: [
      { duration: "30s", target: 50 },
      { duration: "1m", target: 125 },
      { duration: "1m", target: 200 },
      { duration: "1m", target: 250 },
      { duration: "30s", target: 0 },
    ],
    thresholds: {
      checks: ["rate>0.95"],
      http_req_failed: ["rate<0.05"],
      http_req_duration: ["p(95)<2500"],
    },
  },
  spike: {
    stages: [
      { duration: "30s", target: 20 },
      { duration: "20s", target: 200 },
      { duration: "1m", target: 200 },
      { duration: "30s", target: 0 },
    ],
    thresholds: {
      checks: ["rate>0.95"],
      http_req_failed: ["rate<0.05"],
      http_req_duration: ["p(95)<2500"],
    },
  },
  soak: {
    stages: [
      { duration: "1m", target: 20 },
      { duration: "15m", target: 20 },
      { duration: "1m", target: 0 },
    ],
    thresholds: {
      checks: ["rate>0.99"],
      http_req_failed: ["rate<0.01"],
      http_req_duration: ["p(95)<1200"],
    },
  },
};

const PROFILE = resolveProfile(__ENV.PROFILE);
const WEB_ORIGIN = resolveOrigin(__ENV.WEB_BASE_URL ?? DEFAULT_WEB_BASE_URL, "web");
const API_ORIGIN = resolveOrigin(__ENV.API_BASE_URL ?? DEFAULT_API_BASE_URL, "api");
const EXPECTED_WEB_COMMIT = optionalSha("EXPECTED_WEB_COMMIT");
const EXPECTED_WEB_VERSION = optionalValue("EXPECTED_WEB_VERSION");
const EXPECTED_API_COMMIT = optionalSha("EXPECTED_API_COMMIT");
const EXPECTED_API_VERSION = optionalValue("EXPECTED_API_VERSION");
const SLOW_TRACE_MS = resolvePositiveNumber(__ENV.SLOW_TRACE_MS, DEFAULT_SLOW_TRACE_MS);

let vuTraceLogsEmitted = 0;

export const options = PROFILES[PROFILE];

export function setup() {
  const runId = resolveRunId(__ENV.RUN_ID);
  const ctx = createRequestContext(runId, "setup");

  console.info(
    JSON.stringify({
      event: "k6.run_start",
      surface: "web",
      profile: PROFILE,
      run_id: runId,
      target: WEB_ORIGIN,
      api_target: API_ORIGIN,
      slow_trace_ms: SLOW_TRACE_MS,
      tempo_query: `{ span.loadtest.run_id = "${runId}" }`,
    }),
  );

  const health = safeGet(ctx, "api", "/health", "health");
  if (health.status !== 200 || readJson(health, "status") !== "ok") {
    throw new Error(`API health check failed with status ${health.status}`);
  }

  if (EXPECTED_API_COMMIT || EXPECTED_API_VERSION) {
    const apiRoot = safeGet(ctx, "api", "/", "deployment_identity");
    if (apiRoot.status !== 200) {
      throw new Error(`API identity failed with status ${apiRoot.status}`);
    }
    if (EXPECTED_API_COMMIT && readJson(apiRoot, "deployment.commit") !== EXPECTED_API_COMMIT) {
      throw new Error(
        `Expected API commit ${EXPECTED_API_COMMIT}, received ${readJson(apiRoot, "deployment.commit")}`,
      );
    }
    if (EXPECTED_API_VERSION && readJson(apiRoot, "deployment.version") !== EXPECTED_API_VERSION) {
      throw new Error(
        `Expected API version ${EXPECTED_API_VERSION}, received ${readJson(apiRoot, "deployment.version")}`,
      );
    }
  }

  const home = safeGet(ctx, "web", "/", "homepage_setup");
  if (!isHealthyStorefrontPage(home)) {
    throw new Error(`Web homepage check failed with status ${home.status}`);
  }
  if (EXPECTED_WEB_COMMIT && responseHeader(home, "x-commit-sha") !== EXPECTED_WEB_COMMIT) {
    throw new Error(
      `Expected web commit ${EXPECTED_WEB_COMMIT}, received ${responseHeader(home, "x-commit-sha")}`,
    );
  }
  if (EXPECTED_WEB_VERSION && responseHeader(home, "x-app-version") !== EXPECTED_WEB_VERSION) {
    throw new Error(
      `Expected web version ${EXPECTED_WEB_VERSION}, received ${responseHeader(home, "x-app-version")}`,
    );
  }

  const categories = safeGet(ctx, "api", "/api/cars/categories?limit=20", "categories_setup");
  if (categories.status !== 200 || !Array.isArray(readJson(categories, "allCars"))) {
    throw new Error(
      `API categories setup check failed with status ${categories.status} or malformed payload`,
    );
  }
  const cars = extractCars(categories);
  if (cars.length === 0) {
    console.warn("SKIP car detail and pricing preview: categories returned no fixture cars");
  }

  return { cars, runId };
}

export default function (data) {
  const runId = data?.runId ?? resolveRunId(__ENV.RUN_ID);
  const ctx = createRequestContext(runId, `${__VU}-${__ITER}`);
  const cars = data?.cars ?? [];

  if (PROFILE === "smoke") {
    runSmokeIteration(ctx, cars);
    return;
  }

  runLoadIteration(ctx, cars);
}

function runSmokeIteration(ctx, cars) {
  const home = safeGet(ctx, "web", "/", "homepage");
  check(home, {
    "homepage renders": isHealthyStorefrontPage,
  });

  const search = safeGet(ctx, "web", SEARCH_PATHS[0], "search_page");
  check(search, {
    "search page renders": isHealthyStorefrontPage,
  });

  const faq = safeGet(ctx, "web", "/faq", "faq_page");
  check(faq, {
    "faq page renders": (response) => response.status === 200 && response.body.includes("Tripdly"),
  });

  const car = cars[0];
  if (!car) {
    fixtureSkips.add(1, { flow: "car_detail_and_pricing" });
    return;
  }

  const carDetail = safeGet(ctx, "web", `/cars/${car.slug}?bookingType=DAY`, "car_detail");
  check(carDetail, {
    "car detail renders": (response) =>
      response.status === 200 && response.body.includes("Tripdly"),
  });

  const preview = safeGet(
    ctx,
    "web",
    `/api/booking-pricing-preview?${pricingPreviewQuery(car.id)}`,
    "pricing_preview",
  );
  check(preview, {
    "pricing preview is read-only and succeeds": (response) =>
      response.status === 200 &&
      readJson(response, "error") === null &&
      Number.isFinite(readJson(response, "preview.totalAmount")),
  });
}

function runLoadIteration(ctx, cars) {
  const home = safeGet(ctx, "web", "/", "homepage");
  check(home, {
    "homepage renders": isHealthyStorefrontPage,
  });
  thinkTime();

  const search = safeGet(ctx, "web", pickRandom(SEARCH_PATHS), "search_page");
  check(search, {
    "search page renders": isHealthyStorefrontPage,
  });
  thinkTime();

  if (Math.random() < 0.2) {
    const staticPage = safeGet(ctx, "web", pickRandom(STATIC_PATHS), "static_page");
    check(staticPage, {
      "static page renders": (response) =>
        response.status === 200 && response.body.includes("Tripdly"),
    });
    thinkTime();
  }

  const car = pickRandom(cars);
  if (!car) {
    fixtureSkips.add(1, { flow: "car_detail_and_pricing" });
    return;
  }

  const carDetail = safeGet(ctx, "web", `/cars/${car.slug}?bookingType=DAY`, "car_detail");
  check(carDetail, {
    "car detail renders": (response) =>
      response.status === 200 && response.body.includes("Tripdly"),
  });
  thinkTime();

  if (Math.random() < 0.5) {
    const preview = safeGet(
      ctx,
      "web",
      `/api/booking-pricing-preview?${pricingPreviewQuery(car.id)}`,
      "pricing_preview",
    );
    check(preview, {
      "pricing preview succeeds": (response) =>
        response.status === 200 &&
        readJson(response, "error") === null &&
        Number.isFinite(readJson(response, "preview.totalAmount")),
    });
    thinkTime();
  }
}

function isHealthyStorefrontPage(response) {
  return (
    response.status === 200 &&
    typeof response.body === "string" &&
    response.body.includes("Tripdly") &&
    !response.body.includes("Vehicles are temporarily unavailable")
  );
}

function createRequestContext(runId, scope) {
  let seq = 0;
  return {
    runId,
    nextTrace() {
      seq += 1;
      const traceId = randomNonZeroHex(16);
      const spanId = randomNonZeroHex(8);
      return {
        requestId: `k6-web-${runId}-${scope}-${seq}`,
        traceId,
        traceparent: `00-${traceId}-${spanId}-01`,
      };
    },
  };
}

function safeGet(ctx, surface, path, name) {
  assertAllowed(surface, "GET", path);
  const trace = ctx.nextTrace();
  const origin = surface === "web" ? WEB_ORIGIN : API_ORIGIN;
  const response = http.get(`${origin}${path}`, {
    headers: {
      "x-request-id": trace.requestId,
      traceparent: trace.traceparent,
    },
    redirects: 0,
    tags: { endpoint: name, surface },
    timeout: "15s",
  });

  if (surface === "web") {
    recordServerTiming(name, response);
  }
  recordTraceSample(ctx.runId, surface, name, trace, response);
  return response;
}

function recordServerTiming(endpoint, response) {
  const header = responseHeader(response, "server-timing");
  if (!header) {
    return;
  }

  const appMs = parseServerTimingDur(header, SERVER_TIMING_APP_RE);
  const apiMs = parseServerTimingDur(header, SERVER_TIMING_API_RE);
  const tags = { endpoint, surface: "web" };

  if (appMs !== null) {
    serverTimingAppMs.add(appMs, tags);
    if (apiMs !== null) {
      serverTimingApiMs.add(apiMs, tags);
      workerOverheadMs.add(Math.max(0, appMs - apiMs), tags);
    }
  }
}

function parseServerTimingDur(header, pattern) {
  const match = pattern.exec(header);
  if (!match) {
    return null;
  }
  const value = Number(match[1]);
  return Number.isFinite(value) ? value : null;
}

function recordTraceSample(runId, surface, endpoint, trace, response) {
  const durationMs = response.timings?.duration ?? 0;
  const isError = response.status < 200 || response.status >= 300;
  const isSlow = durationMs >= SLOW_TRACE_MS;

  if (isSlow) {
    slowRequests.add(1, { endpoint, surface });
  }

  if ((!isError && !isSlow) || vuTraceLogsEmitted >= MAX_TRACE_LOGS_PER_VU) {
    return;
  }

  vuTraceLogsEmitted += 1;
  const serverTiming = responseHeader(response, "server-timing");
  console.warn(
    JSON.stringify({
      event: "k6.trace_sample",
      surface,
      reason: isError ? "error" : "slow",
      run_id: runId,
      endpoint,
      status: response.status,
      duration_ms: Math.round(durationMs),
      ...(serverTiming ? { server_timing: serverTiming } : {}),
      request_id: trace.requestId,
      trace_id: trace.traceId,
    }),
  );
}

function assertAllowed(surface, method, path) {
  const pathname = pathnameOf(path);
  const isPricingPreview = surface === "web" && pathname === "/api/booking-pricing-preview";

  if (!isPricingPreview && FORBIDDEN_PATHS.some((pattern) => pattern.test(pathname))) {
    throw new Error(`Refusing forbidden endpoint: ${method} ${pathname}`);
  }

  const allowed =
    method === "GET" &&
    ((surface === "web" &&
      (pathname === "/" ||
        pathname === "/search" ||
        pathname === "/about" ||
        pathname === "/faq" ||
        /^\/cars\/[a-z0-9-]+--[0-9a-f]{16}$/.test(pathname) ||
        pathname === "/api/booking-pricing-preview")) ||
      (surface === "api" &&
        (pathname === "/" || pathname === "/health" || pathname === "/api/cars/categories")));

  if (!allowed) {
    throw new Error(`Endpoint is not on the read-only allowlist: ${method} ${pathname}`);
  }
}

function resolveProfile(rawProfile) {
  const name = (rawProfile ?? "smoke").trim().toLowerCase();
  if (!Object.hasOwn(PROFILES, name)) {
    throw new Error(
      `Unsupported PROFILE "${name}". Use one of: ${Object.keys(PROFILES).join(", ")}`,
    );
  }
  return name;
}

function resolveRunId(rawRunId) {
  const trimmed = rawRunId?.trim();
  if (trimmed) {
    const normalized = trimmed.replaceAll("-", "_");
    if (!/^[A-Za-z0-9._:]{1,64}$/.test(normalized)) {
      throw new Error("RUN_ID must use 1-64 alphanumeric, dot, underscore, or colon characters");
    }
    return normalized;
  }

  const compactUtc = new Date()
    .toISOString()
    .replaceAll("-", "")
    .replaceAll(":", "")
    .replace(/\.\d{3}Z$/, "Z");
  return `${PROFILE}_${compactUtc}_${randomNonZeroHex(3)}`;
}

function resolvePositiveNumber(rawValue, fallback) {
  if (!rawValue?.trim()) {
    return fallback;
  }
  const parsed = Number(rawValue);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw new Error(`Expected a positive number, received "${rawValue}"`);
  }
  return parsed;
}

function randomNonZeroHex(byteLength) {
  const bytes = new Uint8Array(crypto.randomBytes(byteLength));
  let allZero = true;
  let hex = "";
  for (let i = 0; i < bytes.length; i += 1) {
    if (bytes[i] !== 0) {
      allZero = false;
    }
    hex += bytes[i].toString(16).padStart(2, "0");
  }
  return allZero ? `${hex.slice(0, -1)}1` : hex;
}

function resolveOrigin(rawValue, kind) {
  const raw = rawValue.trim();
  const match = /^(https?):\/\/([a-z0-9.-]+)(?::(\d+))?\/?$/i.exec(raw);
  if (!match) {
    throw new Error(`${kind} base URL must be a bare HTTP(S) origin`);
  }

  const protocol = match[1].toLowerCase();
  const hostname = match[2].toLowerCase();
  const port = match[3] ? `:${match[3]}` : "";

  if (BLOCKED_HOSTS.has(hostname) || hostname.includes("production")) {
    throw new Error(`Refusing production hostname: ${hostname}`);
  }

  const isLocal = protocol === "http" && (hostname === "localhost" || hostname === "127.0.0.1");
  const isAllowedRemote =
    protocol === "https" &&
    !port &&
    (kind === "web"
      ? hostname === "hyre-web-development.tripdly.workers.dev" ||
        /^pr-\d+-hyre-web-preview\.[a-z0-9-]+\.workers\.dev$/.test(hostname)
      : hostname === "hyre-worker-nestjs.fly.dev" ||
        /^hyre-worker-nestjs-pr-\d+\.fly\.dev$/.test(hostname));

  if (!isLocal && !isAllowedRemote) {
    throw new Error(`Refusing unsupported ${kind} hostname: ${protocol}://${hostname}${port}`);
  }

  return `${protocol}://${hostname}${port}`;
}

function optionalValue(name) {
  const value = __ENV[name]?.trim();
  return value || null;
}

function optionalSha(name) {
  const value = optionalValue(name);
  if (!value) {
    return null;
  }
  if (!/^[0-9a-f]{40}$/i.test(value)) {
    throw new Error(`${name} must be a full 40-char git SHA`);
  }
  return value;
}

function readJson(response, selector) {
  try {
    return response.json(selector);
  } catch {
    return undefined;
  }
}

function responseHeader(response, expectedName) {
  const entry = Object.entries(response.headers).find(
    ([name]) => name.toLowerCase() === expectedName,
  );
  return entry?.[1];
}

function extractCars(response) {
  if (response.status !== 200) {
    return [];
  }

  const cars = readJson(response, "allCars");
  if (!Array.isArray(cars)) {
    return [];
  }

  return cars
    .filter(
      (car) =>
        car &&
        typeof car.id === "string" &&
        typeof car.publicRef === "string" &&
        /^[0-9a-f]{16}$/.test(car.publicRef) &&
        typeof car.make === "string" &&
        typeof car.model === "string" &&
        typeof car.color === "string" &&
        typeof car.year === "number",
    )
    .map((car) => ({
      id: car.id,
      slug: generateCarSlug(car),
    }));
}

function generateCarSlug(car) {
  const slug = `${car.year}-${car.color}-${car.make}-${car.model}`
    .toLowerCase()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");

  return `${slug}--${car.publicRef}`;
}

function pricingPreviewQuery(carId) {
  const { startDate, endDate } = futureDayWindow();
  const params = {
    carId,
    bookingType: "DAY",
    startDate,
    endDate,
    pickupTime: "9 AM",
    requiresFullTank: "false",
    useCredits: "0",
  };
  return Object.entries(params)
    .map(([name, value]) => `${encodeURIComponent(name)}=${encodeURIComponent(value)}`)
    .join("&");
}

function pathnameOf(path) {
  if (!path.startsWith("/") || path.startsWith("//") || path.includes("#")) {
    throw new Error(`Path must be a same-origin absolute path: ${path}`);
  }
  return path.split("?", 1)[0];
}

function futureDayWindow() {
  const start = new Date();
  start.setUTCDate(start.getUTCDate() + 45);
  start.setUTCHours(8, 0, 0, 0);
  const end = new Date(start);
  end.setUTCHours(20, 0, 0, 0);
  return { startDate: start.toISOString(), endDate: end.toISOString() };
}

function pickRandom(items) {
  if (items.length === 0) {
    return null;
  }
  return items[Math.floor(Math.random() * items.length)];
}

function thinkTime() {
  sleep(1 + Math.random() * 2);
}
