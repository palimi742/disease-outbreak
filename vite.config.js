import { privateNationalPreview } from "./backend/private-national.js";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import babel from "@rolldown/plugin-babel";
import { defineConfig } from "vite";
import process from "node:process";
import { privateMeaslesPreview } from "./backend/private-measles.js";
import { PRIVATE_MEASLES_MODE } from "./src/lib/privateMeaslesSource.js";
import { mapApi } from "./backend/maps.js";

export default defineConfig(({ mode, command, isPreview }) => {
  const national = mode === "national-local";
  const privatePreview = national || mode === PRIVATE_MEASLES_MODE;
  if (privatePreview && (command !== "serve" || isPreview)) {
    throw new Error(
      "Private local mode is development-only; do not build or publish it.",
    );
  }
  return {
    build: { manifest: true },
    server: {
      // Retain Vite default sensitive-file denies and block direct access to acquisition artifacts in every mode.
      fs: {
        deny: [
          ".env",
          ".env.*",
          "*.{crt,pem,key,p12,pfx,cer,der}",
          ".npmrc",
          ".yarnrc.yml",
          "**/.git/**",
          "**/data/raw/national/downloads/**",
          "**/data/raw/dge/influenza/datos-abiertos-*.zip",
          "**/data/raw/who/flunet/VIW_FNT.csv",
          "**/data/raw/who/measles/downloads/**",
          "**/data/raw/cdc/measles/downloads/**",
          "**/data/raw/phac/measles/downloads/**",
        ],
      },
      ...(privatePreview ? { host: "127.0.0.1", cors: false } : {}),
    },
    plugins: [
      national && privateNationalPreview(),
      mode === PRIVATE_MEASLES_MODE &&
        privateMeaslesPreview(
          process.env.MEASLES_CANDIDATE_ID,
          process.env.MEASLES_CANDIDATE_SOURCE,
        ),
      mode === "database" && mapApi(),
      react(),
      babel({ presets: [reactCompilerPreset()] }),
    ],
  };
});
