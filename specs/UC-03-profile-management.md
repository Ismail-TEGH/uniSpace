# UC-03: Profile Management

Source: `docs/srs/use-cases/UC-03-profile-management.md` · Requirements: 8, 9, 64 (profile fields); 40 (isolation) · Build: 1 · Branch: `feat/UC-03-profile-management`

## Requirements
- A signed-in student can open their profile, see how complete it is, fill it in, change it later, or skip the setup and keep using the app.
- Profile fields: picture, department, degree program, semester, courses they can teach, skills offered, skills wanted, weekly availability, bio, interests, strengths, teaching approach.
- Business rules
  - **Complete means (decided, follows the design):** department, degree program, semester, at least one course and at least one offered skill are set. Bio, wanted skills, interests, strengths, teaching approach, availability and picture are optional for the flag, but they raise the completion percentage.
  - **Completion percentage** is computed on read (not stored): the share of the 12 profile items that are filled (picture, department, degree program, semester, courses, skills offered, skills wanted, availability, bio, interests, strengths, teaching approach; the list is one constant). The design shows 80% when the five required items and some optional ones are done. The `is_complete` flag is stored and recomputed in the same transaction as every save.
  - **Skip is allowed.** The account stays fully usable. Browsing and booking need no profile.
  - **An action that needs missing details lists exactly what is missing.** A shared service function `missingFor(profile, feature)` returns the list for `TUTORING_GIG` (courses, availability), `FREELANCE_GIG` (skills offered) and `BARTER` (skills offered). UC-05 and UC-09 call it and answer `422 PROFILE_INCOMPLETE` with `error.fields` naming each missing item. UC-03 builds and tests the function; it does not build those gig and booking endpoints.
  - **Catalogue (decided):** skills are global; courses belong to one university. A student picks from the catalogue or adds a new entry.
    - New skill or course name: 2 to 50 characters; letters, digits, spaces and `. + # -` only (so `C++`, `C#`, `Node.js` work).
    - Normalise before de-duplicating: trim, collapse repeated spaces, compare case-insensitively. A course code also ignores `-` and spaces (`CS-301` = `CS 301`). Adding an entry that already exists returns the existing one.
    - Every new entry stores who created it and when (`created_by_id`, `created_at`), so UC-17 and UC-19 can let the admin review, merge or remove it later.
  - **Weekly availability (decided):** rows of day of week plus start and end time, no date. Start is before end on the same day (no slot crosses midnight), times are in 30-minute steps, the minimum slot is 30 minutes, and slots on the same day never overlap (checked in the service and by a database constraint). All times are Pakistan time (`Asia/Karachi`). Availability is only a **weekly template**: real bookings (UC-09) use exact `timestamptz` values built from it in `Asia/Karachi`, and the booking overlap rule is separate.
  - **Picture (decided):** JPG, PNG or WebP up to 5 MB, uploaded straight from the browser to Cloudflare R2 with a presigned URL. The profile stores only the object key (`picture_key`, nullable). The picture is shown through a short-lived presigned download URL.
  - **Isolation:** the profile is always the token's own (`/me` endpoints); a course id from another university gets 404, same as a missing one.
  - Limits (see Open decisions) live in `src/constants.js`.
- Out of scope
  - Notification preferences on Settings (UC-15) and the password page (done in UC-24).
  - Showing another student's profile (UC-07), rating average and count (UC-14 fills them; the columns exist, they stay 0).
  - Gig and booking endpoints that use `missingFor` (UC-05, UC-09).
  - Admin review, merge or removal of catalogue entries (UC-17, UC-19).
  - Profile privacy controls (listed as a later idea in the SRS overview).

