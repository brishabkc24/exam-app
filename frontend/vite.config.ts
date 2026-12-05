import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// In development the pages come from Vite and the API from the Python server.
const backend = "http://127.0.0.1:8030";
const proxy = { "/api": backend };

export default defineConfig({
  plugins: [react()],
  server: { host: "127.0.0.1", port: 5183, strictPort: true, proxy },
  // `vite preview` serves the production build (with the service worker) on 4183.
  preview: { host: "127.0.0.1", port: 4183, strictPort: true, proxy },
});
