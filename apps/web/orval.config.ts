import { defineConfig } from "orval";

export default defineConfig({
  api: {
    input: "../api/openapi.json",
    output: {
      mode: "tags-split",
      client: "fetch",
      target: "src/lib/api/gen/api.ts",
      schemas: "src/lib/api/gen/models",
      clean: true,
    },
  },
});
