import { defineConfig } from "vite";
import path from "node:path";
import fs from "node:fs";
import { cloudflare } from "@cloudflare/vite-plugin";
import { retend } from "retend-web/plugins/vite";
import { retendSSG } from "retend-server/plugin";
import tailwindcss from "@tailwindcss/vite";
import mdx from "@mdx-js/rollup";

const notes = fs.existsSync("./source/content/notes")
  ? fs
      .readdirSync("./source/content/notes")
      .map((name) => `/random-notes/${name}`)
  : [];

const pages = [
  "/",
  "/playground",
  "/playground/curved-css-solid",
  "/playground/ripple-effect",
  "/playground/three-dimensional-marquee",
  "/playground/css-keyboard",
  "/playground/wallets",
  "/playground/vinyl-player",
  "/playground/painting-wheel",
  "/playground/glasses",
  "/playground/movie-canvas",
  "/playground/postcards",
  "/random-notes",
  "/works",
  "/bookmarks",
  "/font",
  ...notes,
];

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
