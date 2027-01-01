import type { Metadata } from "next";
import { ButtonLink } from "@/components/button";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { messages } from "@/lib/messages";

export const metadata: Metadata = { title: messages.errors.notFoundTitle };

export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main id="main" className="page min-h-[60svh] py-20">
        <h1 className="text-title">{messages.errors.notFoundTitle}</h1>
        <p className="mt-4 text-muted-ink">{messages.errors.notFoundText}</p>
        <ButtonLink href="/" className="mt-8">
          {messages.nav.home}
        </ButtonLink>
      </main>
      <SiteFooter />
    </>
  );
}
