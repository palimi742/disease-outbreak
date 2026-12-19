import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import babel from "@rolldown/plugin-babel";
import { defineConfig } from "vite";

import { mapApi } from "./backend/maps.js";
export default defineConfig(({ mode }) => ({
  build: { manifest: true },
  plugins: [
    mode === "database" && mapApi(),
    react(),
    babel({ presets: [reactCompilerPreset()] }),
  ],
}));
