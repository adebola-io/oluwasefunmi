import { defineConfig } from "vite";
import path from "node:path";
import { cloudflare } from "@cloudflare/vite-plugin";
import { retend } from "retend-web/plugins/vite";
import { retendSSG } from "retend-server/plugin";
import tailwindcss from "@tailwindcss/vite";
import mdx from "@mdx-js/rollup";

// Blank slate: only the home page is prerendered. Add routes here as
// pages are rebuilt.
const pages = ["/"];

export default defineConfig({
  server: {
    allowedHosts: ["portfolio-test.exe.xyz", ".exe.xyz"],
  },
  resolve: {
    alias: { "@": path.resolve(__dirname, "./source") },
  },
  // Retend's static build renders pages with a dev ("serve") environment,
  // where Vite names CSS-module classes differently than in the client build.
  // One fixed pattern keeps the prerendered HTML matching the shipped CSS.
  css: {
    modules: { generateScopedName: "[name]_[local]_[hash:base64:5]" },
  },
  plugins: [
    tailwindcss(),
    { enforce: "pre", ...mdx({ jsxImportSource: "retend" }) },
    retend(),
    retendSSG({
      pages,
      routerModulePath: "./source/app/router.tsx",
    }),
    cloudflare(),
  ],
});
