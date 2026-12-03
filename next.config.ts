import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "export", // GitHub Pages: static files only
  images: { unoptimized: true }, // no image optimizer without a server
  // cacheComponents / partialPrefetching need a server (PPR): off for the static export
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
