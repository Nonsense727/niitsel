# 0003 Store and log no answers

2026-12-25, accepted

## Context

An answer is a political opinion. Mongolian law may treat it as sensitive personal data, and stored results could become a poll.

## Decision

- The schema has no table for visitors, answers or results.
- Answers live in React state and one `sessionStorage` key, and disappear with the tab. They are never in a URL, a cookie or `localStorage`.
- They travel only in the body of `POST /api/v1/match`. The response does not repeat them.
- Validation errors return the field and the problem, never the value. Nothing logs a request body. Stances are loaded with a fixed query and compared in Python, so answers are never SQL parameters.
- The browser enforces it as well: the Content-Security-Policy allows connections to our own address only and no form submission. The API docs page, which runs scripts from a CDN, exists only in development.
- Policy tests send a marker value and look for it in responses, logs and the database.

## Consequences

A refresh keeps the answers, closing the tab does not. Saved results will need an account, recorded consent and a new decision.

The hosting provider still processes IP addresses and request times. The privacy page says so.
