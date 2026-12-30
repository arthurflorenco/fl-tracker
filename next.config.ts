import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  experimental: {
    agentUpgrade: "security",
    // Fotografias: até 900 KB comprimidas (+ miniatura), que em base64 passam o limite normal de 1 MB.
    serverActions: { bodySizeLimit: "2mb" },
  },
};

export default nextConfig;
