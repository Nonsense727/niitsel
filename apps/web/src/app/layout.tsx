import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { messages } from "@/lib/messages";
import { inter, manrope } from "./fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: messages.site.title, template: `%s · ${messages.site.name}` },
  description: messages.site.description,
  // Closed until the election is over: docs/legal.md.
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#ffffff", colorScheme: "only light" };

/** The only root layout. A second one would reload the page and lose the visitor's answers. */
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="mn" className={`${inter.variable} ${manrope.variable}`}>
      <body>{children}</body>
    </html>
  );
}
