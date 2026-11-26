import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Vite configuration for Experiment 4: React Customer Update Counter
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      // Proxies Express API calls from Exp 4 to Exp 3 running on port 3001
      "/api": {
        target: "http://localhost:3001",
        changeOrigin: true
      }
    }
  }
});

