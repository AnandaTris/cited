import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    // Mirrors the `@/*` path alias in tsconfig.json.
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    // No DB, no network, no API key: anything that reads process.env must be
    // stubbed by the test that needs it, never inherited from the shell.
    env: { DATABASE_URL: "", ANTHROPIC_API_KEY: "" },
    coverage: {
      provider: "v8",
      include: ["src/lib/**/*.ts"],
      exclude: ["src/lib/db/migrate.ts"],
    },
  },
});
