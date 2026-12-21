---
name: explain
description: Walk through one UniSpace file in small sections, with a short question after each. Run as /explain backend/src/services/auth.service.js.
argument-hint: "<file path>"
disable-model-invocation: true
---

Explain **$ARGUMENTS** to me. If no path is given, ask for one and stop.

Read the file first (and only what you need to place it in the request flow, for example the route that calls it). Use simple words, and use the real name of each concept so I can look it up.

1. **Overview (3 lines):** what the file does, and where it sits in the request flow (for example `route → validator → controller → service → Prisma`, or `page → form → apiFetch → /api rewrite`).
2. **Walk through in small sections of 10 to 30 lines.** For each section:
   - Quote the lines (with their line numbers, as `file:line`).
   - Explain them in simple words.
   - Name the concept: validation at the boundary, transaction, row lock (`FOR UPDATE`), idempotency, hook, controlled component, state machine, same-answer rule, presigned URL, and so on.
3. **After each section, ask me one short question and wait for my answer.** Do not continue until I answer. Say what was right, fix what was wrong in one or two lines, then go on to the next section. If I say "skip", move on.
4. **At the end, list the 3 most important ideas** from the file, one line each.

Rules:
- Do not edit any file.
- Never read `.env` files or `docs/original/`.
- If the file is long, say how many sections there will be, and start at the most important part if I ask.
