import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The dev server is opened as both localhost and 127.0.0.1. Next blocks
  // /_next assets, including the HMR socket, unless the browser host is listed.
  allowedDevOrigins: ["127.0.0.1"],
  cacheComponents: true,
  serverExternalPackages: [
    "@modelcontextprotocol/server",
    "@modelcontextprotocol/client",
    "@modelcontextprotocol/core",
  ],
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
