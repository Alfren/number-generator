import { defineConfig } from "vite";
import preact from "@preact/preset-vite";

// GitHub Pages serves this repository from a project URL:
// https://<user>.github.io/number-generator/
// Override VITE_BASE_PATH for a custom domain or root deployment.
const base = process.env.VITE_BASE_PATH || "/number-generator/";

const productionCsp = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'none'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join("; ");

/**
 * The dev server needs inline styles and a websocket for Vite's HMR client.
 * Only inject the strict policy into production builds.
 */
function productionCspPlugin() {
  return {
    name: "number-draw-production-csp",
    apply: "build",
    transformIndexHtml() {
      return [
        {
          tag: "meta",
          attrs: {
            "http-equiv": "Content-Security-Policy",
            content: productionCsp,
          },
          injectTo: "head-prepend",
        },
      ];
    },
  };
}

export default defineConfig(({ mode }) => ({
  base: mode === "production" ? base : "/",
  plugins: [preact(), productionCspPlugin()],
  build: {
    outDir: "dist",
    modulePreload: { polyfill: false },
  },
  server: {
    host: "0.0.0.0",
    port: 5173,
    strictPort: true,
  },
  preview: {
    host: "0.0.0.0",
    port: 4173,
  },
}));
