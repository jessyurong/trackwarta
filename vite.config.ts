import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";

const root = fileURLToPath(new URL(".", import.meta.url));
const changelogPath = resolve(root, "src/changelog.json");

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: "prompt",
      injectRegister: null,
      workbox: {
        // Kailangan para mag-reload agad pagkatapos ng "Update now"
        // kahit hindi pa controlled ang page (hal. first session).
        clientsClaim: true,
      },
      manifest: {
        name: "Wallet Tracker",
        short_name: "Wallet",
        display: "standalone",
        theme_color: "#0f4c3a",
        background_color: "#eef4f0",
        icons: [192, 512].map((s) => ({
          src: `icon-${s}.png`,
          sizes: `${s}x${s}`,
          type: "image/png",
        })),
      },
    }),
    {
      // I-copy ang changelog sa dist para mabasa ng lumang app ang notes
      // ng bagong version bago ito mag-reload.
      name: "emit-changelog",
      apply: "build",
      closeBundle() {
        const outDir = resolve(root, "dist");
        mkdirSync(outDir, { recursive: true });
        writeFileSync(resolve(outDir, "changelog.json"), readFileSync(changelogPath));
      },
    },
  ],
});
