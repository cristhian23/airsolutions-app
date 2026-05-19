import type { NextConfig } from "next";

const apiUpstreamOrigin = process.env.API_UPSTREAM_ORIGIN?.replace(/\/+$/, "");

if (process.env.NODE_ENV === "production" && !apiUpstreamOrigin) {
  throw new Error(
    "Missing required environment variable API_UPSTREAM_ORIGIN for production builds."
  );
}

const nextConfig: NextConfig = {
  async rewrites() {
    if (!apiUpstreamOrigin) {
      return [];
    }

    return [
      {
        source: "/api/:path*",
        destination: `${apiUpstreamOrigin}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
