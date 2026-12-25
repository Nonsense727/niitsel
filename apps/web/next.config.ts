import type { NextConfig } from "next";

// On Vercel the root vercel.json sends /api to FastAPI, so no rewrite is needed there.
// `next dev` and the local production build forward it themselves.
const apiOrigin =
  process.env.API_ORIGIN ||
  (process.env.NODE_ENV === "development" ? "http://127.0.0.1:8000" : undefined);

const nextConfig: NextConfig = {
  experimental: {
    agentUpgrade: false, // upgrade reminders may stop `next dev` and `next build`; Dependabot does this job
  },
  poweredByHeader: false,
  turbopack: {
    rules: { "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" } },
  },
  async rewrites() {
    return apiOrigin ? [{ source: "/api/:path*", destination: `${apiOrigin}/api/:path*` }] : [];
  },
};

export default nextConfig;
