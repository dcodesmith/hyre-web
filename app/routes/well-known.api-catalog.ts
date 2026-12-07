import { env } from "cloudflare:workers";

import {
  API_CATALOG_CONTENT_TYPE,
  buildApiCatalogJson,
  resolvePublicApiOrigin,
} from "~/seo/agent-discovery";

const API_CATALOG_CACHE_CONTROL = "public, max-age=3600, s-maxage=3600";

export function loader() {
  const apiOrigin = resolvePublicApiOrigin(env.API_ORIGIN);

  return new Response(buildApiCatalogJson(apiOrigin), {
    headers: {
      "Content-Type": API_CATALOG_CONTENT_TYPE,
      "Cache-Control": API_CATALOG_CACHE_CONTROL,
    },
  });
}
