---
name: spec
description: Write the spec for one UniSpace use case from the SRS files, before any code. Run as /spec UC-05.
argument-hint: "[UC-XX]"
disable-model-invocation: true
---

Write the spec for **$0**. Don't write any code.

1. Read `PROGRESS.md`, then `docs/srs/README.md` to find the files for $0.
2. Read `docs/srs/use-cases/$0-*.md`. Then read only the parts of these you need, found by searching for $0 and the entities it touches:
   - `docs/srs/01-requirements.md`: the requirement numbers for $0
   - `docs/srs/02-domain-and-contracts.md`: its operation contracts
   - `docs/srs/03-state-machines.md`: statuses it changes
   - `docs/srs/04-data-model.md`: tables, constraints (Table 3.24), locks and idempotency (Table 3.25)
   - `docs/srs/05-decisions.md`: any decision that mentions it
3. Read `docs/design/INDEX.md` and list the screens for $0. Don't open them yet.
4. Read `api-contract.md` to reuse what exists.
5. List anything the SRS leaves open or that conflicts. Ask me about each point, and wait for the answers.
6. Write `specs/$0-<short-name>.md` from `specs/_template.md`:
   - Tasks are small (one endpoint or one screen each), backend before frontend, the schema task first if tables change.
   - Every business rule has a test listed under "Tests required".
   - Acceptance criteria are Given/When/Then checks.
7. Show me a short summary: task list, open decisions, tables touched. Tell me to review and commit the spec. Update `PROGRESS.md` Current to "$0, spec written".
