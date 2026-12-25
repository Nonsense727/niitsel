import { defineConfig, devices } from "@playwright/test";

const ci = Boolean(process.env.CI);

/**
 * Runs against production builds: `make e2e` builds the web app first. The ports differ from
 * `make dev`, so both can run at the same time.
 */
export default defineConfig({
  testDir: "e2e",
  outputDir: "test-results",
  // No test shares state with another: the API stores nothing and every test has its own browser.
  fullyParallel: true,
  workers: 4,
  forbidOnly: ci,
  retries: ci ? 1 : 0,
  reporter: ci ? [["github"], ["html", { open: "never" }]] : "list",
  use: { baseURL: "http://127.0.0.1:3100", locale: "mn-MN", trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "phone", use: { ...devices["Pixel 7"], viewport: { width: 390, height: 844 } } },
  ],
  webServer: [
    {
      command: "uv run --frozen uvicorn niitsel.main:app --port 8100 --no-access-log",
      cwd: "../api",
      url: "http://127.0.0.1:8100/api/health",
      reuseExistingServer: false,
    },
    {
      command: "pnpm exec next start --port 3100",
      url: "http://127.0.0.1:3100",
      reuseExistingServer: false,
    },
  ],
});
