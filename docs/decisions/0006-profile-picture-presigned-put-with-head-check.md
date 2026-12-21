# 0006: Profile pictures go straight to R2 with a presigned PUT, checked by HEAD on save

Date: 2026-12-21 · Use case: UC-03 · Status: accepted

## Context
Students upload a profile picture (JPG, PNG or WebP, 5 MB or less). Our backend is the free Render instance, so we do not want 5 MB files passing through it. A presigned URL only controls the declared type and length, not the real file, and a student must never be able to point their profile at somebody else's file.

## Options
| Option | Good | Bad |
|---|---|---|
| A. Upload through Express (multer) | One request, we see the bytes | The file passes the free Render instance; new package |
| B. Presigned PUT, signed type and length, `HEAD` check on save | No file through Express; no extra package beyond the two S3 ones | The declared type is not the real content; an unsaved upload stays in the bucket |
| C. Presigned POST with a size policy | R2 enforces the size range | A third package (`@aws-sdk/s3-presigned-post`) and a more complex form upload |

## Decision
We chose B: Express signs a short-lived PUT for `profiles/<userId>/<uuid>.<ext>`, and `PUT /api/profile/me` accepts only an own-prefix key whose object a `HEAD` request confirms (exists, 5 MB or less, allowed type).

## Why
- The file never passes through the free Render server.
- The key prefix and a strict UUID pattern make it impossible to point at another student's file.
- `HEAD` runs before the transaction (no lock held during a network call). Under the lock the saved key is compared once more: if another tab changed it after the "unchanged key" shortcut, the save is refused instead of storing an unchecked key.
- The old object is deleted after the commit, not awaited; a failed delete is logged and only leaves an orphan.

## Consequences
- Easier: no upload code on the server, no size policy to maintain, tests mock one small `storage.service.js`.
- Harder: orphans (uploaded but never saved, or old objects whose delete failed) need a cleanup job later (see `PROGRESS.md`). The real file content is not inspected.
- At scale: a node-cron cleanup of unsaved `profiles/` objects, an image-scanning step after upload, and a CDN in front of the bucket instead of per-request signed downloads.
