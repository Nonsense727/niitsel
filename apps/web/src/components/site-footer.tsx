import Link from "next/link";
import { links } from "@/lib/links";
import { messages } from "@/lib/messages";

export function SiteFooter() {
  return (
    <footer className="border-t border-line">
      <div className="page flex flex-col gap-4 py-8 text-muted-ink sm:flex-row sm:items-start">
        <p className="max-w-[34rem] text-sm leading-normal text-pretty">{messages.demo.notice}</p>
        <nav
          aria-label={messages.nav.more}
          className="flex flex-wrap gap-x-6 sm:ml-auto sm:justify-end"
        >
          <Link href="/argachlal" className="inline-flex min-h-11 items-center hover:text-brand">
            {messages.nav.method}
          </Link>
          <Link href="/nuutslal" className="inline-flex min-h-11 items-center hover:text-brand">
            {messages.nav.privacy}
          </Link>
          <a href={links.code} className="inline-flex min-h-11 items-center hover:text-brand">
            {messages.nav.code}
          </a>
        </nav>
      </div>
    </footer>
  );
}
