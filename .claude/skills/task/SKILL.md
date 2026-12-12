---
name: task
description: Plan and build one task of a UniSpace spec, teaching as it goes. Run as /task UC-05 2.
argument-hint: "[UC-XX] [task-number]"
disable-model-invocation: true
---

Build task **$1** of **$0**, and only that task.

1. Read `PROGRESS.md`, `specs/$0-*.md` and the parts of `api-contract.md` this task uses. If task $1 depends on an unticked task, stop and tell me.
2. Read only the files this task needs. For a screen, read its `.html` and `.png` from `docs/design/user/` as listed in the spec, and `docs/design/design-system.md`.
3. **Plan, then wait** (teacher mode, `.claude/rules/mentorship.md`): plan in simple words, files to change, 2–3 approaches with the rejected ones and why, the tests you will write. Don't edit anything until I approve.
4. After approval, build it:
   - Backend: route → middlewares → validator → controller → service → Prisma, following `backend/CLAUDE.md`. Add or update the endpoint in `api-contract.md`.
   - Frontend: follow `frontend/CLAUDE.md`, the design files and the contract.
   - Write the tests from the spec for this task. Run `npm test` (backend) or `npm run lint` (frontend) and fix failures.
5. Check the task's acceptance criteria and tell me how to test it by hand (URL, steps, or a curl or Postman call).
6. Tick the task in the spec. Update `PROGRESS.md` Current (use case, next task, branch).
7. Teach (teacher mode, after coding). Suggest a commit message (`feat(UC-XX): …`). If the context is long, suggest `/clear` before the next task.
