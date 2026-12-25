# 0004 Open code, closed site

2026-12-25, accepted

## Context

Parliament called an early presidential election for 2027-02-25. From the call until the end of voting, article 43.1.8 of the election law forbids online polls and contests that establish a political ranking. Whether a private match percentage falls under it has not been tested.

## Decision

The code is public. The site stays behind Vercel Authentication on **all** deployments, every page is `noindex`, and all people and parties are fictional. It opens only when the four conditions in [legal.md](../legal.md) hold.

## Consequences

The Hobby plan allows one outside viewer; the jury sees a local run or a recording. User tests need a small invited group on one machine.
