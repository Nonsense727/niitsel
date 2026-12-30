import Link from "next/link";
import { messages } from "@/lib/messages";

/** Says why nothing happens in a browser that blocks scripts. */
export function NoScript() {
  return (
    <noscript>
      <p className="mt-4 border-t border-line pt-4 text-sm">
        {messages.question.noScript}{" "}
        <Link href="/argachlal" className="text-link">
          {messages.nav.method}
        </Link>
      </p>
    </noscript>
  );
}
