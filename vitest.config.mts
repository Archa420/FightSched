import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./", import.meta.url)) },
  },
  test: {
    include: ["tests/unit/**/*.test.ts"],
    // Run in a non-Riga zone so tests prove formatting never depends on the host TZ.
    env: { TZ: "America/New_York" },
  },
});
