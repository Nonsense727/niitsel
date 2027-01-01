import type { Viewport } from "next";
import type { ReactNode } from "react";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

/** The bar of the browser goes on in the yellow of the first screen. */
export const viewport: Viewport = { themeColor: "#ffd60a" };

export default function MarketingLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <SiteHeader tone="tape" />
      <main id="main">{children}</main>
      <SiteFooter />
    </>
  );
}
