import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    extensions: [".js", ".jsx", ".ts", ".tsx"],
  },
  test: {
    include: ["frontend/**/*.test.js"],
    environment: "node",
  },
});
