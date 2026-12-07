import { env } from "cloudflare:workers";

import { buildLlmsTxt, resolvePublicApiOrigin } from "~/seo/agent-discovery";
import { SITE_ORIGIN } from "~/seo/metadata";

const LLMS_CACHE_CONTROL = "public, max-age=3600, s-maxage=3600";

export function loader() {
  const origin = env.APP_ENV === "production" ? SITE_ORIGIN : env.APP_ORIGIN || SITE_ORIGIN;
  const apiOrigin = resolvePublicApiOrigin(env.API_ORIGIN);

  return new Response(buildLlmsTxt(origin, apiOrigin), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": LLMS_CACHE_CONTROL,
    },
  });
}