## Design
**Data (schema change, needs your approval before the migration):** new tables, each child table carries its own `university_id` with a composite foreign key to its parent, per decision A6 (Table 3.23 says `user_skill`, `user_course` and `availability` follow their owner; they also get the column so every query can filter by `universityId`).
- `profile`: PK/FK `user_id`; `university_id`; `department`, `degree_program` (text); `semester` (int 1 to 12); `bio` (text); `interests`, `strengths` (text lists); `teaching_approach` (text); `picture_key` (text, nullable; **new column, not in the SRS data dictionary**, recorded in `docs/srs/05-decisions.md`); `rating_average`, `rating_count` (default 0); `is_complete` (bool, default false); timestamps.
- `skill`: PK `id`; `name`; `normalized_name` UNIQUE; `created_by_id` (nullable, null = seeded); `created_at`. Global, no `university_id`.
- `course`: PK `id`; `university_id`; `code`; `name`; `normalized_code`; UNIQUE (`university_id`, `normalized_code`); `created_by_id` (nullable); `created_at`. Unique (`id`, `university_id`) for the composite foreign keys.
- `user_skill`: (`user_id`, `skill_id`, `kind` OFFERED or WANTED) UNIQUE; `university_id`.
- `user_course`: (`user_id`, `course_id`) UNIQUE; `university_id`; the composite foreign key to `course` makes a course of another university impossible.
- `availability`: PK `id`; `user_id`; `university_id`; `day_of_week` (1 to 7); `start_minute`, `end_minute` (0 to 1440, minutes since midnight).
- Constraints in a raw SQL migration (Table 3.24 style): `chk_availability` (`start_minute < end_minute`, both multiples of 30, `end_minute - start_minute >= 30`, `day_of_week` 1 to 7); `ex_availability_overlap` (`EXCLUDE USING gist (user_id WITH =, day_of_week WITH =, int4range(start_minute, end_minute) WITH &&)`, needs `btree_gist`, which UC-09 will also use); `chk_semester`.
- Locks and idempotency (Table 3.25 has no row for profile): saving a profile locks only its own profile row (`SELECT … FOR UPDATE`) so two saves from two tabs run one after the other; no wallet, booking or user lock. A save replaces the whole set (skills, courses, slots) in one transaction, so repeating the same request gives the same result (idempotent by design). Catalogue create is idempotent through the unique normalised name or code.
- Seed (`prisma/seed.js`, dev only): about 40 common skills (global) and a few University of Gujrat courses. Courses are never seeded in production.

**API** (full detail goes to `api-contract.md` when each is built; all need the `access` cookie)
- `GET /api/profile/me`: the profile (empty shape if none yet), `isComplete`, `completionPercent`, and `missing` per feature. Picture as a short-lived download URL.
- `PUT /api/profile/me`: whole-profile save: fields, `offeredSkillIds`, `wantedSkillIds`, `courseIds`, `availability` (`[{ day, start: "16:00", end: "18:00" }]`), `pictureKey`. Creates the profile row on first save.
- `GET /api/catalog/skills?q=` and `GET /api/catalog/courses?q=`: search (courses of the token's university only), at most 20 results.
- `POST /api/catalog/skills` and `POST /api/catalog/courses`: create, or return the existing entry. Courses are created in the token's university.
- `POST /api/profile/picture-upload-url`: `{ contentType, sizeBytes }` returns `{ uploadUrl, key }`, a presigned PUT for `profiles/<userId>/<uuid>.<ext>`, valid a few minutes, with the declared length signed so a bigger file is refused by R2.

**Statuses:** none (no state machine). Only the `is_complete` flag.

**UI** (read a design file only when building that task)
- `/profile/setup`: `profile-setup-step-3-of-3` ("Skip for now" and "Skip for Now" go to `/dashboard`; "Save & Continue" saves then goes to `/dashboard`). The "Verify" page redirect changes from `/dashboard` to `/profile/setup`.
- `/profile`: `my-profile`: current profile, completion bar, edit.
- `/settings`: `settings`: the account and profile links only, and the existing link to `/settings/password`. The notification part waits for UC-15.
- Placeholder `/dashboard`: a reminder card listing what is missing, with a link to `/profile`.
- Design notes: the setup screen says "JPG, PNG up to 5 MB"; the agreed rule is JPG, PNG or WebP up to 5 MB (requirement 62), so the label changes to match.

**Edge cases and error codes** (code, HTTP status)
- Bad field, too long text, semester outside 1 to 12, too many items: `VALIDATION_ERROR` 400 with `fields`.
- A skill or course id that does not exist, or a course of another university: `NOT_FOUND` 404 (same answer for both).
- Overlapping, non-30-minute or midnight-crossing slot: `VALIDATION_ERROR` 400 on `availability` (the database constraint is the last guard; a conflict that still reaches it becomes the same 400, never a 500).
- Same skill in both offered and wanted: `VALIDATION_ERROR` 400.
- Picture of a wrong type or over 5 MB at the upload-url step: `VALIDATION_ERROR` 400. A `pictureKey` that is not under the student's own `profiles/<userId>/` prefix: `VALIDATION_ERROR` 400 (nobody can point their profile at someone else's file).
- A name that normalises to an existing entry: 200 with the existing entry (not an error).
- Catalogue create too often: `RATE_LIMITED` 429.
- Admin account calling profile endpoints: `FORBIDDEN` 403 (the admin has no university and no profile).
- R2 not reachable when signing: logged with `console.error`, 502 `STORAGE_UNAVAILABLE`.

