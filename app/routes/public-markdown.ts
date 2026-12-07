import { env } from "cloudflare:workers";
import type { LoaderFunctionArgs } from "react-router";

import { HTTP_STATUS } from "~/api/http-status";
import {
  MARKDOWN_CONTENT_TYPE,
  renderPublicPageMarkdown,
  resolvePublicApiOrigin,
} from "~/seo/agent-discovery";
import { SITE_ORIGIN } from "~/seo/metadata";

const MARKDOWN_CACHE_CONTROL = "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400";

export function loader({ request }: LoaderFunctionArgs) {
  const pathname = new URL(request.url).pathname;
  const origin = env.APP_ENV === "production" ? SITE_ORIGIN : env.APP_ORIGIN || SITE_ORIGIN;
  const apiOrigin = resolvePublicApiOrigin(env.API_ORIGIN);
  const body = renderPublicPageMarkdown(pathname, origin, apiOrigin);

  if (!body) {
    return new Response("Not Found", { status: HTTP_STATUS.NOT_FOUND });
  }

  return new Response(body, {
    headers: {
      "Content-Type": MARKDOWN_CONTENT_TYPE,
      "Cache-Control": MARKDOWN_CACHE_CONTROL,
      Vary: "Accept",
    },
  });
}
