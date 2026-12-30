import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      // The app, and the demo that runs without an account at /demo/
      input: ["index.html", "demo/index.html"],
    },
  },
});
