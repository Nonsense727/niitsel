---
name: legal-check
description: Check a change against the project's legal limits (poll ban, personal data, copyright, crawling). Use before release and when touching answers, match results, logs, analytics, accounts, exports or access.
argument-hint: "[files or feature, or empty for the branch diff]"
---

# Legal check

Scope: $ARGUMENTS (if empty: `git diff main...HEAD` and `git diff HEAD`). Read `docs/legal.md` first; it holds the articles and open questions.

1. Poll ban (presidential election law 43.1.8): any count, average, ranking, chart or export over visitors' results, including logs, admin pages and share images? Fail.
2. Access: deployment protection on, every page `noindex`, fictional data only, until the final election result and the user's explicit yes.
3. Answers are treated as sensitive personal data. Storing them needs recorded consent, a retention period and working deletion. This release stores nothing: verify, do not assume.
4. Transfer abroad (personal data law 14.1): answers are computed on a server outside Mongolia (Vercel, Singapore). While the site is closed this is allowed only for the owner and invited testers. Opening needs condition 4 of `docs/legal.md`. Fail if a change sends answers anywhere else.
5. Third parties: no analytics, external font, error tracker or LLM receives answers, scores or an IP address linked to them.
6. Copyright: short quote, source, date and link. No full article text in the repository or on the site.
7. Crawling: robots.txt and the site's terms allow it, one request per 2 to 5 seconds, no login or block is bypassed.
8. Licences: new code, font or image is compatible with AGPL-3.0 and its notice is kept.

Output a table: item, pass / fail / needs a lawyer, evidence as `file:line`, fix.
Check code and configuration, not comments. Never claim that something is legally certain.
