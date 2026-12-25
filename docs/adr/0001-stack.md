# 0001 Next.js and FastAPI in one repository

2026-12-25, accepted

## Context

One developer, three months, no budget. The product needs indexable pages, an animated landing page, a streaming chat and an admin area; and later text extraction from Mongolian HTML and PDF, OCR and evaluation.

## Options

- **Next.js + FastAPI.** Strongest free libraries on both sides, two languages.
- **TypeScript only** (Next.js, Hono, Drizzle). One language, ready e-mail login; weaker for extraction, OCR and evaluation, which are the core of the thesis.
- **Supabase or Convex.** Fast start; free projects pause, and the logic moves out of reach of the thesis.

## Decision

Next.js 16 (LTS), React 19, TypeScript 7, Tailwind 4, shadcn/ui on Base UI. Python 3.14, FastAPI, synchronous SQLAlchemy 2.1 with psycopg 3, PostgreSQL 18. The web client is generated from OpenAPI, which removes the main cost of two languages.

- **Biome**, not ESLint: `typescript-eslint` does not accept TypeScript 7.
- **Two self-contained apps**, no Turborepo and no shared package: there is one JavaScript app.
- **pnpm 11 and a 7-day cooldown** for every npm and PyPI release, because of the package worms of 2025 and 2026.
- **Python 3.14**, not 3.15: libraries needed later have no 3.15 wheels yet.

## Consequences

Next.js 17 is expected in early 2027; the project stays on 16. wahl.chat, the closest foreign project, runs the same pair in production.
