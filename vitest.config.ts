import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    tsconfigPaths: true,
  },
  test: {
    environment: "node",
    include: [
      "app/**/*.test.ts",
      "scripts/**/*.test.mjs",
      "infra/**/*.test.ts",
      ".github/scripts/**/*.test.mjs",
    ],
  },
});
