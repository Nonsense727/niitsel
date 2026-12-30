# Runbook

## Every day

`make up` starts PostgreSQL, `make dev` starts both apps, `make down` stops PostgreSQL. `make db-reset` rebuilds the database with the demo data.

Before a pull request: `make check`, and `make e2e` when a page changed. On 8 GB of memory close other browsers during `make e2e`.

## First deployment

The site must never be public before [the conditions](legal.md) hold. A new Vercel project publishes its first deployment, so protection comes first.

1. Neon: create a Free project, PostgreSQL 18, region Singapore. Copy the pooled and the direct connection string.
2. Vercel: create an **empty** project without a Git connection.
3. Settings → Deployment Protection → Vercel Authentication → **All Deployments**.
4. Settings → Environment Variables: `DATABASE_URL` = the pooled string. Settings → Functions: region `sin1`.
5. On this machine: `DATABASE_URL_UNPOOLED='<direct string>' make migrate-prod`, then `DATABASE_URL='<direct string>' uv run --directory apps/api niitsel seed`.
6. Connect the GitHub repository and let it deploy.
7. Check in a private window that `/` and `/api/health` both show the Vercel login.
8. Log in and check `/`, `/api/health` and one full questionnaire. `/api/docs` must answer 404, and `/` must send a `content-security-policy` header. The first part of `x-vercel-id` is the region that decrypts the request: if it is not `hkg1`, correct the privacy page.

If `/` or `/api/health` returns a Vercel 404 twice, stop using Services: create two projects with the root directories `apps/web` and `apps/api`, protect both, and forward `/api` from the web project.

## Release

Merge to `main` deploys. Run migrations by hand **before** merging code that needs them; every migration must work with the code that is still running.

Roll back: Vercel → Deployments → previous one → Promote. A migration is rolled back with a new migration.

## When something breaks

| Sign | Look at |
|---|---|
| Result page says it could not calculate | `/api/health`, then Neon status. The visitor's answers are still in the tab |
| 409 `questionnaire_changed` | The database and `questionnaire.gen.json` differ: seed the database or run `make gen` |
| First request takes seconds | Neon wakes after five idle minutes. Expected on the free plan |
| Old code after a deploy | Redeploy without the build cache |

Free limits: Neon 1 GB and 100 compute hours a month; Vercel Hobby 100 GB transfer and 1M function calls. Monitoring must call `/api/health`, which does not touch the database.