## Decisions
- **Completeness follows the design, not the first answer.** Required: department, degree program, semester, one course, one offered skill. The first answer I gave (bio required, course or availability) disagreed with the design screen's Required and Optional badges; you chose the design.
- **Seeded catalogue plus student-added entries** · seeded-only (admin has no UI until UC-19) and free text only (weak matching in UC-06) rejected.
- **`picture_key` is a new nullable column** on `profile`, outside the SRS data dictionary; recorded in `docs/srs/05-decisions.md`.
- **Availability stored as day plus minutes since midnight**, not as times with a time zone · hourly grid rejected · it matches the design's day / start / end rows and lets one exclusion constraint forbid overlaps.
- **One `PUT /api/profile/me` replaces the whole profile** · one endpoint per field group rejected · the setup page has one Save button and the replace is naturally repeat-safe.
- **Presigned PUT with a signed length** · server-side upload through Express rejected (a 5 MB file would pass through the free Render instance) · presigned POST with a size policy considered; it needs one more package, so the simpler signed-length PUT is the default (see Open decisions).
- **Profile row is created on the first save**, not at registration · creating it in `activateAccount` rejected so UC-01 and UC-24 stay unchanged. `GET` of a missing profile returns an empty shape.
- `university_id` is also added on `user_skill`, `user_course` and `availability` (A6 spirit) so every query filters by it.

## Open decisions (all defaults accepted in the spec review; task 5 additions below)
1. **Packages for R2.** The S3 client (`@aws-sdk/client-s3`) and the presigner (`@aws-sdk/s3-request-presigner`) are in the project stack but not installed. Installing them needs your approval in task 5. Alternative for stricter size checks: `@aws-sdk/s3-presigned-post` (a third package).
2. **Limits (in `src/constants.js`):** bio and teaching approach 500 characters; interests and strengths up to 10 items of 30 characters; offered, wanted and courses up to 15 each; availability up to 28 slots; catalogue create 20 per hour per student.
3. **Department and degree program are free text** (2 to 100 characters) in this use case. A fixed list per university would need an admin screen (UC-19). Free text makes UC-06 filtering weaker.
4. **Interests and strengths as text lists** (the SRS gives no type). If you prefer one text box each, say so before task 1.
5. **`/settings` page** is included in a small form (account, profile link, password link) because the INDEX lists `settings` under UC-03. Drop task 10 if you would rather build it with UC-15.
6. **R2 setup (task 5):** I will give you the exact `.env` names to fill and the CORS policy to paste into the `unispace-dev` bucket. You already have the access key, secret and endpoint. I never read `.env`.
7. **The SRS use-case file and the FYP .docx** do not mention `picture_key`, the catalogue rules or the availability rules; update them when you next edit the SRS.

## Tasks
- [x] 1. Schema and migration (**ask first**): the six tables above, composite foreign keys, then a raw SQL migration for the CHECKs and the exclusion constraint; `npm run migrate:test`; Prisma client regenerated. No endpoint yet.
- [x] 2. Constants and seed: limits and the completeness item list in `src/constants.js`; about 40 skills for every environment and a few UoG courses on dev only in `prisma/seed.js`.
- [x] 3. Catalogue endpoints (`GET` and `POST` for skills and courses): normalisation helper, validator, service, limiter, contract entries, tests. Also added `requireStudent` (403 for the admin) to `auth.middleware.js` and a `source` argument to `validate` for query strings. Course code is 2 to 20 characters (letters, digits, spaces, `-`); course name 2 to 100 (letters, digits, spaces and `. + # - & ( ) ,`); skill names keep 2 to 50.
- [x] 4. `GET` and `PUT /api/profile/me`: validator, service (lock the profile row, replace the sets, recompute `is_complete`, 404 on foreign course), `missingFor` function, completion percent, contract entries, tests. Picture is accepted as a key here but not yet signed.
- [x] 5. Picture upload: install the two S3 packages (approved in the spec review, `@aws-sdk/client-s3` and `@aws-sdk/s3-request-presigner`), `storage.service.js` for presigned PUT and GET, `HEAD` and `DELETE` of an object, `POST /api/profile/picture-upload-url`, the key-prefix check in the `PUT`, `.env.example` names, the CORS text for you, contract entry, tests with the storage client mocked.
  - **HEAD before accepting a key (added in review):** when `PUT` carries a `pictureKey` that differs from the saved one, the service first sends a `HEAD` for that object. It must exist, be 5 MB or less and have an allowed content type (JPG, PNG, WebP); otherwise 400 `VALIDATION_ERROR` on `pictureKey`, and nothing is saved. An unchanged key is not checked again. The `HEAD` runs before the transaction, so no database lock is held during the network call.
  - **Delete the old object after the commit (added in review):** when a save replaces or removes `picture_key`, the old R2 object is deleted after the commit, not awaited; a failure is logged with `console.error` and never changes the response. Nothing is deleted when the key is unchanged or the save fails.
