---
name: finish
description: Close a finished UniSpace use case - tests, review, learning log, progress, decision notes and PR text. Run as /finish UC-05.
argument-hint: "[UC-XX]"
disable-model-invocation: true
---

Close **$0**.

1. Read `specs/$0-*.md`. If any task is unticked, list them and stop.
2. Ask the **test-writer** subagent to add any missing tests from the spec's "Tests required" section, then run the full backend test suite.
3. Ask the **reviewer** subagent to review the changes of this branch (`git diff main...HEAD`) against the spec and the rules. Show me its findings. Fix the ones I approve.
4. Make sure `api-contract.md` matches the code for every endpoint of $0.
5. Append an entry to `docs/LEARNING.md` using the format at the top of that file.
6. If $0 involved a big choice (a library, a pattern, a cloud service, a rejected approach worth remembering), write `docs/decisions/NNNN-<title>.md` from `docs/decisions/_template.md`.
7. Update `docs/HANDBOOK.md` for $0: add or fix its request flows, tables and constraints, security rules, decisions and env names, and the "Last updated" line. Keep it under 600 lines and link to files instead of copying code.
8. Update `PROGRESS.md`: move $0 to Done with the date, set Current to empty, set Next.
9. Write the pull request description in a code block, for teammates who weren't there: what it does, screens, endpoints, concepts learned, trade-offs, how to test it, link to the spec. If the GitHub MCP server is connected and I agree, open the PR.
10. Remind me: commit, push, ask a teammate to review, merge, then `/clear`.
