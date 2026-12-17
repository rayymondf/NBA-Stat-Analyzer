import devServer from "@hono/vite-dev-server";
import tailwindcss from "@tailwindcss/vite";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [
    tanstackRouter({
      target: "react",
      routesDirectory: "src/web/routes",
      generatedRouteTree: "src/web/routeTree.gen.ts",
      autoCodeSplitting: true,
    }),
    react(),
    tailwindcss(),
    // In dev, Vite forwards /api/* to the Hono app so everything runs on one port.
    devServer({ entry: "src/server/app.ts", exclude: [/^(?!\/api).*/] }),
  ],
  server: { port: 8000 },
  build: { outDir: "dist/client" },
});
