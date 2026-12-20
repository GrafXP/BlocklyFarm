import { defineConfig, devices } from "@playwright/test";

// Browsertests für das, was node nicht prüfen kann: Blockly und Three.js
// zusammen in einer Seite. Wie in BlocklyGame gegen den gebauten Stand, auf
// einem eigenen Port; Chromium und WebKit am Rechner und WebKit als iPad im
// Querformat mit Touch. Ein echtes iPad muss man trotzdem selbst ausprobieren.
const PORT = 4183;

export default defineConfig({
  testDir: "e2e",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  workers: 2,
  reporter: [["list"]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
    locale: "de-DE",
    reducedMotion: "reduce",
  },
  webServer: {
    command: `npm run build && npm run preview -- --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
    timeout: 120_000,
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    { name: "webkit", use: { ...devices["Desktop Safari"], viewport: { width: 1440, height: 900 } } },
    { name: "ipad", use: { ...devices["iPad Pro 11 landscape"] } },
  ],
});
