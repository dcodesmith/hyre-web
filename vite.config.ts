import { cloudflare } from "@cloudflare/vite-plugin";
import { reactRouter } from "@react-router/dev/vite";
import { sentryReactRouter } from "@sentry/react-router/vite";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

const sentryAuthToken = process.env.SENTRY_AUTH_TOKEN?.trim();
const sentryOrg = process.env.SENTRY_ORG?.trim();
const sentryProject = process.env.SENTRY_PROJECT?.trim();
const sentryRelease = process.env.SENTRY_RELEASE?.trim();
const sentryUploadEnabled = Boolean(sentryAuthToken && sentryOrg && sentryProject);

export default defineConfig(async (config) => {
  const basePlugins = [
    cloudflare({ viteEnvironment: { name: "ssr" } }),
    tailwindcss(),
    reactRouter(),
  ];

  const sentryPlugins = sentryUploadEnabled
    ? await sentryReactRouter(
        {
          org: sentryOrg,
          project: sentryProject,
          authToken: sentryAuthToken,
          ...(sentryRelease ? { release: { name: sentryRelease } } : {}),
          sourcemaps: {
            filesToDeleteAfterUpload: ["./build/**/*.map"],
          },
        },
        config,
      )
    : [];

  return {
    ...(sentryUploadEnabled ? { build: { sourcemap: "hidden" as const } } : {}),
    plugins: [...basePlugins, ...sentryPlugins],
    optimizeDeps: {
      include: [
        "@tanstack/react-table",
        "class-variance-authority",
        "cn",
        "lucide-react",
        "radix-ui",
      ],
    },
    resolve: {
      dedupe: ["react", "react-dom"],
      tsconfigPaths: true,
    },
  };
});
