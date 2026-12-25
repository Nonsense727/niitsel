import { Inter, Manrope } from "next/font/google";

// cyrillic-ext carries Ө ө Ү ү, latin-ext carries ₮. Without them the browser falls back silently.
export const inter = Inter({
  subsets: ["latin", "latin-ext", "cyrillic", "cyrillic-ext"],
  variable: "--font-inter",
  display: "swap",
});

export const manrope = Manrope({
  subsets: ["latin", "latin-ext", "cyrillic", "cyrillic-ext"],
  variable: "--font-manrope",
  display: "swap",
});
