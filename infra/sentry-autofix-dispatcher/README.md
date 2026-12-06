# Sentry Autofix Dispatcher (`sentry-autofix-dispatcher`)

Thin Cloudflare Worker gatekeeper (`$0` pre-spawn filter) sitting between **Sentry Alerts** and **Grok Build** (formerly Cursor) Cloud Agents for:
- `dcodesmith/hyre-web`
- `dcodesmith/hyre-worker-nestjs`
- `dcodesmith/hyre-mobile`

## Endpoints
- `GET /health` — liveness & `AUTOFIX_ENABLED` kill-switch state
- `POST /webhook/sentry` — verifies `sentry-hook-signature`, filters noise, enforces per-issue dedupe + daily cap + outage circuit breaker in KV (`AUTOFIX_STATE`), strips raw PII, and dispatches asynchronously via `ctx.waitUntil` (retrying HTTP `400` rate-limit errors, `429`, and `5xx`).

## Secrets Setup
Run from `/Users/afees/Projects/hyre-web`:

```bash
# Required: Sentry Internal Integration Client Secret
pnpm exec wrangler secret put -c infra/sentry-autofix-dispatcher/wrangler.jsonc SENTRY_CLIENT_SECRET

# Required: Grok Build Automation Webhook URL & Signing Secret (whsec_... or Bearer token)
pnpm exec wrangler secret put -c infra/sentry-autofix-dispatcher/wrangler.jsonc GROK_BUILD_WEBHOOK_URL
pnpm exec wrangler secret put -c infra/sentry-autofix-dispatcher/wrangler.jsonc GROK_BUILD_WEBHOOK_SECRET

# Optional per-repo overrides (if using separate Automations per repo)
pnpm exec wrangler secret put -c infra/sentry-autofix-dispatcher/wrangler.jsonc GROK_BUILD_WEBHOOK_URL_WEB
pnpm exec wrangler secret put -c infra/sentry-autofix-dispatcher/wrangler.jsonc GROK_BUILD_WEBHOOK_URL_API
pnpm exec wrangler secret put -c infra/sentry-autofix-dispatcher/wrangler.jsonc GROK_BUILD_WEBHOOK_URL_MOBILE

# Optional: enables live GitHub open-PR dedupe in addition to KV dedupe
pnpm exec wrangler secret put -c infra/sentry-autofix-dispatcher/wrangler.jsonc GITHUB_TOKEN
```

## Kill Switch
Set `"AUTOFIX_ENABLED": "false"` in `wrangler.jsonc` and redeploy (or override in Cloudflare dashboard).
