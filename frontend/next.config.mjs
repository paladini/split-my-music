import { fileURLToPath } from "node:url";

const apiOrigin = (process.env.API_ORIGIN || "http://127.0.0.1:7860").replace(/\/$/, "");
const projectRoot = fileURLToPath(new URL(".", import.meta.url));

const nextConfig = {
  output: "standalone",
  turbopack: { root: projectRoot },
  experimental: {
    proxyClientMaxBodySize: process.env.NEXT_PROXY_CLIENT_MAX_BODY_SIZE || "1100mb",
  },
  async rewrites() {
    return [
      { source: "/api/:path*", destination: `${apiOrigin}/api/:path*` },
      { source: "/health", destination: `${apiOrigin}/health` },
    ];
  },
};

export default nextConfig;
