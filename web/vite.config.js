import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// base "./" lets the built page also work from a static host (replay mode).
// During "npm run dev", API and figure requests go to the Python server (python web/server.py).
export default defineConfig({
  base: "./",
  plugins: [react()],
  server: {
    proxy: {
      "/api": "http://127.0.0.1:8000",
      "/figures": "http://127.0.0.1:8000",
    },
  },
});
