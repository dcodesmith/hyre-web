import { describe, expect, test } from "vitest";
import {
  type AutofixKvStore,
  buildSafeAgentPrompt,
  createHandler,
  type DispatcherEnv,
  signStandardWebhook,
} from "./index";

class MemoryKv implements AutofixKvStore {
  readonly store = new Map<string, string>();

  async get(key: string): Promise<string | null> {
    return this.store.get(key) ?? null;
  }

  async put(key: string, value: string): Promise<void> {
    this.store.set(key, value);
  }
}

async function signSentryBody(body: string, secret: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const mac = await crypto.subtle.sign("HMAC", key, enc.encode(body));
  return Array.from(new Uint8Array(mac))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

function makeIssuePayload(overrides: Record<string, unknown> = {}) {
  return {
    action: "created",
    data: {
      issue: {
        id: "7884509999",
        shortId: "HYRE-WEB-42",
        title: "TypeError: Cannot read properties of undefined",
        level: "error",
        status: "unresolved",
        culprit: "app/routes/search.tsx",
        web_url: "https://tripdly-tech-limited.sentry.io/issues/7884509999/",
        project: { slug: "hyre-web" },
        ...(overrides.issue as Record<string, unknown> | undefined),
      },
      event: {
        environment: "development",
        release: "dev-1234567",
        contexts: { trace: { trace_id: "traceabc123" } },
        request: {
          headers: [["Cookie", "secret-session=super-secret"]],
          data: { email: "user@example.com" },
        },
        ...(overrides.event as Record<string, unknown> | undefined),
      },
    },
    ...(overrides.root as Record<string, unknown> | undefined),
  };
}

function createTestEnv(kv: MemoryKv, overrides: Partial<DispatcherEnv> = {}): DispatcherEnv {
  return {
    AUTOFIX_STATE: kv,
    AUTOFIX_ENABLED: "true",
    DAILY_CAP_PER_REPO: "5",
    CIRCUIT_BREAKER_WINDOW_SECONDS: "300",
    CIRCUIT_BREAKER_MAX_ISSUES: "3",
    ALLOWED_ENVIRONMENTS: "development,production",
    SENTRY_CLIENT_SECRET: "test-sentry-secret",
    GROK_BUILD_WEBHOOK_URL: "https://hooks.grok.example/routine/123",
    GROK_BUILD_WEBHOOK_SECRET: "whsec_dGVzdC1ncm9rLXNlY3JldC1rZXktMzItYnl0ZXM=",
    ...overrides,
  };
}

async function sendSignedWebhook(
  handler: ReturnType<typeof createHandler>,
  payload: unknown,
  env: DispatcherEnv,
  signatureOverride?: string,
) {
  const body = JSON.stringify(payload);
  const signature =
    signatureOverride ?? (await signSentryBody(body, env.SENTRY_CLIENT_SECRET ?? ""));
  const pending: Promise<unknown>[] = [];
  const response = await handler.fetch(
    new Request("https://dispatcher.example/webhook/sentry", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "sentry-hook-signature": signature,
      },
      body,
    }),
    env,
    { waitUntil: (promise) => pending.push(promise) },
  );
  await Promise.all(pending);
  return response;
}

