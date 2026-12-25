# Contributing

One person develops this project as a diploma thesis. Issues are welcome, especially about unfair wording or a wrong calculation.

1. `make setup`, then create a branch from `main`.
2. Keep the change small. Text that a visitor sees goes to `apps/web/messages/mn.json`.
3. `make check` must pass. A change in the browser also needs `make e2e`.
4. Open a pull request with a [conventional](https://www.conventionalcommits.org) title, for example `feat(matching): show coverage per topic`. It is squash-merged when `api`, `web` and `e2e` are green.
5. A changed decision needs an ADR in `docs/adr`.

Never add a real candidate, party or personal data to this repository, and never paste your own questionnaire answers into an issue.

Rules for coding agents and people are the same: [AGENTS.md](AGENTS.md).