- [x] 6. Frontend shared pieces: catalogue picker (search, pick, add new), availability editor, picture uploader. Only what the pages need. Built as `components/profile/TagPicker.js`, `AvailabilityEditor.js`, `PictureUploader.js`; they call `apiFetch` directly (no wrapper file), times are 30-minute dropdowns, the preview blob URL is revoked on change and unmount. Not yet seen in a browser (no page uses them until task 7); only `npm run lint` ran.
- [x] 7. Frontend `/profile/setup` (read `profile-setup-step-3-of-3`): save, skip, field errors, and change the verify page redirect to it. Built as `app/(app)/profile/setup/page.js`, `components/profile/ProfileForm.js` (owns all state, reused by task 8 through `redirectTo`, `saveLabel`, `skipHref`) and small cards in `components/profile/setup/` (`BasicInfoCard`, `AcademicCard`, `SkillsCard`, `AvailabilityCard`, `AboutCard`, `CompletionCard`, `FeaturesCard`, plus `SectionCard` and `Field`). Full name and university are read-only; department and degree program are free text. `npm run lint` and `npm run build` pass; not yet checked by hand in a browser.
- [x] 8. Frontend `/profile` (read `my-profile`): view, completion bar, edit with the same form. Built as `app/(app)/profile/page.js` plus `ProfileForm` `variant="edit"` (summary card `ProfileSummaryCard.js`, design titles and no step numbers through the cards' `title` and `number={null}` props, Cancel and Save Changes; a good save stays on the page, reloads and shows "Profile saved"). Department and degree program stay text inputs, no "Preview Public Profile" button (UC-07), no sidebar yet. `npm run lint` and `npm run build` pass; not yet checked by hand in a browser.
- [x] 9. Dashboard reminder card listing the missing items, linked to `/profile`. Built as `components/profile/ProfileReminder.js` (fetches `GET /api/profile/me` itself; loading, error with retry, hidden when complete, warning card with the missing list); the dashboard renders it for students only (the admin gets 403). `npm run lint` ran; browser checks still to be run by a person.
- [x] 10. Frontend `/settings` shell (read only the account and profile parts of `settings`). Built as `app/(app)/settings/page.js` plus `components/settings/AccountCard.js` (fetches `GET /api/auth/me`; loading, error with retry, success; "Active" and "Verified" are fixed labels) and `LogoutCard.js`; it reuses `ChangePasswordForm`. The temporary `/settings/password` page is deleted and the dashboard link now goes to `/settings`. No Notifications card or Save/Cancel footer (UC-15). `npm run lint` and `npm run build` ran; browser checks still to be run by a person.
- [x] 11. Docs: `docs/srs/05-decisions.md` rows (done with this spec), `api-contract.md` verified, the UC-19 note in `PROGRESS.md` (done with this spec). `docs/LEARNING.md` and the final PROGRESS update stay in `/finish`. Checked: the four decision rows exist (picture key, catalogue, availability, completeness); the 7 UC-03 endpoints in `api-contract.md` match the routes, validators, `constants.js` limits and rate limiter; the UC-19 catalogue-review note is in `PROGRESS.md`. No contract change was needed.

## Acceptance criteria
- [ ] Given a signed-in student with no profile, when opening the profile, then the empty shape comes back with `isComplete: false`, 0 percent and the missing list.
- [ ] Given department, degree program, semester, one course and one offered skill, when saving, then `is_complete` is true; removing the last offered skill and saving makes it false again.
- [ ] Given only optional fields filled, when saving, then `is_complete` stays false.
- [ ] Given a student who skips setup, when opening the dashboard, then the account works and a reminder lists exactly the missing items.
- [ ] Given a tutoring gig action with no course or no availability, when calling `missingFor` for `TUTORING_GIG`, then the list names exactly the missing parts.
- [ ] Given a course id of another university, when saving, then 404, same as a missing id, and nothing is saved.
- [ ] Given two students of different universities, when each lists courses, then each sees only their own university's courses.
- [ ] Given the names `CS-301` and `CS 301`, when adding the second, then the existing course is returned and no new row is created.
- [ ] Given the name `c++` and an existing `C++`, when adding a skill, then the existing one is returned; `C#` and `Node.js` are accepted; `Math<script>` is refused with 400.
- [ ] Given two slots that overlap on one day, or a 45-minute step, or a slot ending before it starts, when saving, then 400 and the saved profile is unchanged.
- [ ] Given the same `PUT` sent twice, then the result is identical and nothing is duplicated.
- [ ] Given a picture request of 6 MB or a PDF, then 400; given a JPG of 1 MB, then a presigned URL for `profiles/<userId>/…` comes back.
- [ ] Given a `pictureKey` under another student's prefix, when saving, then 400.
- [ ] Given a `pictureKey` whose object does not exist, is over 5 MB or has a type other than JPG, PNG or WebP, when saving, then 400 and the profile is unchanged.
- [ ] Given a student who replaces or removes the picture, when the save commits, then the old R2 object is deleted afterwards; if the delete fails, the save still succeeds and the failure is logged.
- [ ] Given a newly verified student, when the verify succeeds, then the browser goes to `/profile/setup`; "Skip for now" goes to `/dashboard`.
- [ ] Given each setup state (empty, field errors, saved), then the page matches the design.

## Tests required
- Completeness rule → exactly the five required items make `is_complete` true; each missing one keeps it false; optional items alone never make it true; the flag is recomputed on every save, including when something is removed.
- Completion percent → counts the filled items from the constant list.
- `missingFor` → `TUTORING_GIG` lists courses and availability, `FREELANCE_GIG` and `BARTER` list offered skills; a full profile returns an empty list.
- University isolation → a course id from another university gives 404 and the response is identical to a missing id; the course search returns only the token's university; a body `universityId` is ignored; the admin gets 403.
- Catalogue normalisation → trim, collapsed spaces, case-insensitive match for skills; `CS-301` equals `CS 301` for courses; the same name in two universities creates two courses; the same skill name is one global row; `created_by_id` is saved.
- Catalogue character rules → length 1 and 51 refused, `C++`, `C#`, `Node.js` accepted, `<`, `;`, emoji refused.
- Availability → overlap refused by the service and, with the check bypassed in a direct insert, by the exclusion constraint; 45-minute step, 15-minute slot, midnight-crossing and `day_of_week` 8 refused; adjacent slots (16:00 to 17:00 and 17:00 to 18:00) accepted.
- Idempotent save → the same `PUT` twice leaves the same rows; two parallel saves end with one consistent set (profile row lock).
- Replace semantics → removed skills, courses and slots disappear after a save.
- Offered and wanted overlap → the same skill in both is refused.
- Picture → type and size refused at the upload-url step; the returned key is under the student's own prefix; a `pictureKey` of another student is refused; the signer is mocked, so no real R2 call.
- Picture `HEAD` check → a missing object, a 6 MB object and a `application/pdf` object each give 400 and save nothing; a valid object is accepted; an unchanged key makes no `HEAD` call; a `HEAD` network error gives 502 `STORAGE_UNAVAILABLE` and saves nothing.
- Old picture cleanup → replacing and removing the key each call delete once, after the commit; an unchanged key and a failed save call it zero times; a delete error is logged and the response is still 200 (storage client mocked).
- Catalogue rate limit → the 21st create in an hour gives 429 (limiter cleared with `resetKey` in tests).
- Storage failure → a signer error is logged with `console.error` and gives 502 `STORAGE_UNAVAILABLE`.
- Frontend (by hand, no test runner yet): the setup page states, skip, picker add-new, slot editor errors, picture upload with the CORS policy, redirect after verify, the dashboard reminder, `/profile` edit, `/settings` links.
