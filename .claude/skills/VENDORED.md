# Vendored skills

Copied file by file at a commit, read before use and patched for this stack. Never install skills with `npx skills` or from a ranking: in December 2026 about 10,000 malicious skills were found on skills.sh.

To update: choose a commit that is at least 7 days old, read the whole diff, apply the changes below again, update this table.

| Skill | Repository and path | Commit | Licence | Copied | Local changes |
|---|---|---|---|---|---|
| `fastapi` | fastapi/fastapi `fastapi/.agents/skills/fastapi` | `be154114d8e42cb8700f6da5e674581ee45acca0` | MIT | 2026-12-25 | Removed the cloud, upgrade, frontend and OpenTelemetry parts; SQLAlchemy instead of SQLModel; dependencies of this project |
| `shadcn` | shadcn-ui/ui `skills/shadcn` | `b19754fa65a9b47d361d1c4c3d4167505fdaf41c` | MIT | 2026-12-25 | Removed `allowed-tools`, the shell line that ran at load, scripts, evals, assets, chat, presets and registries; only the pinned local CLI; answers are native radio buttons |
| `web-design-guidelines` | vercel-labs/agent-skills `skills/web-design-guidelines`, rules from vercel-labs/web-interface-guidelines@`434b7f91364665f2f733b310ec54809bf8f37937` | `18e8440f8e9eebe072fe1617bf19af957e942a97` | MIT | 2026-12-25 | Answers never in a URL; no Title Case; update section removed |
| `frontend-design` | anthropics/skills `skills/frontend-design` | `c82f95bc9d46711013adb11f692bcd915f559ce0` | Apache-2.0 | 2026-12-25 | Fixed design brief added; limited to the landing page |

Not vendored on purpose: React and PostgreSQL skill packs (their useful parts ship with Next.js or are in `.claude/rules`), GSAP and Motion (no animation library), and large design packs (the design is fixed in `docs/design.md`).
