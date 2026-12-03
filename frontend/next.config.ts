import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Emit a static bundle into `out/` served by Nginx in the frontend container.
  output: "export",
  trailingSlash: true,
  // next/image optimization needs a Node server; disable it for static export.
  images: { unoptimized: true },
};

export default nextConfig;
