import type { NextConfig } from "next";
import { version } from "./package.json";

// EXPORT=true -> static export under /titulus (GitHub Pages project site).
// Plain `next dev` / `next build` are unaffected.
const isExport = process.env.EXPORT === "true";

const nextConfig: NextConfig = {
  reactStrictMode: false,
  env: { NEXT_PUBLIC_VERSION: version },
  ...(isExport && {
    output: "export",
    images: { unoptimized: true },
    trailingSlash: true,
    basePath: "/titulus",
  }),
};

export default nextConfig;
