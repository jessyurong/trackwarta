import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
export default defineConfig({ plugins: [react(), VitePWA({
  registerType: "autoUpdate",
  manifest: { name: "Wallet Tracker", short_name: "Wallet", display: "standalone",
    theme_color: "#0f4c3a", background_color: "#eef4f0",
    icons: [192, 512].map(s => ({ src: `icon-${s}.png`, sizes: `${s}x${s}`, type: "image/png" })) }
})] });
