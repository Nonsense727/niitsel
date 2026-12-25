import { defineConfig, devices } from "@playwright/test";

const ci = Boolean(process.env.CI);

/** Runs against production builds: `make e2e` builds the web app first. */
export default defineConfig({
  testDir: "e2e",
  outputDir: "test-results",
  workers: 1,
  forbidOnly: ci,
  retries: ci ? 1 : 0,
  reporter: ci ? [["github"], ["html", { open: "never" }]] : "list",
  use: { baseURL: "http://127.0.0.1:3000", locale: "mn-MN", trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "phone", use: { ...devices["Pixel 7"], viewport: { width: 390, height: 844 } } },
  ],
  webServer: [
    {
      command: "uv run --frozen uvicorn niitsel.main:app --port 8000 --no-access-log",
      cwd: "../api",
      url: "http://127.0.0.1:8000/api/health",
      reuseExistingServer: false,
    },
    {
      command: "pnpm exec next start --port 3000",
      url: "http://127.0.0.1:3000",
      reuseExistingServer: false,
    },
  ],
});
