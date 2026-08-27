import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { createApiMiddleware } from "./server/api";

// Serves the local SQLite-backed REST API under /api/* directly from the Vite
// dev server, so `npm run dev` is the only command needed.
function localApiPlugin(): Plugin {
  return {
    name: "local-api",
    configureServer(server) {
      server.middlewares.use("/api", createApiMiddleware());
    },
  };
}

// https://vitejs.dev/config/
//
// No third-party build plugins: the app talks only to its own SQLite API on
// this machine. Previously this config loaded `lovable-tagger` (injected
// data-lov-* attributes into the DOM) and `@lovable.dev/mcp-js` (published an
// MCP endpoint and reported usage to api.lovable.dev). Both are gone.
export default defineConfig({
  server: {
    host: "::",
    port: 8080,
  },
  plugins: [react(), localApiPlugin()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});

