# 0001: Build with Claude Code using spec-driven development

Date: 2026-12-11 · Use case: all · Status: accepted

## Context
The FYP doc (Section 1.10) planned Google Antigravity with a frontend agent and a backend agent. In practice one team member builds the system with Claude Code on the $20 plan, and the other members need to learn from every step.

## Options
| Option | Good | Bad |
|---|---|---|
| Two agents (frontend and backend terminals or subagents) | Matches the original plan | A subagent can't stop for approval and hides its reasoning; handing context between two terminals is manual |
| One main session, free prompting | Simple | Context grows and goes stale; no record for the team |
| One main session + spec per use case + skills, hooks and review subagents | Every step is planned, approved and recorded | More files to keep up to date |

## Decision
One Claude Code session at the repo root, building one use case at a time from a written spec (`/spec`, `/task`, `/finish`), with folder-scoped CLAUDE.md files for the frontend and backend rules.

## Why
- Plan Mode and teacher mode put every plan in front of the builder before any code is written.
- Specs, PRs and `docs/LEARNING.md` let teammates follow without coding.
- `/clear` between tasks plus `PROGRESS.md` keeps each session small and focused, which saves quota.
- The folder-scoped CLAUDE.md files keep the frontend/backend split that the doc planned.

## Consequences
Section 1.10 of the report must say Claude Code instead of Antigravity. Each use case costs a little extra time for the spec and the finish step, and avoids rework.
