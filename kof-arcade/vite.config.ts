import { offlineBuild } from "./build/offline-build";
import path from "path";
import { fileURLToPath } from "url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// https://vite.dev/config/
export default defineConfig({
  // Relative asset paths work both on GitHub Pages and inside an Android WebView.
  base: "./",
  // Las imágenes van como archivos aparte y se cargan cuando hacen falta.
  build: { assetsInlineLimit: 0 },
  plugins: [react(), tailwindcss(), offlineBuild()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
});
