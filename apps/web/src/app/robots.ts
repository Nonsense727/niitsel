import type { MetadataRoute } from "next";

/** Closed until the election is over: docs/legal.md. */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", disallow: "/" } };
}
