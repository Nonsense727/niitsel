# Design

The page must feel like a precise instrument: calm, readable, equal to everyone. Tokens live in `apps/web/src/app/globals.css`; this file holds the reasons and rules.

## One motif

The **five-point line** is the only visual motif. The visitor answers on it, the story explains with it, the result is shown on it. No illustrations, icon grids, photos or party logos.

It has one drawing everywhere (`src/components/five-point.css`):

| Mark | Meaning |
|---|---|
| A white circle | a place that can be chosen: the answers of a question |
| A dot | a place where nothing can be chosen: finished answers, the story, a result |
| A thick edge | the visitor |
| Filled with yellow | the candidate |
| Both | the same place, no difference |
| A piece of tape | the gap between the two |

On the landing page the line is the page. It stands on five equal columns, the five places of the scale, and every section below the first screen starts its second part at the edge of the third column. The first question fills the page and has no frame, and its line runs on to both edges of the window. In the story the same line waits at the lower edge, and a sentence comes down to its place on it like a plumb bob. There is one strong line on a screen at a time: rules and borders stay light grey, and cards are kept for the pages where a card is a thing (a candidate, a question on `/asuulga`).

## Colour

Ink `#151515` on white, and the yellow of a measuring tape, `#FFD60A` ([ADR 0008](adr/0008-tape-yellow-and-one-typeface.md)). The first screen is such a tape, with its marks printed along the lower edge: the longest ones stand under the five answers. Below it, yellow is only a marked sentence, the point of a candidate or a measured gap.

No colour of a party: red, blue, purple, green and teal are taken. The default Tailwind palette is removed, so they cannot appear by accident. A score is never coloured as good or bad. Contrast is at least 4.5:1 for text and 3:1 for controls. Yellow on white has 1.4:1, so it never stands alone: a yellow shape has an ink outline, and a marked sentence has its ink text.

A black surface can be pressed; the thin progress bar of the questionnaire is the only exception. A button is an outline until it is the next step: "Дараах" fills when an answer is chosen.

## Type

Golos Text for everything. The headline of the landing page (`text-hero`) also follows the height of the window, so that on a laptop the whole first question stays on the first screen. On a phone the visitor scrolls to the last answers. The font needs the `cyrillic-ext` subset for Ө ө Ү ү; `e2e/pages.spec.ts` fails when a letter comes from a system font. Cyrillic is never tracked tighter than -0.02em and headings keep a line height of at least 1.12, because Й and Ү need the room.

Nothing runs off a 360 px phone when the letters of the browser are set to one and a half times their size (`e2e/a11y.spec.ts`). A statement is never cut with an ellipsis: the verb stands last in Mongolian, and without it a sentence can mean the opposite.

## Motion

1. Motion explains a change of state or the path from a source to a score. Otherwise there is none.
2. One orchestrated moment per page: on the landing, a sentence leaves a document on a thread, gets its source and an approval, and comes down to its place on the line. Then a tape measures the gap. Text and sections never fade in.
3. CSS only, with scroll timelines. No animation library.
4. The still page is the finished picture. No support, reduced motion, print and phones all show it complete.
5. Results never animate. Dots appearing one after another would look like a race.
6. Nothing moves between pages.

The story lives in `src/features/landing/story.css`. The distance that the sentence travels (`--travel`) is measured, and the thread has to end above the place of the candidate: `e2e/landing.spec.ts` fails when text or heights change that. On a phone the drawing stands above the steps, so its parts carry the numbers of the steps.

## Result page

Identical cards: same size, fields, topics and order for everyone. No rank numbers, medals, first-card highlight or filled bars. A dot on the same 0–100 line. Missing information looks the same for everyone and carries no warning colour.

## What makes a page look cheap, and is not allowed

Gradient text and hero gradients. Three identical icon cards. Everything fading up on scroll. A badge with a sparkle above the headline. Invented numbers, logos or testimonials. Glass panels, glow, heavy shadows. A picture of the product instead of the product. Vague slogans such as "ухаалаг" or "хувьсгалт".

## Budget

First load at most 500 KB (`e2e/landing.spec.ts`), landing media 0 KB, LCP at most 2.5 s on a mid-range phone. No third-party scripts, tags or fonts.

Measured on 2026-12-30 with an emulated phone, slow 4G and a four times slower processor: 281 KB (167 scripts, 78 fonts, 11 styles), LCP 0.8 s, no layout shift.

The Figma prototype set the list of pages, not the look. Where this file differs from it, this file wins: the prototype's result page ranked candidates like a leaderboard.
