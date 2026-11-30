import { defineConfig } from "@trigger.dev/sdk/v3";

/**
 * Trigger.dev v3 project config. The scheduled jobs live in src/trigger/.
 */
export default defineConfig({
  project: process.env.TRIGGER_PROJECT_REF ?? "proj_azvojbdsrrcghwgjtwzm",
  dirs: ["./src/trigger"],
  maxDuration: 600,
  retries: {
    default: {
      maxAttempts: 3,
      minTimeoutInMs: 1000,
      maxTimeoutInMs: 30000,
      factor: 2,
    },
  },
});
