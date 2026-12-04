import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// The Django API lives on Render. Proxying through the dev server keeps the
// browser same-origin, so requests do not depend on the backend's CORS list.
const API_TARGET =
  process.env.DATASTRAW_API_TARGET ??
  "https://datastraw-smart-roster-4b9s.onrender.com";

export default defineConfig({
  plugins: [react()],
  server: {
    host: "127.0.0.1",
    port: 5173,
    proxy: {
      "/api": {
        target: API_TARGET,
        changeOrigin: true,
        secure: true,
      },
    },
  },
  preview: {
    host: "127.0.0.1",
    port: 4173,
    proxy: {
      "/api": {
        target: API_TARGET,
        changeOrigin: true,
        secure: true,
      },
    },
  },
});
