import {
  isRouteErrorResponse,
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
} from "react-router";

import { HTTP_STATUS } from "~/api/http-status";
import { ForbiddenPage } from "~/components/errors/forbidden-page";
import { NotFoundPage } from "~/components/errors/not-found-page";
import { ServerErrorPage } from "~/components/errors/server-error-page";
import type { Route } from "./+types/root";
import appStylesheetUrl from "./app.css?url";

const GOOGLE_FONTS_URL =
  "https://fonts.googleapis.com/css2?family=Dancing+Script:wght@700&family=Geist:wght@400;500;600&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap";

export const links: Route.LinksFunction = () => [
  { rel: "stylesheet", href: appStylesheetUrl },
  { rel: "icon", href: "/logo.svg", type: "image/svg+xml" },
  { rel: "apple-touch-icon", href: "/apple-touch-icon.svg" },
  { rel: "preconnect", href: "https://fonts.googleapis.com" },
  {
    rel: "preconnect",
    href: "https://fonts.gstatic.com",
    crossOrigin: "anonymous",
  },
];

interface LayoutProps {
  readonly children: React.ReactNode;
}

export function Layout({ children }: LayoutProps) {
  return (
    <html lang="en" className="h-full" data-theme="tripdly">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <Meta />
        <Links />
        <link
          id="google-fonts"
          rel="stylesheet"
          media="print"
          href={GOOGLE_FONTS_URL}
          suppressHydrationWarning
        />
        <script
          // biome-ignore lint/security/noDangerouslySetInnerHtml: non-blocking font stylesheet activation
          dangerouslySetInnerHTML={{
            __html:
              "var l=document.getElementById('google-fonts');if(l){l.onload=function(){l.media='all'};if(l.sheet)l.media='all';}",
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
