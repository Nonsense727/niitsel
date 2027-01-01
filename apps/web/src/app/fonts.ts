import { Golos_Text } from "next/font/google";

// One family for everything, drawn for Cyrillic. cyrillic-ext carries Ө ө Ү ү; several typefaces
// list that subset and still have no Ү, so check a new one with e2e/pages.spec.ts.
export const golos = Golos_Text({
  subsets: ["latin", "cyrillic", "cyrillic-ext"],
  variable: "--font-golos",
  display: "swap",
});
