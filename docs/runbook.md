# Runbook

## Every day

`make up` starts PostgreSQL, `make dev` starts both apps, `make down` stops PostgreSQL. `make db-reset` rebuilds the database with the demo data.

Before a pull request: `make check`, and `make e2e` when a page changed. On 8 GB of memory close other browsers during `make e2e`.

## Evidence archive

`make archive` keeps dated copies of public election documents in `~/niitsel-archive`, outside this repository. Nothing there is published. The reasons are in [ADR 0009](adr/0009-evidence-archive.md).

1. Once: `mkdir ~/niitsel-archive`, then `cp data/sources.example.yaml ~/niitsel-archive/sources.yaml`.
2. Write the real addresses into that file: official bodies, parties and candidates, no news sites. List the same kinds of pages for every candidate. If the terms of a site forbid copies, leave it out.
3. `make archive-plan` prints what would be asked for and sends nothing. Read it after every change of the list.
4. `make archive`. A hundred addresses take about six minutes because of the pauses. Stopping it with Ctrl-C and starting it again is safe.
5. Read the report and act on it:

| The report says | It means | What to do |
|---|---|---|
| new, changed | a copy was stored | open the file once: is the text really there? A page that prints today's date counts as changed every day |
| unchanged | the same as last time | nothing |
| gone | the page was taken down, our copy stays | nothing |
| failed | no network, a broken server, a mistyped address, or the whole site is gone | correct it or run again later. If it fails twice, or its certificate is not valid, save it by hand |
| refused | robots.txt or the server says no, or it is not a document | save it by hand, never work around it |
| almost no text | the page is built in the browser, so the copy is empty | save it by hand |
| open it and check, check that the end is there | the copy may be cut off | open the file. If it is not whole, run again or save it by hand |
| a copy is missing or damaged | a file in the archive was deleted or changed | take it from the second copy of step 6 |

6. Copy the whole folder to a second place, for example an external disk.

By hand: print the page to PDF with headers and footers switched on, so that the address and the date are on it, and put it into `~/niitsel-archive/by-hand/`. Not for pages behind a login.

When: from 19 January, after the nominations; every day of the campaign, which starts around 10 February; the last copies in the evening of 22 February, because the pages come down on the 23rd; and once on 24 February, to record what is gone.

`shasum -a 256 <file>` must print the name of the file without its ending. If it does not, the file was changed.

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
