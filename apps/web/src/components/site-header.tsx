import Link from "next/link";
import { ButtonLink } from "@/components/button";
import { messages } from "@/lib/messages";

export function DemoTag() {
  return (
    // No box: only what can be pressed is filled or framed.
    <span className="border-l-2 border-current pl-2 text-micro leading-tight font-semibold min-[22.5rem]:whitespace-nowrap sm:pl-3">
      {messages.demo.badge}
    </span>
  );
}

interface Props {
  action?: boolean;
  /** The landing page starts yellow. */
  tone?: "white" | "tape";
}

export function SiteHeader({ action = true, tone = "white" }: Props) {
  return (
    // Below 18rem, a phone with very large letters, it takes two rows and scrolls away.
    <header
      data-tone={tone}
      className="site-header sticky top-0 z-10 bg-white max-[18rem]:relative"
    >
      <a
        href="#main"
        className="absolute top-2 left-2 z-20 -translate-y-[calc(100%+1rem)] rounded-control bg-ink px-4 py-3 font-semibold text-white focus:translate-y-0"
      >
        {messages.nav.skip}
      </a>
      <div className="page flex h-16 items-center gap-2 max-[18rem]:h-auto max-[18rem]:flex-wrap max-[18rem]:py-2 sm:gap-3">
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
            className="hidden min-h-11 items-center px-3 hover:underline sm:flex"
          >
            {messages.nav.method}
          </Link>
          <Link
            href="/nuutslal"
            className="hidden min-h-11 items-center px-3 hover:underline sm:flex"
          >
            {messages.nav.privacy}
          </Link>
          {action && (
            <ButtonLink href="/asuulga" className="start ml-2 min-h-11 px-4">
              <span className="sm:hidden">{messages.nav.startShort}</span>
              <span className="hidden sm:inline">{messages.nav.start}</span>
            </ButtonLink>
          )}
        </nav>
      </div>
    </header>
  );
}