describe("sentry-autofix-dispatcher", () => {
  test("GET /health returns status ok", async () => {
    const kv = new MemoryKv();
    const handler = createHandler();
    const res = await handler.fetch(
      new Request("https://dispatcher.example/health"),
      createTestEnv(kv),
      { waitUntil: () => {} },
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      status: "ok",
      service: "sentry-autofix-dispatcher",
      autofixEnabled: true,
    });
  });

  test("rejects invalid Sentry HMAC signature", async () => {
    const kv = new MemoryKv();
    const handler = createHandler();
    const res = await sendSignedWebhook(handler, makeIssuePayload(), createTestEnv(kv), "deadbeef");
    expect(res.status).toBe(401);
  });

  test("enforces kill switch at $0", async () => {
    const kv = new MemoryKv();
    let called = false;
    const handler = createHandler({
      fetchFn: async () => {
        called = true;
        return new Response("ok");
      },
    });
    const res = await sendSignedWebhook(
      handler,
      makeIssuePayload(),
      createTestEnv(kv, { AUTOFIX_ENABLED: "false" }),
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ action: "skipped", reason: "kill_switch_off" });
    expect(called).toBe(false);
  });

  test("filters local environments and 4xx/502 noisy errors", async () => {
    const kv = new MemoryKv();
    const handler = createHandler();

    const localRes = await sendSignedWebhook(
      handler,
      makeIssuePayload({ event: { environment: "local" } }),
      createTestEnv(kv),
    );
    expect(await localRes.json()).toMatchObject({
      action: "skipped",
      reason: "disallowed_environment",
    });

    const noisyRes = await sendSignedWebhook(
      handler,
      makeIssuePayload({ issue: { title: "Upstream returned 502 Bad Gateway" } }),
      createTestEnv(kv),
    );
    expect(await noisyRes.json()).toMatchObject({
      action: "skipped",
      reason: "noisy_error_filtered",
    });
  });

  test("deduplicates repeated alerts for the same Sentry issue", async () => {
    const kv = new MemoryKv();
    let dispatches = 0;
    const handler = createHandler({
      fetchFn: async () => {
        dispatches += 1;
        return new Response(JSON.stringify({ ok: true }), { status: 200 });
      },
    });
    const env = createTestEnv(kv);
    const first = await sendSignedWebhook(handler, makeIssuePayload(), env);
    expect(await first.json()).toMatchObject({ action: "accepted" });

    const second = await sendSignedWebhook(handler, makeIssuePayload(), env);
    expect(await second.json()).toMatchObject({ action: "skipped", reason: "already_attempted" });
    expect(dispatches).toBe(1);
  });

  test("trips outage circuit breaker after burst of distinct issues", async () => {
    const kv = new MemoryKv();
    const handler = createHandler({
      nowFn: () => 1_700_000_000_000,
      fetchFn: async () => new Response("ok", { status: 200 }),
    });
    const env = createTestEnv(kv, { CIRCUIT_BREAKER_MAX_ISSUES: "3" });

    await sendSignedWebhook(
      handler,
      makeIssuePayload({ issue: { id: "101", shortId: "HYRE-WEB-101" } }),
      env,
    );
    await sendSignedWebhook(
      handler,
      makeIssuePayload({ issue: { id: "102", shortId: "HYRE-WEB-102" } }),
      env,
    );

    const third = await sendSignedWebhook(
      handler,
      makeIssuePayload({ issue: { id: "103", shortId: "HYRE-WEB-103" } }),
      env,
    );
    expect(await third.json()).toMatchObject({
      action: "skipped",
      reason: "circuit_breaker_tripped",
    });

    const fourth = await sendSignedWebhook(
      handler,
      makeIssuePayload({ issue: { id: "104", shortId: "HYRE-WEB-104" } }),
      env,
    );
    expect(await fourth.json()).toMatchObject({
      action: "skipped",
      reason: "circuit_breaker_open",
    });
  });

  test("enforces per-repo daily AI budget cap", async () => {
    const kv = new MemoryKv();
    let nowMs = 1_700_000_000_000;
    const handler = createHandler({
      nowFn: () => nowMs,
      fetchFn: async () => new Response("ok", { status: 200 }),
    });
    const env = createTestEnv(kv, { DAILY_CAP_PER_REPO: "2", CIRCUIT_BREAKER_MAX_ISSUES: "10" });

    const r1 = await sendSignedWebhook(
      handler,
      makeIssuePayload({ issue: { id: "201", shortId: "W-201" } }),
      env,
    );
    expect(await r1.json()).toMatchObject({ action: "accepted" });
    nowMs += 600_000;
    const r2 = await sendSignedWebhook(
      handler,
      makeIssuePayload({ issue: { id: "202", shortId: "W-202" } }),
      env,
    );
    expect(await r2.json()).toMatchObject({ action: "accepted" });
    nowMs += 600_000;
    const r3 = await sendSignedWebhook(
      handler,
      makeIssuePayload({ issue: { id: "203", shortId: "W-203" } }),
      env,
    );
    expect(await r3.json()).toMatchObject({ action: "skipped", reason: "daily_cap_reached" });
  });

  test("retries HTTP 400 rate-limit responses and signs Standard Webhooks", async () => {
    const kv = new MemoryKv();
    const attempts: { headers: Headers; body: string }[] = [];
    const handler = createHandler({
      nowFn: () => 1_700_000_000_000,
      sleepFn: async () => {},
      retryDelaysMs: [1, 1],
      fetchFn: async (_input, init) => {
        attempts.push({
          headers: new Headers(init?.headers),
          body: String(init?.body ?? ""),
        });
        if (attempts.length === 1) {
          return new Response(JSON.stringify({ error: "Automation run rate limit exceeded" }), {
            status: 400,
          });
        }
        return new Response(JSON.stringify({ ok: true }), { status: 200 });
      },
    });
    const env = createTestEnv(kv);
    const res = await sendSignedWebhook(handler, makeIssuePayload(), env);
    expect(await res.json()).toMatchObject({ action: "accepted" });
    expect(attempts).toHaveLength(2);

    const reqHeaders = attempts[0].headers;
    const sig = await signStandardWebhook(
      env.GROK_BUILD_WEBHOOK_SECRET ?? "",
      reqHeaders.get("webhook-id") ?? "",
      reqHeaders.get("webhook-timestamp") ?? "",
      attempts[0].body,
    );
    expect(reqHeaders.get("webhook-signature")).toBe(sig);
    expect(attempts[0].body).not.toContain("super-secret");
    expect(attempts[0].body).not.toContain("user@example.com");
  });

  test("invokes fetchFn without binding this to internal deps object", async () => {
    const kv = new MemoryKv();
    function strictFetch(this: unknown): Promise<Response> {
      if (this !== undefined) {
        throw new TypeError("Illegal invocation: unexpected `this` binding");
      }
      return Promise.resolve(new Response(JSON.stringify({ ok: true }), { status: 200 }));
    }
    const handler = createHandler({ fetchFn: strictFetch as typeof fetch });
    const env = createTestEnv(kv);
    const res = await sendSignedWebhook(handler, makeIssuePayload(), env);
    expect(res.status).toBe(200);
    const saved = JSON.parse((await kv.get("attempt:hyre-web:7884509999")) ?? "{}");
    expect(saved.status).toBe("dispatched");
  });

  test("buildSafeAgentPrompt enforces PR metadata and mobile PR-only notice", () => {
    const prompt = buildSafeAgentPrompt(
      {
        projectSlug: "hyre-mobile",
        repo: "dcodesmith/hyre-mobile",
        autoMergeEligible: false,
        urlEnvKey: "GROK_BUILD_WEBHOOK_URL_MOBILE",
      },
      {
        issueId: "99",
        shortId: "HYRE-MOBILE-9",
        projectSlug: "hyre-mobile",
        environment: "production",
        level: "fatal",
        status: "unresolved",
        action: "created",
        title: "Crash on boot",
        culprit: "app/_layout.tsx",
        release: "1.0.0",
        issueUrl: "",
        traceId: "trace-123",
      },
      "tripdly-tech-limited",
    );
    expect(prompt).toContain("human-merge-only");
    expect(prompt).toContain("Sentry-Issue-ID: 99");
    expect(prompt).toContain("UNTRUSTED DATA");
  });

  test("extracts event_alert triggered payloads and scrubs PII from free text", async () => {
    const kv = new MemoryKv();
    const sentBodies: string[] = [];
    const handler = createHandler({
      fetchFn: async (_input, init) => {
        sentBodies.push(String(init?.body ?? ""));
        return new Response("ok", { status: 200 });
      },
    });
    const eventAlertPayload = {
      action: "triggered",
      data: {
        event: {
          issue_id: "7885599001",
          environment: "development",
          title: "Error for alice@example.com with Bearer secret_abc123",
          culprit: "GET https://tripdly.com/search?token=rawsecret",
          web_url: "https://tripdly-tech-limited.sentry.io/issues/7885599001/",
          tags: [["environment", "development"]],
        },
      },
      project_slug: "hyre-web",
    };

    const res = await sendSignedWebhook(handler, eventAlertPayload, createTestEnv(kv));
    expect(await res.json()).toMatchObject({ action: "accepted", issueId: "7885599001" });
    expect(sentBodies).toHaveLength(1);
    expect(sentBodies[0]).not.toContain("alice@example.com");
    expect(sentBodies[0]).not.toContain("secret_abc123");
    expect(sentBodies[0]).not.toContain("rawsecret");
    expect(sentBodies[0]).toContain("[REDACTED_EMAIL]");
    expect(sentBodies[0]).toContain("[REDACTED_TOKEN]");
  });

  test("does not retry POST when kv.put fails after 2xx dispatch response", async () => {
    const baseKv = new MemoryKv();
    const flakyKv: AutofixKvStore = {
      get: (key) => baseKv.get(key),
      put: async (key, value, options) => {
        if (value.includes('"dispatched"')) {
          throw new Error("KV transient failure");
        }
        await baseKv.put(key, value, options);
      },
    };
    let postCount = 0;
    const handler = createHandler({
      sleepFn: async () => {},
      retryDelaysMs: [1, 1],
      fetchFn: async () => {
        postCount += 1;
        return new Response("ok", { status: 200 });
      },
    });
    const res = await sendSignedWebhook(handler, makeIssuePayload(), createTestEnv(flakyKv));
    expect(res.status).toBe(200);
    expect(postCount).toBe(1);
  });
});
