import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { defineConfig } from "@playwright/test";

const url = "http://localhost:3311";

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  workers: 3,
  forbidOnly: Boolean(process.env.CI),
  use: { baseURL: url, channel: "chrome", trace: "retain-on-failure" },
  webServer: {
    command: "npm run build && npm start -- -p 3311",
    url,
    timeout: 120_000,
    // A fresh, empty database for every run.
    env: { DATA_DIR: join(mkdtempSync(join(tmpdir(), "drafts-")), "db"), DATABASE_URL: "" },
  },
});
