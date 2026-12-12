# UniSpace

A university-isolated marketplace for peer tutoring, freelance services and barter pacts. Final Year Project, BSSE 2023–2027, University of Gujrat.

Stack: Next.js + Tailwind (frontend), Express + Prisma in ES modules (backend), Vitest + Supertest (tests), PostgreSQL on Neon, built with Claude Code.

## For teammates: how to follow along
| Read | To learn |
|---|---|
| `PROGRESS.md` | What is done and what is being built now |
| `specs/UC-XX-*.md` | What each use case does and how it was planned, before the code |
| Pull requests on GitHub | The exact code of each use case, with an explanation; comment and ask questions there |
| `docs/LEARNING.md` | Concepts, rejected alternatives, errors and what to study, per use case |
| `docs/decisions/` | Why each big choice was made (good viva material) |

## Repo map
```
CLAUDE.md               rules Claude Code always follows
PROGRESS.md             build status
api-contract.md         every API endpoint
frontend/  backend/     the two apps (each with its own CLAUDE.md)
specs/                  one spec per use case
docs/srs/               the FYP doc as small markdown files (+ use-cases/, diagrams/)
docs/design/            101 user screens (html + png), INDEX.md, design-system.md, design-tokens.css
docs/decisions/         decision notes
docs/original/          the original .docx
.claude/                Claude Code setup: rules, skills, agents, hooks, settings
```

## First-time setup (Windows)
1. Install **Node.js 20+**, **Git for Windows** and **Claude Code**, then run `claude --version` in a new PowerShell window.
2. Unzip this folder, then in PowerShell:
   ```powershell
   cd unispace
   git init
   git add .
   git commit -m "chore: project docs and Claude Code setup"
   ```
   Create an empty GitHub repo, push to it, and add teammates as collaborators.
3. Connect the two MCP servers (once, from the `unispace` folder):
   ```powershell
   claude mcp add --transport http context7 https://mcp.context7.com/mcp
   claude mcp add --transport http github https://api.githubcopilot.com/mcp/
   ```
   Then start `claude`, run `/mcp` and sign in to GitHub when asked.
4. Start Claude Code in the repo root: `claude`. Check that:
   - the first reply knows the current state from `PROGRESS.md` (the SessionStart hook works),
   - `/skills` lists `spec`, `task`, `finish` and `quiz`,
   - `/agents` lists `reviewer` and `test-writer`,
   - `/model` shows `opusplan`.

## How a use case is built
```
git checkout -b feat/UC-01-registration
/spec UC-01        → review the spec → commit it
/task UC-01 1      → read the plan → approve → Claude builds and tests → check the diff → commit
/clear             → between tasks when the context gets long
/task UC-01 2 …
/finish UC-01      → tests, review, LEARNING, PROGRESS, PR text
/quiz              → share the questions with the team
push → open PR → a teammate reviews → merge → /clear
```

Task 0 comes first: scaffold `frontend/` and `backend/` (built on branch `chore/task-0-setup`). Then create your own `backend/.env` (Neon dev branch) and `backend/.env.test` (Neon test branch), using the names in `backend/.env.example`; Claude never reads or writes them.

## What the hooks do
| Hook | When | What |
|---|---|---|
| `session-start.js` | Every session start, `/clear` and resume | Gives Claude the Current and Next sections of PROGRESS.md and `git status` |
| `protect-files.js` | Before every edit | Blocks edits to `.env` files, `docs/original/` and applied migrations |
| `format.js` | After every edit | Runs Prettier on the file if Prettier is installed in that app |

The hooks run with Node through PowerShell, so they work on Windows without Git Bash. If one fails, run `/hooks` to see it, and check that `node` works in PowerShell.
