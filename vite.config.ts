/// <reference types="vitest/config" />
import { execSync } from "node:child_process";
import { copyFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import preact from "@preact/preset-vite";
import { defineConfig, type Plugin } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";
import { withCsp } from "./scripts/csp.mjs";

const APP_VERSION: string = JSON.parse(readFileSync(resolve(import.meta.dirname, "package.json"), "utf8")).version ?? "0.0.0";
const APP_COMMIT = (() => {
  try {
    return execSync("git rev-parse --short HEAD", { cwd: import.meta.dirname, stdio: ["ignore", "pipe", "ignore"] })
      .toString()
      .trim();
  } catch {
    return "dev";
  }
})();

const OUTPUT_NAME = "NP3-Lab.html";
/** The hosted web version (npm run build:web → dist-web/, served by Firebase Hosting). */
const WEB = process.env.VITE_WEB === "1";

/** Add the CSP, then copy dist/index.html to NP3-Lab.html while preserving index.html for Tauri. */
function renameOutput(): Plugin {
  return {
    name: "np3-lab:rename-output",
    apply: "build",
    closeBundle() {
      // The Android build keeps index.html: Capacitor loads it from dist/.
      if (process.env.CAP_BUILD) return;
      if (WEB) {
        const page = resolve(import.meta.dirname, "dist-web/index.html");
        writeFileSync(page, withCsp(readFileSync(page, "utf8"), { web: true }));
        return;
      }
      const from = resolve(import.meta.dirname, "dist/index.html");
      if (!existsSync(from)) return;
      writeFileSync(from, withCsp(readFileSync(from, "utf8")));
      copyFileSync(from, resolve(import.meta.dirname, "dist", OUTPUT_NAME));
      console.log(`\n→ dist/${OUTPUT_NAME} and dist/index.html ready\n`);
    },
  };
}

export default defineConfig({
  // Relative paths so the built file also works when opened via file://
  base: "./",
  define: {
    __APP_VERSION__: JSON.stringify(APP_VERSION),
    __APP_COMMIT__: JSON.stringify(APP_COMMIT),
  },
  // Only the hosted web version has extra pages (the privacy policy).
  publicDir: WEB ? "web" : false,
  // The hosted web version keeps the code and photos as separate files: the page shows up before the
  // sample photos arrive, and the browser caches them between visits.
  plugins: [preact(), ...(WEB ? [] : [viteSingleFile({ removeViteModuleLoader: true })]), renameOutput()],
  // Recipe files dropped into recipes/*.np3 are bundled as assets.
  assetsInclude: ["**/*.np3", "**/*.NP3"],
  build: {
    outDir: WEB ? "dist-web" : "dist",
    // Inline everything (sample photos, NP3 files) so the app is one portable HTML file.
    assetsInlineLimit: WEB ? 4096 : Number.MAX_SAFE_INTEGER,
    chunkSizeWarningLimit: 50_000,
    target: "es2022",
  },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
  },
});
