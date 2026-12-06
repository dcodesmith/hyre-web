import { describe, expect, test } from "vitest";
import { evaluateAutofixPolicy } from "./sentry-autofix-policy.mjs";

describe("hyre-web sentry-autofix-policy", () => {
  test("allows small low-risk bug fix with regression test", () => {
    const result = evaluateAutofixPolicy({
      isDraft: false,
      branchName: "fix/sentry-hyre-web-42",
      files: [
        { path: "app/routes/search.tsx", additions: 6, deletions: 2 },
        { path: "app/routes/search.test.ts", additions: 18, deletions: 0 },
      ],
    });
    expect(result.eligible).toBe(true);
    expect(result.reasons).toEqual([]);
  });

  test("rejects PR without a regression test", () => {
    const result = evaluateAutofixPolicy({
      isDraft: false,
      branchName: "fix/sentry-hyre-web-42",
      files: [{ path: "app/routes/search.tsx", additions: 6, deletions: 2 }],
    });
    expect(result.eligible).toBe(false);
    expect(result.reasons.join(" ")).toContain("test file");
  });

  test("rejects Draft PRs and oversized diffs", () => {
    const result = evaluateAutofixPolicy({
      isDraft: true,
      branchName: "fix/sentry-hyre-web-42",
      files: [
        { path: "app/a.ts", additions: 80, deletions: 0 },
        { path: "app/b.test.ts", additions: 80, deletions: 0 },
      ],
    });
    expect(result.eligible).toBe(false);
    expect(result.reasons.join(" ")).toContain("Draft");
    expect(result.reasons.join(" ")).toContain("exceeds cap");
  });

  test("blocks sensitive paths: auth, billing, workers, workflow, and sentry", () => {
    for (const sensitivePath of [
      ".github/workflows/ci.yml",
      "workers/app.ts",
      "app/observability/sentry.server.ts",
      "app/auth/session.server.ts",
      "app/billing/stripe.ts",
      "package.json",
    ]) {
      const result = evaluateAutofixPolicy({
        isDraft: false,
        branchName: "fix/sentry-hyre-web-42",
        files: [
          { path: sensitivePath, additions: 3, deletions: 1 },
          { path: "app/fix.test.ts", additions: 10, deletions: 0 },
        ],
      });
      expect(result.eligible, `Expected ${sensitivePath} to be blocked`).toBe(false);
    }
  });
});
