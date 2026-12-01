import { defineConfig, devices } from "@playwright/test";

import { e2eS3Port, e2eStorageEnv } from "./support/storage-env";

const port = Number(process.env.PLAYWRIGHT_PORT ?? 3100);
const baseURL = `http://127.0.0.1:${String(port)}`;

// File storage (S15) goes to the local S3 stand-in, never a real bucket (support/storage-env.ts).
const s3Port = e2eS3Port;
const storageEnv = e2eStorageEnv;

// CI splits the suite over several jobs: PLAYWRIGHT_SHARD="2/4" runs the second of four slices.
// Each job has its own Supabase stack, build and storage state, so shards share nothing.
const shardSetting = process.env.PLAYWRIGHT_SHARD ?? "";
const shardMatch = /^(\d+)\/(\d+)$/.exec(shardSetting);
if (shardSetting !== "" && !shardMatch) {
  throw new Error('PLAYWRIGHT_SHARD must look like "2/4"');
}
const shard = shardMatch ? { current: Number(shardMatch[1]), total: Number(shardMatch[2]) } : null;

// Signed-in browser state saved by setup/signed-in.setup.ts (ignored by Git).
const storageState = "playwright/.auth/user.json";

// Smoke tests run against the production build of apps/web (`pnpm test:e2e` builds it first).
// They need a Supabase Auth to sign in with: the local Supabase stack in CI, or
// `pnpm test:e2e:fallback` without Docker (docs/development.md).
export default defineConfig({
  testDir: ".",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  // The default 30 s limit is too tight on the shared CI runner (2 workers beside the production
  // build and the local Supabase stack): different long specs timed out in each run, always on a
  // 5 s assertion wait, never on a wrong value. Assertion waits keep their own limits.
  timeout: 60_000,
  // The 5 s default assertion wait is as tight: on the loaded runner a save followed by a page
  // change, an upload finishing or a mail arriving regularly took longer, and a different spec
  // failed in each run, always on a "not found yet" wait and never on a wrong value. A passing
  // assertion returns as soon as it holds, so this only lets slow-but-correct steps finish.
  expect: { timeout: 15_000 },
  retries: 0,
  shard,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL,
    trace: "retain-on-failure",
  },
  projects: [
    { name: "setup", testMatch: /setup\/.*\.setup\.ts$/ },
    {
      name: "chromium",
      testMatch: /specs\/.*\.spec\.ts$/,
      dependencies: ["setup"],
      use: { ...devices["Desktop Chrome"], storageState },
    },
    // Google sign-in (S08) needs the stand-in Google that only `pnpm test:e2e:fallback` runs
    // (tests/e2e/scripts/fake-google.ts); CI runs it in its own job.
    ...(process.env.PLAYWRIGHT_FAKE_GOOGLE === "1"
      ? [
          {
            name: "google",
            testMatch: /google\/.*\.spec\.ts$/,
            use: { ...devices["Desktop Chrome"] },
          },
        ]
      : []),
  ],
  webServer: [
    {
      command: "pnpm --filter @madeora/s3-stand-in start",
      port: s3Port,
      reuseExistingServer: false,
      timeout: 30_000,
      env: { ...storageEnv, NEXT_PUBLIC_APP_URL: baseURL },
    },
    {
      command: `pnpm --filter @madeora/web exec next start --hostname 127.0.0.1 --port ${String(port)}`,
      url: `${baseURL}/sign-in`,
      reuseExistingServer: false,
      timeout: 60_000,
      // Synthetic, non-secret values: tests never use real service configuration. The Supabase
      // values point at the local stack (CI) or the fallback, never a hosted project.
      env: {
        APP_ENV: "test",
        NEXT_PUBLIC_APP_URL: baseURL,
        NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:
          process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "",
        // Invitation emails (S10) go to the same local mail catcher as the auth emails.
        EMAIL_TRANSPORT: "mailpit",
        MAILPIT_URL: process.env.PLAYWRIGHT_MAILPIT_URL ?? "http://127.0.0.1:54324",
        EMAIL_FROM: "Madeora Test <no-reply@madeora.test>",
        ...storageEnv,
        // Only the finalize step uses it (ADR 0019); the local stack's own throwaway key.
        SUPABASE_SERVICE_ROLE_KEY: process.env.E2E_SERVICE_ROLE_KEY ?? "",
      },
    },
  ],
});
