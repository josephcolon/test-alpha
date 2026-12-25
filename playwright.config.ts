import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end suite (PLAN.md, order of work step 4). Runs the production build
 * through `vite preview`, the way the installed PWA serves it.
 *
 *   RH_PORT    port for the preview server (default 4173)
 *   RH_OUTDIR  optional build directory (default dist/), so a run can build
 *              without touching a dist/ another process is serving
 *   RH_RESULTS optional results directory (default test-results/e2e): each run
 *              empties its own, so runs side by side need one each
 *
 * The preview (and a build into its own RH_OUTDIR) passes --bypass-lock: Vite
 * otherwise refuses to start a second
 * preview of this project while another one (on another port) is running.
 * An existing server on RH_PORT is reused outside CI, so pick a free port.
 *
 * Projects: "webkit" runs every spec not tagged @chromium (WebKit automation is
 * single-touch); "chromium-touch" runs only specs tagged @chromium, for true
 * multi-touch through CDP touch events (decision 21).
 */
const PORT = Number(process.env.RH_PORT ?? 4173);
const OUT = process.env.RH_OUTDIR ? ` --outDir ${JSON.stringify(process.env.RH_OUTDIR)}` : '';
const BUILD_FLAGS = process.env.RH_OUTDIR ? `${OUT} --emptyOutDir --bypass-lock` : '';
const BASE = `http://localhost:${PORT}/road-home/`;
const CI = !!process.env.CI;

export default defineConfig({
  testDir: 'tests/e2e',
  outputDir: process.env.RH_RESULTS ?? 'test-results/e2e',
  fullyParallel: true,
  forbidOnly: CI,
  workers: 2,
  retries: 0,
  // A full trip at ?fast=1 takes 25-60 s; wrong inputs and the 1920x1080 stage take longer.
  timeout: 300_000,
  expect: { timeout: 10_000 },
  reporter: CI ? [['list'], ['html', { outputFolder: 'test-results/report', open: 'never' }]] : [['list']],
  use: {
    baseURL: BASE,
    trace: 'off',
    screenshot: 'only-on-failure',
    video: 'off',
    actionTimeout: 10_000,
    navigationTimeout: 20_000,
  },
  projects: [
    {
      name: 'webkit',
      grepInvert: /@chromium/,
      use: { ...devices['Desktop Safari'], viewport: { width: 844, height: 390 }, hasTouch: true, deviceScaleFactor: 1 },
    },
    {
      name: 'chromium-touch',
      grep: /@chromium/,
      use: { ...devices['Desktop Chrome'], viewport: { width: 844, height: 390 }, hasTouch: true, deviceScaleFactor: 1 },
    },
  ],
  webServer: {
    command: `npx vite build${BUILD_FLAGS} && npx vite preview --port ${PORT} --strictPort --bypass-lock${OUT}`,
    url: BASE,
    reuseExistingServer: !CI,
    timeout: 120_000,
    stdout: 'ignore',
    stderr: 'pipe',
    env: { VITE_CONFIG_NATIVE_IGNORE_WARNING: 'true' },
  },
});
