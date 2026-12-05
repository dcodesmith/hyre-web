import { check, sleep } from "k6";
import http from "k6/http";
import { Counter } from "k6/metrics";

const fixtureSkips = new Counter("fixture_skips");

const DEFAULT_WEB_BASE_URL = "https://hyre-web-development.tripdly.workers.dev";
const DEFAULT_API_BASE_URL = "https://hyre-worker-nestjs.fly.dev";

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
      { duration: "30s", target: 20 },
      { duration: "1m", target: 50 },
      { duration: "1m", target: 100 },
      { duration: "30s", target: 0 },
    ],
    thresholds: {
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

export const options = PROFILES[PROFILE];

export function setup() {
  const headers = { "x-request-id": `k6-web-setup-${Date.now()}` };

  const health = safeGet("api", "/health", headers, "health");
  if (health.status !== 200 || readJson(health, "status") !== "ok") {
    throw new Error(`API health check failed with status ${health.status}`);
  }

  if (EXPECTED_API_COMMIT || EXPECTED_API_VERSION) {
    const apiRoot = safeGet("api", "/", headers, "deployment_identity");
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

  const home = safeGet("web", "/", headers, "homepage_setup");
  if (home.status !== 200 || !home.body.includes("Tripdly")) {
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

  const categories = safeGet("api", "/api/cars/categories?limit=20", headers, "categories_setup");
  const cars = extractCars(categories);
  if (cars.length === 0) {
    console.warn("SKIP car detail and pricing preview: categories returned no fixture cars");
  }

  return { cars };
}

export default function (data) {
  const headers = { "x-request-id": `k6-web-${PROFILE}-${Date.now()}-${__VU}-${__ITER}` };
  const cars = data?.cars ?? [];

  if (PROFILE === "smoke") {
    runSmokeIteration(headers, cars);
    return;
  }

  runLoadIteration(headers, cars);
}

function runSmokeIteration(headers, cars) {
  const home = safeGet("web", "/", headers, "homepage");
  check(home, {
    "homepage renders": (response) => response.status === 200 && response.body.includes("Tripdly"),
  });

  const search = safeGet("web", SEARCH_PATHS[0], headers, "search_page");
  check(search, {
    "search page renders": (response) =>
      response.status === 200 && response.body.includes("Tripdly"),
  });

  const faq = safeGet("web", "/faq", headers, "faq_page");
  check(faq, {
    "faq page renders": (response) => response.status === 200 && response.body.includes("Tripdly"),
  });

  const car = cars[0];
  if (!car) {
    fixtureSkips.add(1, { flow: "car_detail_and_pricing" });
    return;
  }

  const carDetail = safeGet("web", `/cars/${car.slug}?bookingType=DAY`, headers, "car_detail");
  check(carDetail, {
    "car detail renders": (response) =>
      response.status === 200 && response.body.includes("Tripdly"),
  });

  const preview = safeGet(
    "web",
    `/api/booking-pricing-preview?${pricingPreviewQuery(car.id)}`,
    headers,
    "pricing_preview",
  );
  check(preview, {
    "pricing preview is read-only and succeeds": (response) =>
      response.status === 200 &&
      readJson(response, "error") === null &&
      Number.isFinite(readJson(response, "preview.totalAmount")),
  });
}

function runLoadIteration(headers, cars) {
  const home = safeGet("web", "/", headers, "homepage");
  check(home, {
    "homepage renders": (response) => response.status === 200 && response.body.includes("Tripdly"),
  });
  thinkTime();

  const search = safeGet("web", pickRandom(SEARCH_PATHS), headers, "search_page");
  check(search, {
    "search page renders": (response) =>
      response.status === 200 && response.body.includes("Tripdly"),
  });
  thinkTime();

  if (Math.random() < 0.2) {
    const staticPage = safeGet("web", pickRandom(STATIC_PATHS), headers, "static_page");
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

  const carDetail = safeGet("web", `/cars/${car.slug}?bookingType=DAY`, headers, "car_detail");
  check(carDetail, {
    "car detail renders": (response) =>
      response.status === 200 && response.body.includes("Tripdly"),
  });
  thinkTime();

  if (Math.random() < 0.5) {
    const preview = safeGet(
      "web",
      `/api/booking-pricing-preview?${pricingPreviewQuery(car.id)}`,
      headers,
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

function safeGet(surface, path, headers, name) {
  assertAllowed(surface, "GET", path);
  const origin = surface === "web" ? WEB_ORIGIN : API_ORIGIN;
  return http.get(`${origin}${path}`, {
    headers,
    redirects: 0,
    tags: { endpoint: name, surface },
    timeout: "15s",
  });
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
