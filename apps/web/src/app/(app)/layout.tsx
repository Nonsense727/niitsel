import type { ReactNode } from "react";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <SiteHeader action={false} />
      <main id="main" className="min-h-[70svh] bg-surface">
        {children}
      </main>
      <SiteFooter />
    </>
  );
}
