# Architecture

## Context

```mermaid
flowchart LR
  visitor([Visitor]) --> web
  subgraph vercel [Vercel project, Singapore]
    web["web<br/>Next.js, static pages"]
    api["api<br/>FastAPI"]
  end
  web -- "/api, same address" --> api
  api --> db[("PostgreSQL 18<br/>Neon")]
  owner([Owner]) -- "make migrate-prod, seed" --> db
```

The pages are static. The browser needs the API for one thing: `POST /api/v1/match`. When the API or the database is down, the landing page, the questionnaire and the method page still work, and the visitor keeps the answers.

## API

A modular monolith. A request goes router → service → repository, and a module never imports another module.

| Path | Job |
|---|---|
| `core/` | settings, error shape, text helpers |
| `db/` | models, session |
| `modules/questionnaire` | the published questions |
| `modules/matching` | `calculator.py` is a pure function; the rest loads stances and shapes the answer |
| `modules/collection` | the evidence archiver, used only by `cli.py` and never by the API |
| `seeds.py`, `cli.py` | fictional demo data, maintenance commands |

Planned modules, created when their first feature starts: `chat`, `accounts`, `review`. They map to ChatManager, AccountManager and ReviewManager in the thesis; `matching` is MatchManager and `collection` is CollectionManager.

import-linter checks the boundaries (`make lint`): the calculator imports no framework, database, logger or LLM client, modules are independent, and the API cannot reach the archive.

## Evidence archive

```
~/niitsel-archive/sources.yaml ──► service.py ──► polite.py ──► web servers
                                       │
                                       ▼
                     repository.py ──► files/3f/3fa9….pdf        the untouched bytes, named by their SHA-256
                                       records/<source>/….json   one for every visit: address, final address,
                                                                 time, status, headers, type, size, hash
```

A document is asked for with the `ETag` and `Last-Modified` of our newest copy, so an unchanged one is not sent again. The copies stay on the owner's machine ([ADR 0009](adr/0009-evidence-archive.md), [how to run it](runbook.md#evidence-archive)).

## Web

| Path | Job |
|---|---|
| `src/app` | routes only. One root layout, because a second one would reload the page and lose the answers |
| `src/features/questionnaire` | question card, answers in memory and in one `sessionStorage` key |
| `src/features/landing` | hero with the first three real questions, scroll story, commitments, FAQ |
| `src/features/result` | result page |
| `src/features/method` | five levels, worked example; its numbers are checked by `test_calculator.py` |
| `src/content/questionnaire.gen.json` | questions, generated from the seed; the API returns the same |
| `src/lib/api/gen` | client generated from `apps/api/openapi.json` |
| `messages/mn.json` | every sentence a visitor can read |

## One source, three uses

```
data/seeds/demo/*.yaml ──► make seed ──► PostgreSQL ──► GET /api/v1/questionnaire
                      └──► make gen  ──► questionnaire.gen.json ──► static pages
FastAPI routes ──► openapi.json ──► typed web client
```

CI regenerates the files and fails on a difference. The match request carries the questionnaire version, and the API answers 409 when it is not the published one.

## Database

Eight tables: `questionnaire_versions`, `topics`, `questions`, `parties`, `candidates`, `sources`, `documents`, `stances`. There is no table for visitors or answers, so there is nowhere to store them by mistake.

A stance cannot exist without a document, a quote and a date. A new stance is a new row; the latest published one is used, the older ones are its history.

The other tables of the thesis arrive with their features: accounts and consent, saved results, chat and document chunks with vectors, promises, claims, corrections, follows.

## Requirement → code → test

| Requirement (thesis chapter 2) | Where | Test |
|---|---|---|
| Answer on five levels, skip, topic importance | `features/questionnaire` | `question-card.test.tsx`, `e2e/flow.spec.ts` |
| Ranked match with topics, sources and dates | `modules/matching`, `features/result` | `test_calculator.py`, `test_match_api.py` |
| Fewer than half answered: no result | `calculator.py` | `test_calculator.py` |
| Below 30% coverage: not enough information | `calculator.py` | `test_calculator.py` |
| No aggregated statistics | no table, no route | `tests/policy/test_no_aggregates.py` |
| Answers are not kept or sent elsewhere | no table, no log, one `sessionStorage` key, Content-Security-Policy in `next.config.ts` | `tests/policy/test_answers_leave_no_trace.py`, `e2e/flow.spec.ts` |
| Same format for every candidate | `schemas.py`, `candidate-card.tsx` | `tests/policy/test_equal_treatment.py`, `e2e/flow.spec.ts` |
| Works without an LLM | import boundaries | `make lint` |
| Mongolian Cyrillic, phone and desktop | `mn.json`, `fonts.ts` | `messages.test.ts`, `e2e/pages.spec.ts`, `e2e/landing.spec.ts` |
| Result within 2 seconds | `POST /api/v1/match` | `e2e/flow.spec.ts` |
| Open contract in OpenAPI | `apps/api/openapi.json` | `make gen-check` |
| Public documents are collected with address, time and hash | `modules/collection` | `test_collect.py`, `test_archive.py`, `test_polite.py` |
| Collected documents stay private | `repository.py`, import boundaries, `.gitignore` | `tests/policy/test_archive_stays_private.py`, `make lint` |

Deferred: filtering by election and constituency (there is one fictional election), candidate profiles, accounts, chat, promises, corrections.
