import Link from "next/link";
import { ButtonLink } from "@/components/button";
import { messages } from "@/lib/messages";

export function DemoTag() {
  return (
    <span className="rounded-tag bg-brand-soft px-2 py-1 text-micro font-semibold text-brand-strong">
      {messages.demo.badge}
    </span>
  );
}

export function SiteHeader({ action = true }: { action?: boolean }) {
  return (
    <header className="site-header sticky top-0 z-10 bg-white">
      <a
        href="#main"
        className="absolute top-2 left-2 z-20 -translate-y-20 rounded-control bg-brand px-4 py-3 font-semibold text-white focus:translate-y-0"
      >
        {messages.nav.skip}
      </a>
      <div className="page flex h-16 items-center gap-3">
        <Link
          href="/"
          aria-label={`${messages.site.name}: ${messages.nav.home}`}
          className="rounded-tag font-display text-heading font-bold"
        >
          {messages.site.name}
        </Link>
        <DemoTag />
        <nav aria-label={messages.nav.main} className="ml-auto flex items-center gap-1">
          <Link
            href="/argachlal"
            className="hidden min-h-11 items-center px-3 hover:text-brand sm:flex"
          >
            {messages.nav.method}
          </Link>
          <Link
            href="/nuutslal"
            className="hidden min-h-11 items-center px-3 hover:text-brand sm:flex"
          >
            {messages.nav.privacy}
          </Link>
          {action && (
            <ButtonLink href="/asuulga" className="ml-2 min-h-11 px-4">
              <span className="sm:hidden">{messages.nav.startShort}</span>
              <span className="hidden sm:inline">{messages.nav.start}</span>
            </ButtonLink>
          )}
        </nav>
      </div>
    </header>
  );
}
