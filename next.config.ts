import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // These load their own files at runtime, so they must not be bundled.
  serverExternalPackages: ["@electric-sql/pglite", "happy-dom", "mammoth"],
};

export default nextConfig;
