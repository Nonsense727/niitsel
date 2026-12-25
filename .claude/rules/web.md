---
paths:
  - "apps/web/**/*.{ts,tsx,css}"
---

# Web rules

- Read the matching guide in `apps/web/node_modules/next/dist/docs/` before using a Next.js API.
- Server Components by default. `"use client"` only on the smallest interactive part.
- Exactly one root layout, `src/app/layout.tsx`. A second one reloads the page and loses the answers.
- No `proxy.ts`, no `app/api` route, no root catch-all, no `cacheComponents`: Vercel Services has open bugs with them.
- Call the API only through `src/lib/api/gen`, from the browser, on the same address. Pages stay static.
- Feature code lives in `src/features/<name>`; `src/app` holds only routes; `src/components/ui` holds shadcn/ui files.
- Colours, sizes, radii and shadows only from the tokens in `globals.css`. Never colour a party, stance or score as good or bad.
- Answers live in React state and one versioned `sessionStorage` key. Never in a URL, cookie, `localStorage`, event or console log.
  Every form with answers has `method="dialog"`, so that a submit without JavaScript cannot put them in the address.
- Answer scales are native radio buttons in a `fieldset`. Do not use the shadcn/ui `questionnaire`: it loops in development under Strict Mode (shadcn-ui/ui issue 13215).
- Match percentages come rounded from the API. The web app never computes or rounds a match.
- Motion: CSS only, inside `prefers-reduced-motion: no-preference` and `@supports (animation-timeline: view())`. See docs/design.md.
- No analytics, tag, external font or third-party script. Fonts need the `latin-ext` and `cyrillic-ext` subsets.
- Every page works at 360 px and by keyboard, and has no axe violation.
