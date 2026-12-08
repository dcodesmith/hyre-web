import { useEffect } from "react";
import {
  isRouteErrorResponse,
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
  useRouteLoaderData,
} from "react-router";

import { HTTP_STATUS } from "~/api/http-status";
import { ForbiddenPage } from "~/components/errors/forbidden-page";
import { NotFoundPage } from "~/components/errors/not-found-page";
import { ServerErrorPage } from "~/components/errors/server-error-page";
import { getPublicSentryConfigFromWorkerEnv } from "~/observability/sentry.server";
import { reportClientError } from "~/observability/sentry-bootstrap.client";
import type { Route } from "./+types/root";
import appStylesheetUrl from "./app.css?url";

const GOOGLE_FONTS_URL =
  "https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap";

export const links: Route.LinksFunction = () => [
  { rel: "stylesheet", href: appStylesheetUrl },
  { rel: "icon", href: "/favicon.ico", sizes: "48x48" },
  { rel: "icon", href: "/icon.svg", type: "image/svg+xml" },
  { rel: "apple-touch-icon", href: "/apple-touch-icon.png", sizes: "180x180" },
  { rel: "manifest", href: "/site.webmanifest" },
  { rel: "preconnect", href: "https://fonts.googleapis.com" },
  {
    rel: "preconnect",
    href: "https://fonts.gstatic.com",
    crossOrigin: "anonymous",
  },
];

export async function loader() {
  return {
    sentry: getPublicSentryConfigFromWorkerEnv(),
  };
}

export function shouldRevalidate() {
  return false;
}

interface LayoutProps {
  readonly children: React.ReactNode;
}

export function Layout({ children }: LayoutProps) {
  const rootData = useRouteLoaderData<typeof loader>("root");

  return (
    <html lang="en" className="h-full" data-theme="tripdly">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="theme-color" content="#000000" />
        {rootData?.sentry ? (
          <meta name="tripdly-sentry" content={JSON.stringify(rootData.sentry)} />
        ) : null}
        <Meta />
        <Links />
        <script
          // biome-ignore lint/security/noDangerouslySetInnerHtml: defer webfont stylesheet activation until after load so FCP/LCP are never blocked
          dangerouslySetInnerHTML={{
            __html: `window.addEventListener('load',function(){var l=document.createElement('link');l.rel='stylesheet';l.href='${GOOGLE_FONTS_URL}';document.head.appendChild(l);},{once:true});`,
          }}
        />
        <noscript>
          <link rel="stylesheet" href={GOOGLE_FONTS_URL} />
        </noscript>
      </head>
      <body className="h-full bg-background">
        {children}
        <ScrollRestoration />
        <Scripts />
        {import.meta.env.PROD ? (
          <script
            defer
            src="https://static.cloudflareinsights.com/beacon.min.js"
            data-cf-beacon='{"token": "209e0e522608474a954b477dbb1f26de"}'
          />
        ) : null}
      </body>
    </html>
  );
}

export default function App() {
  return <Outlet />;
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  useEffect(() => {
    if (isRouteErrorResponse(error) && error.status < HTTP_STATUS.INTERNAL_SERVER_ERROR) {
      return;
    }

    reportClientError(error, { source: "root-error-boundary" });
  }, [error]);

  if (isRouteErrorResponse(error)) {
    if (error.status === HTTP_STATUS.NOT_FOUND) {
      return <NotFoundPage />;
    }
    if (error.status === HTTP_STATUS.FORBIDDEN) {
      return <ForbiddenPage />;
    }

    return (
      <ServerErrorPage
        status={error.status}
        details={error.statusText}
        showDetails={import.meta.env.DEV}
      />
    );
  }

  return (
    <ServerErrorPage
      details={error instanceof Error ? error.message : undefined}
      showDetails={import.meta.env.DEV}
    />
  );
}
