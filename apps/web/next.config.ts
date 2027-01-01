import type { NextConfig } from "next";

// On Vercel the root vercel.json sends /api to FastAPI, so no rewrite is needed there.
// `next dev` and the local production build forward it themselves.
const apiOrigin =
  process.env.API_ORIGIN ||
  (process.env.NODE_ENV === "development" ? "http://127.0.0.1:8000" : undefined);

const development = process.env.NODE_ENV === "development";

/**
 * The browser itself enforces what the privacy page promises: nothing is loaded from, sent to or
 * framed by another site, and no form can put answers into an address. Inline scripts stay allowed
 * because the pages are static and Next.js writes its data into them; a nonce would need a server
 * for every page view.
 */
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${development ? " 'unsafe-eval'" : ""}`,
  `connect-src 'self'${development ? " ws:" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'",
].join("; ");

const nextConfig: NextConfig = {
  experimental: {
    agentUpgrade: false, // upgrade reminders may stop `next dev` and `next build`; Dependabot does this job
  },
  poweredByHeader: false,
  turbopack: {
    rules: { "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" } },
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: contentSecurityPolicy },
          { key: "Referrer-Policy", value: "same-origin" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Permissions-Policy", value: "camera=(), geolocation=(), microphone=()" },
        ],
      },
    ];
  },
  async rewrites() {
    return apiOrigin ? [{ source: "/api/:path*", destination: `${apiOrigin}/api/:path*` }] : [];
  },
};

export default nextConfig;
