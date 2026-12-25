import { Inter, Manrope } from "next/font/google";

// `subsets` only selects what is preloaded. cyrillic-ext carries Ө ө Ү ү and is on every page.
// latin-ext carries ₮: 100 KB that the browser fetches by itself when a page shows the sign.
export const inter = Inter({
  subsets: ["latin", "cyrillic", "cyrillic-ext"],
  variable: "--font-inter",
  display: "swap",
});

export const manrope = Manrope({
  subsets: ["latin", "cyrillic", "cyrillic-ext"],
  variable: "--font-manrope",
  display: "swap",
});
