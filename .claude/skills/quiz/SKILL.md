---
name: quiz
description: Ask interview-style questions about what was just built in UniSpace and review the answers. Run as /quiz, or /quiz UC-05.
argument-hint: "[UC-XX optional]"
disable-model-invocation: true
---

Quiz me on $ARGUMENTS (if empty: the last entry in `docs/LEARNING.md`).

1. Ask 3 questions, one at a time, the way a senior engineer would in an interview or FYP viva:
   - one backend or database question (e.g. why this lock order, what idempotency protects here),
   - one frontend or cloud question (e.g. why the `/api` rewrite, why presigned URLs),
   - one "what would break if…" question about this code.
2. Wait for my answer to each. Say what was right, what was missing, and give a model answer in 3–4 sentences.
3. At the end, write the 3 questions with model answers in a code block, ready to paste into the team WhatsApp group.
