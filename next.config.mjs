import { PHASE_DEVELOPMENT_SERVER } from "next/constants.js";

export default function nextConfig(phase) {
  return {
    distDir: phase === PHASE_DEVELOPMENT_SERVER ? ".next-dev" : ".next",
    output: "standalone",
    reactStrictMode: true,
    images: {
      remotePatterns: [
        { protocol: "https", hostname: "s3.tradingview.com" },
        { protocol: "https", hostname: "upload.wikimedia.org" },
      ],
    },
  };
}
