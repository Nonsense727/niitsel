# 0005 Vercel and Neon; native PostgreSQL locally

2026-12-25, accepted

## Context

The thesis draft put everything on one Oracle Always Free machine. In June 2026 that offer was halved; it needs a bank card, is often out of capacity and may reclaim idle machines. A server also costs time that adds nothing to the thesis.

## Decision

- **Vercel Hobby**, one project with two services, region Singapore. No card, HTTPS and previews included, non-commercial use only.
- **Neon Free**, PostgreSQL 18, Singapore. 1 GB, sleeps when idle, wakes by itself.
- **Locally** PostgreSQL 18 runs natively from `.local/`: on 8 GB of memory it costs a few megabytes, a Docker machine costs two gigabytes. `compose.yaml` stays for other contributors.
- **No scheduler yet.** Later jobs are plain commands that can run on a laptop, from a daily Vercel cron or on a server. GitHub Actions is not used for them: its terms exclude work that is unrelated to building the software.

## Consequences

Vercel Services is in beta; [runbook.md](../runbook.md) has the two-project fallback. Neon connections are pooled per transaction, so the app uses no session state, and migrations use the direct address. The data is outside Mongolia, which is one of the opening conditions. Vercel also decrypts a request in the region nearest to the visitor (Hong Kong from Mongolia) before it reaches Singapore; the privacy page says so.
