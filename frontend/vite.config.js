import { defineConfig } from "vite";
const proxy = { "/api": "http://127.0.0.1:4000" };
export default defineConfig({
  server: { host: "127.0.0.1", port: 4173, strictPort: true, proxy },
  preview: { proxy },
});
