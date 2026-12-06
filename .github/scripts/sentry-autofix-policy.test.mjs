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

  test("rejects deleted test files and unexecuted spec/tsx test paths", () => {
    const deletedTest = evaluateAutofixPolicy({
      isDraft: false,
      branchName: "fix/sentry-hyre-web-42",
      files: [
        { path: "app/routes/search.tsx", additions: 5, deletions: 2, status: "M" },
        { path: "app/routes/search.test.ts", additions: 0, deletions: 20, status: "D" },
      ],
    });
    expect(deletedTest.eligible).toBe(false);
    expect(deletedTest.reasons.join(" ")).toContain("test file");

    for (const unexecutedPath of ["app/routes/search.test.tsx", "app/routes/search.spec.ts"]) {
      const result = evaluateAutofixPolicy({
        isDraft: false,
        branchName: "fix/sentry-hyre-web-42",
        files: [
          { path: "app/routes/search.tsx", additions: 5, deletions: 2, status: "M" },
          { path: unexecutedPath, additions: 15, deletions: 0, status: "A" },
        ],
      });
      expect(result.eligible, `Expected ${unexecutedPath} to be rejected`).toBe(false);
    }
  });

  test("blocks protected path renames represented via --no-renames delete+add", () => {
    const result = evaluateAutofixPolicy({
      isDraft: false,
      branchName: "fix/sentry-hyre-web-42",
      files: [
        { path: "workers/app.ts", additions: 0, deletions: 40, status: "D" },
        { path: "app/app.ts", additions: 40, deletions: 0, status: "A" },
        { path: "app/app.test.ts", additions: 12, deletions: 0, status: "A" },
      ],
    });
    expect(result.eligible).toBe(false);
    expect(result.stats.blockedFiles).toEqual(["workers/app.ts"]);
  });
});
