import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Produces a self-contained server in .next/standalone for the Docker image.
  output: "standalone",
  // Native module: load it from node_modules at runtime instead of bundling.
  serverExternalPackages: ["better-sqlite3"],
};

export default nextConfig;
