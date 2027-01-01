# Design

The page must feel like a precise instrument: calm, readable, equal to everyone. Tokens live in `apps/web/src/app/globals.css`; this file holds the reasons and rules.

## One motif

The **five-point line** is the only visual motif. The visitor answers on it, the story explains with it, the result is shown on it. The candidate stands above the line as a filled point, the visitor below it as a ring. No illustrations, icon grids, photos or party logos.

## Colour

One accent, violet `#5B3CC4`, chosen to stay away from the red and blue of the large parties. The default Tailwind palette is removed, so red and green cannot appear by accident. A score is never coloured as good or bad. Contrast is at least 4.5:1 for text and 3:1 for controls.

## Type

Manrope for headings, Inter for text. Both need the `latin-ext` (₮) and `cyrillic-ext` (Ө ө Ү ү) subsets. Cyrillic is never tracked tighter than -0.02em and headings keep a line height of at least 1.12, because Й and Ү need the room.

## Motion

1. Motion explains a change of state or the path from a source to a score. Otherwise there is none.
2. One orchestrated moment per page: on the landing, a sentence leaves a document, becomes a stance card and lands on the line. Text and sections never fade in.
3. CSS only: scroll timelines and view transitions. No animation library.
4. The still page is the finished picture. No support, reduced motion, print and phones all show it complete.
5. Results never animate. Dots appearing one after another would look like a race.
6. The question card on the landing page becomes the card of the questionnaire (one view transition, 320 ms). Nothing else moves between pages.

The story lives in `src/features/landing/story.css`. The distance that the sentence travels (`--travel`) is measured, and `e2e/landing.spec.ts` fails when text or row heights change it.

## Result page

Identical cards: same size, fields, topics and order for everyone. No rank numbers, medals, first-card highlight or filled bars. A dot on the same 0–100 line. Missing information looks the same for everyone and carries no warning colour.

## What makes a page look cheap, and is not allowed

Gradient text and loud hero gradients; the only gradient is the faint tint behind the hero. Three identical icon cards. Everything fading up on scroll. A badge with a sparkle above the headline. Invented numbers, logos or testimonials. Glass panels, glow, heavy shadows. A picture of the product instead of the product. Vague slogans such as "ухаалаг" or "хувьсгалт".

## Budget

First load at most 500 KB (`e2e/landing.spec.ts`), landing media 0 KB, LCP at most 2.5 s on a mid-range phone. No third-party scripts, tags or fonts.

Measured on 2026-12-25 with an emulated phone, slow 4G and a four times slower processor: 332 KB (166 scripts, 136 fonts, 9 styles), LCP 0.8 s, no layout shift.

The Figma prototype set the tokens and the page list. Where this file differs from it, this file wins: the prototype's result page ranked candidates like a leaderboard.
