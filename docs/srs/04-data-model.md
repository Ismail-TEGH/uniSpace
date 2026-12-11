# Data model, isolation, constraints, locking

<!-- Source: UniSpace FYP documentation (final scope, decisions resolved 11 Dec 2026). Edit the FYP doc first, then this file. -->

## 3.9. Data Model

The data model is the logical structure of the persistent classes of Section 3.7.5. UniSpace stores its data in PostgreSQL through the Prisma ORM. In the diagrams PK marks a primary key, FK a foreign key, UK a unique key and UK\* a partial unique index. The workflow puts universityId on every university-owned table, so every query can be limited to one campus (Section 3.9.1); global tables carry none. Figures 3.37 to 3.41 show the whole model in five parts. Column names follow the workflow data model (for example scheduledStart, scheduledEnd, respondBy, awaitingConfirmationSince, sequence) written in database style. The eight child tables also carry their own university_id, protected by a composite foreign key to their parent row (team decision A6, Section 3.9.1).

![er_a.png](diagrams/er_a.png)

*Figure 3.37: Entity Relationship Diagram: Accounts, Wallet and Notifications*

![er_b.png](diagrams/er_b.png)

*Figure 3.38: Entity Relationship Diagram: Gigs, Bookings and Escrow*

![er_b.png](diagrams/er_b-2.png)

*Figure 3.39: Entity Relationship Diagram: Disputes, Barter and Reviews*

![er_b.png](diagrams/er_b-3.png)

*Figure 3.40: Entity Relationship Diagram: Recordings, Transcripts and Administration*

![er_b.png](diagrams/er_b-4.png)

*Figure 3.41: Entity Relationship Diagram: Messaging, Delivery and Cancellation*

The cardinalities of the relationships are as follows:

- One university has many email domains and many students; each student has one profile and one wallet, and every university-owned record carries its university_id.

- One wallet has many ledger entries; entries are only added and never changed.

- One student offers many gigs; a gig has many flagged items over its life, but only one with status PENDING at a time.

- One booking has at most one escrow hold, one dispute, one review and one recording; a recording exists only for an online tutoring booking.

- One recording has many transcript segments, and one booking has two recording consents, one for each participant.

- One barter pact has many term revisions, two sessions, up to two reviews (one per student) and at most one open dispute.

- One booking or barter pact has exactly one message thread; a thread has many messages and a message has many attachments. The administrator reads a thread only while its booking or pact is disputed or after the dispute is resolved.

- One booking has many delivery files and many cancellation requests, of which only one can be open (PENDING) at a time.

- One student has one notification preference for each notification type.

*Table 3.22: Data Dictionary*

| **Table** | **Keys** | **Description** |
|---|---|---|
| university | PK id; UK name | Name of the university and whether it is active. Global table: no university_id. |
| university_domain | PK id; FK university_id; UK domain | Approved email domains of a university and their active flag. |
| user_account | PK id; FK university_id (NULL only for the admin); UK email (normalized) | Name, bcrypt password hash, time of the last password change (ends older sessions), role (STUDENT or ADMIN), verification flag and status. CHECK: students have a university, the admin has none. |
| otp_code | PK id; FK university_id, user_id | Purpose (VERIFY_EMAIL or RESET_PASSWORD), hash of the OTP, expiry time, attempt counter (0 to 5) and use time. |
| profile | PK/FK user_id; FK university_id | Department, degree program, semester, bio, interests, strengths, teaching approach, rating average and count, completeness flag. |
| wallet | PK id; FK university_id; FK/UK user_id | Campus Credits and Real Coin balances (whole numbers, CHECK never negative). |
| wallet_transaction | PK id; FK university_id, wallet_id; UK idempotency_key | Append-only ledger: currency, amount (\> 0), direction, reason and reference. UPDATE and DELETE are blocked. |
| topup_session | PK id; FK university_id, user_id; UK safepay_ref | Safepay sandbox top-up with its reference, status and the time the webhook was verified. |
| gig | PK id; FK university_id, provider_id | Service type, category, title, description, price (whole number), cover image key, course (FK to course), prerequisites, currency (CAMPUS_CREDITS or REAL_COIN; always REAL_COIN for freelance), duration, topics covered (list of text, tutoring only), delivery method and status (DRAFT, PENDING_REVIEW, PUBLISHED, PAUSED, REJECTED, ARCHIVED). |
| flagged_item | PK id; FK university_id, gig_id, reviewed_by; UK\* (gig_id) where status = PENDING | Matched phrases and the administrator’s decision (PENDING, APPROVED, REJECTED). |
| keyword_rule | PK id; UK phrase | Phrase used by the cheating filter and whether it is active. Global table. |
| booking | PK id; FK university_id, gig_id, seeker_id, provider_id | Scheduled start and end (tutoring only; empty for freelance bookings), delivery deadline (date, freelance bookings only), currency, amount, status, response deadline (6 hours after the request), awaiting-confirmation time (starts the 24, 48 and 72-hour timers) and completion time. Delivery link and delivery time. An exclusion constraint forbids overlapping tutoring bookings of one provider while they are PENDING, CONFIRMED or IN_PROGRESS. The times at which the 24-hour and 48-hour reminders were sent (reminder_24h_sent_at, reminder_48h_sent_at; empty until sent; team decision A5). |
| escrow_hold | PK id; FK university_id; FK/UK booking_id; FK wallet_id | Reserved amount, currency, status (HELD, RELEASED, REFUNDED) and settlement time; settled only once. |
| delivery_file | PK id; FK university_id, booking_id | Storage key, file name, type and size (up to 25 MB) of a file delivered with freelance work. |
| cancellation_request | PK id; FK university_id, booking_id, requested_by; UK\* (booking_id) where status = PENDING | Reason, status (PENDING, ACCEPTED, DECLINED, ESCALATED) and the times of the request and the answer. |
| dispute | PK id; FK university_id, booking_id, barter_pact_id, resolved_by | Opened by (SEEKER, PROVIDER or SYSTEM), reason (for example CANCELLATION_REQUEST), report text, status, outcome (RELEASE or REFUND for booking disputes; PACT_COMPLETED or PACT_CLOSED for barter disputes), reason of the decision (for a barter dispute it states the decision for each unconfirmed session) and resolver; exactly one of booking_id and barter_pact_id is set. |
| barter_pact | PK id; FK university_id, proposer_id, partner_id | Offered and wanted skill, agreed terms and status (PENDING, ACCEPTED, IN_PROGRESS, PARTIALLY_COMPLETED, COMPLETED, DISPUTED, CANCELLED, CLOSED_AFTER_REVIEW). |
| barter_terms_revision | PK id; FK university_id, pact_id, proposed_by | Each proposed change of the terms and whether both students agreed. |
| barter_session | PK id; FK university_id, pact_id, provider_id, receiver_id; UK (pact_id, sequence) | Sequence (1 or 2), scheduled start and end, delivery method (ONLINE or IN_PERSON), status (PENDING or CONFIRMED) and the receiver’s confirmation time. |
| review | PK id; FK university_id, booking_id, barter_pact_id, reviewer_id, reviewee_id; UK\* (booking_id); UK\* (barter_pact_id, reviewer_id) | Rating (1 to 5), comment and removal flag. Exactly one of booking_id and barter_pact_id is set. A paid booking has one review (by the seeker about the provider); a pact has up to two (one per student). Eligibility is checked by the backend (Section 3.9.2). |
| review_report | PK id; FK university_id, review_id, reported_by | Reason and status of a reported review. |
| notification | PK id; FK university_id, user_id | Type, message and read flag. |
| notification_preference | PK (user_id, type); FK university_id, user_id | E-mail on or off for one notification type of one student. In-app notifications and security e-mails are not switched off by it. |
| message_thread | PK id; FK university_id, booking_id, barter_pact_id; UK\* (booking_id); UK\* (barter_pact_id) | The chat of one booking or one pact, with its read-only flag. Exactly one of booking_id and barter_pact_id is set. |
| message | PK id; FK university_id, thread_id, sender_id | Sender, sender role (STUDENT or ADMIN, shown as “UniSpace Admin”), text and time. UPDATE and DELETE are blocked. |
| message_attachment | PK id; FK university_id, message_id | Storage key, file name, type and size (up to 25 MB) of an attached file. |
| recording | PK id; FK university_id; FK/UK booking_id | Cloud storage key, duration and status (UPLOADING, UPLOADED, TRANSCRIBING, READY, FAILED). FAILED is final; no retry is offered (team decision). A recording and its transcript are deleted 30 days after the booking ends, or 30 days after an open dispute is closed (A11). |
| recording_consent | PK id; FK university_id, booking_id, user_id; UK (booking_id, user_id) | Time at which each participant agreed to be recorded. |
| transcript_segment | PK id; FK university_id, recording_id | Start time, end time and text of a segment. |
| audit_log | PK id; FK admin_id | Important administrator actions with target, reason and details. Global table: no university_id. |
| Supporting tables | PK id | skill (global, no university_id), course (university-owned, with university_id), user_skill, user_course, availability (it follows its owner, the profile) and gig_skill (the link between a gig and a skill of the global skill catalogue, up to 8 per gig; it follows its gig), and setting (global, for example the welcome bonus) complete the profile, matching and administration functions. |

### 3.9.1. University Isolation

University isolation is a rule of the data model and of the backend, not only of the web pages. Every university-owned record belongs to exactly one university, and this isolation is mandatory. The workflow states that every university-owned table carries universityId; on the tables of the first group in Table 3.23 this is a university_id column, a required foreign key to university. The eight child tables also store a redundant, required university_id column, so their isolation is enforced by the database as well (team decision A6). A student’s university_id is copied from the email domain at registration and is placed in the access token; the backend reads it from the token and never from the request body or the URL. Every query and every update of a university-owned table includes this condition through the university-scope middleware and the service layer, so the data access code cannot forget it.

A request for a record of another university gets the same answer as a record that does not exist (not found), so that the existence of foreign records is not revealed. The workflow states a general rule: every university-owned table also carries universityId. That rule is established. Its entity definitions show the column on university_domain, user_account, gig, flagged_item, wallet, wallet_transaction, booking, escrow_hold, dispute, barter_pact, review, notification, recording and course; Course is therefore university-specific, while Skill has none and is global. Global records carry no university_id: the university table itself, the administrator account (university_id is NULL and a CHECK ties this to the ADMIN role), keyword_rule, setting, audit_log and the skill catalogue. The definitions of eight child tables (otp_code, profile, topup_session, barter_terms_revision, barter_session, review_report, recording_consent, transcript_segment) list no universityId. Their rows still belong to one university through their parent row, so university isolation applies to them either way. By team decision A6, each of them also stores its own redundant university_id, so composite foreign keys protect them too, in the same way as booking (gig_id, university_id) points to gig (id, university_id). The new tables message_thread, message, message_attachment, delivery_file, cancellation_request and notification_preference all carry a required university_id, and a thread, message, attachment, delivery file or cancellation request of another university behaves as not found.

*Table 3.23: Ownership of Tables by University*

| **Group** | **Tables** | **university_id** |
|---|---|---|
| University-owned, universityId shown in the workflow entity definitions | university_domain, user_account (students), gig, flagged_item, wallet, wallet_transaction, booking, escrow_hold, dispute, barter_pact, review, notification, recording, message_thread, message, message_attachment, delivery_file, cancellation_request, notification_preference, course (the tables on which the workflow data model shows universityId) | Required (NOT NULL), foreign key to university |
| University-scoped child tables (own column, A6) | otp_code, profile, topup_session, barter_terms_revision, barter_session, review_report, recording_consent, transcript_segment (their definitions in the workflow do not list universityId; user_skill, user_course, availability and gig_skill also follow their owner) | Isolation is mandatory. A redundant university_id (NOT NULL) with a composite foreign key to the parent row (A6) |
| Global | university, user_account (the administrator), keyword_rule, setting, audit_log, skill | None (the administrator row has NULL) |

### 3.9.2. Database Constraints

The rules that protect money, slots and reviews are enforced by PostgreSQL itself, so that a bug or a repeated request in the application cannot break them. Table 3.24 lists them. The exclusion constraint and the partial unique indexes cannot be written in the Prisma schema; they are added in raw SQL migration files (the exclusion constraint needs the btree_gist extension).

*Table 3.24: Database Constraints*

| **Constraint** | **Table** | **Definition** | **Rule protected** |
|---|---|---|---|
| uq_domain | university_domain | UNIQUE (domain) | One domain belongs to one university. |
| uq_user_email | user_account | UNIQUE (email); the email is stored trimmed and lower-case | No two accounts share an email. |
| chk_user_scope | user_account | CHECK ((role = ‘ADMIN’ AND university_id IS NULL) OR (role = ‘STUDENT’ AND university_id IS NOT NULL)) | Students belong to one university; the admin is global. |
| chk_otp_attempts | otp_code | CHECK (attempts BETWEEN 0 AND 5) | An OTP locks after 5 wrong attempts. |
| chk_otp_purpose | otp_code | CHECK (purpose IN (‘VERIFY_EMAIL’,‘RESET_PASSWORD’)) | A code can only be used for the purpose it was issued for. |
| uq_wallet_user, chk_balance | wallet | UNIQUE (user_id); CHECK (campus_credits \>= 0 AND real_coin \>= 0); integer columns | One wallet per student, never negative, whole numbers. |
| chk_gig_price | gig | CHECK (price \> 0); integer column | A price is always a whole number. |
| uq_ledger_key | wallet_transaction | UNIQUE (idempotency_key); CHECK (amount \> 0); UPDATE and DELETE revoked and blocked by a trigger | Append-only ledger; a repeated request cannot book money twice. |
| uq_escrow_booking | escrow_hold | UNIQUE (booking_id); CHECK (status IN (‘HELD’,‘RELEASED’,‘REFUNDED’)) | One hold per booking, settled once. |
| ex_booking_overlap | booking | EXCLUDE USING gist (provider_id WITH =, tstzrange(scheduled_start, scheduled_end) WITH &&) WHERE (scheduled_start IS NOT NULL AND status IN (‘PENDING’,‘CONFIRMED’,‘IN_PROGRESS’)) | A provider cannot be booked twice for overlapping time; a PENDING request holds the slot until it is accepted, rejected, cancelled or expired. Rows with no scheduled time (freelance) are skipped. |
| uq_flag_pending | flagged_item | UNIQUE (gig_id) WHERE status = ‘PENDING’ | One open flagged item per gig. |
| chk_review_target | review | CHECK (num_nonnulls(booking_id, barter_pact_id) = 1); CHECK (rating BETWEEN 1 AND 5) | A review belongs to exactly one booking or one pact. |
| uq_review_booking | review | UNIQUE (booking_id) WHERE booking_id IS NOT NULL | One review per completed paid booking. This index does not check who writes it or whether the booking is completed (see below). |
| uq_review_pact | review | UNIQUE (barter_pact_id, reviewer_id) WHERE barter_pact_id IS NOT NULL | One review per student in a barter pact (two per pact). It does not check participation or completion (see below). |
| chk_dispute_target, uq_dispute_open | dispute | CHECK (num_nonnulls(booking_id, barter_pact_id) = 1); UNIQUE (booking_id) and UNIQUE (barter_pact_id) WHERE status = ‘OPEN’; CHECK (opened_by IN (‘SEEKER’,‘PROVIDER’,‘SYSTEM’)) | One open dispute per booking or pact. |
| uq_session | barter_session | UNIQUE (pact_id, sequence); CHECK (sequence IN (1,2)) | Exactly two sessions per pact. |
| chk_session_time | barter_session | CHECK (delivery_method IN (‘ONLINE’,‘IN_PERSON’)); CHECK (scheduled_end \> scheduled_start) | A session has a valid method and time window. |
| uq_consent | recording_consent | UNIQUE (booking_id, user_id) | One consent per participant. |
| uq_recording | recording | UNIQUE (booking_id) | One recording per booking. |
| chk_thread_target, uq_thread_booking, uq_thread_pact | message_thread | CHECK (num_nonnulls(booking_id, barter_pact_id) = 1); UNIQUE (booking_id) WHERE booking_id IS NOT NULL; UNIQUE (barter_pact_id) WHERE barter_pact_id IS NOT NULL | One thread per booking and per pact, never for both. |
| trg_message_append_only | message | UPDATE and DELETE revoked and blocked by a trigger | A message is never edited or deleted. |
| chk_attachment_size | message_attachment, delivery_file | CHECK (size_bytes \> 0 AND size_bytes \<= 26214400) | No file is larger than 25 MB. |
| uq_cancel_open | cancellation_request | UNIQUE (booking_id) WHERE status = ‘PENDING’; CHECK (status IN (‘PENDING’,‘ACCEPTED’,‘DECLINED’,‘ESCALATED’)) | One open cancellation request per booking. |
| pk_notification_pref | notification_preference | PRIMARY KEY (user_id, type) | One setting per student and notification type. |
| fk_same_university | all tables with university_id, including the new tables and the eight child tables (A6) | Composite foreign keys (parent id, university_id) | A row never points to a row of another university. This includes the eight child tables (A6). |

Review eligibility. The unique indexes only stop a second review of the same kind. They do not show that the writer took part, or that the booking or pact is finished. The review service therefore checks, inside the request, that (1) the reviewer is a verified, active student of the same university; (2) for a paid booking, the reviewer is the seeker of that booking, the reviewee is its provider, and the booking status is COMPLETED; (3) for a barter pact, the reviewer is one of its two students, the reviewee is the other student, and the pact status is COMPLETED; and (4) no review exists yet for that booking, or for that pact and reviewer. A DISPUTED or CANCELLED booking cannot be reviewed, and a pact that is CLOSED_AFTER_REVIEW cannot be reviewed.

Slot protection and stale requests. PENDING, CONFIRMED and IN_PROGRESS bookings block the slot, and a booking becomes free again as soon as its status changes to REJECTED, EXPIRED or CANCELLED. The exclusion constraint can only look at stored rows, not at the clock, so a PENDING booking whose response deadline has passed but which the scheduled job has not yet expired would still block the slot. To prevent this, the booking request first expires and refunds the overlapping PENDING bookings of that provider whose respondBy has passed, inside the same transaction, and only then inserts the new booking.

Booking times. Tutoring bookings carry scheduledStart and scheduledEnd and are checked for overlap. A freelance booking has no scheduled time: scheduledStart and scheduledEnd are empty and it is not checked for overlap. Instead it carries the deliveryDeadline, a date chosen by the seeker when requesting the service.

### 3.9.3. Transactions, Locking and Idempotency

Every operation that changes money or booking state runs in one database transaction and takes row locks in one global order: user, then wallets (lowest id first), then booking, then escrow hold. Other rows that an operation needs (the OTP row, a barter pact, a dispute) are locked after these. An operation locks only the rows it changes or must protect: accepting a request locks the booking alone, while every refund, release or credit locks the wallet it changes before the booking and the escrow hold, and the user row is locked only when the user’s own state changes (account verification). The wallet to lock is found by an unlocked read of an id that never changes (escrow_hold.wallet_id for a refund, booking.provider_id for the provider’s wallet on release), and every state is re-read after the locks are taken. The order is the same everywhere, so two requests cannot wait for each other. If the state is not the expected one after the locks, the operation stops; this is what makes a repeated request or a job that runs twice harmless. Balances are changed with conditional updates (for example, reduce campus_credits only where campus_credits \>= price), and the ledger entry is written in the same transaction. Emails and notifications are sent after the commit, never inside it. The only raw-SQL row-lock helper of the backend is used for these locks. Table 3.25 lists the operations with their proposed endpoints from the workflow.

*Table 3.25: Transactions, Locking and Idempotency*

| **Operation (endpoint)** | **Transaction and locks** | **Idempotency** | **After commit** |
|---|---|---|---|
| Register and verify (POST /auth/register, /auth/verify-otp) | Create user and OTP. On verify: lock the user, then its OTP row; set the OTP used, activate the user, create the wallet (new row), add the bonus and write the ledger entry | welcome:\<userId\> | OTP email |
| Create gig (POST /gigs) | Insert gig; insert flagged item if a phrase matched | None needed (new row) | Admin notified if flagged |
| Request booking (POST /bookings) | Lock the seeker’s wallet; conditional balance update; insert the booking, the escrow hold and the ledger entry (new rows); slot overlap (PENDING, CONFIRMED and IN_PROGRESS bookings) rejected by the exclusion constraint; the booking thread is created with the booking (new row). First lock the wallets of the provider’s overdue PENDING bookings together with the seeker’s wallet (lowest id first), then those bookings and their holds, and expire and refund them | reserve:\<clientKey\> | Provider notified |
| Accept (POST /bookings/:id/accept) | Lock the booking only; re-check PENDING and respondBy; set CONFIRMED (the escrow hold is not changed) | State check | Seeker notified |
| Reject (POST /bookings/:id/reject) | Lock the seeker’s wallet (the hold’s wallet), then the booking, then the escrow hold; re-check PENDING; refund to the original wallet and currency with a ledger entry; set the hold REFUNDED and the booking REJECTED | refund:\<bookingId\> | Seeker notified |
| Cancel while pending (POST /bookings/:id/cancel) | Lock the seeker’s wallet, then the booking, then the escrow hold; re-check PENDING; refund to the original wallet and currency with a ledger entry; set the hold REFUNDED and the booking CANCELLED | refund:\<bookingId\> | Provider notified |
| expireBookings (job, every minute) | Per booking: read the hold’s wallet id; lock that wallet, then the booking, then the escrow hold; re-check status = PENDING and respondBy passed; then refund with a ledger entry and set EXPIRED | refund:\<bookingId\> | Both notified |
| Deliver or end session (POST /bookings/:id/deliver, /end-session) | Lock booking; for freelance work insert the delivery files (new rows) and set deliveryLink and deliveredAt; set AWAITING_STUDENT_CONFIRMATION | State check | Seeker notified |
| Confirm (POST /bookings/:id/confirm) | Lock the provider’s wallet, then the booking, then the escrow hold; re-check AWAITING_STUDENT_CONFIRMATION; credit the provider wallet with a ledger entry; set the hold RELEASED and the booking COMPLETED | release:\<bookingId\> | Review option opened |
| Report problem (POST /bookings/:id/report-problem) | Lock the booking only; allowed for the seeker or the provider in CONFIRMED, IN_PROGRESS or AWAITING_STUDENT_CONFIRMATION; insert dispute (opened by SEEKER or PROVIDER); set DISPUTED; add the administrator to the thread; the escrow hold stays HELD (not locked, not changed) | Open-dispute unique index | Admin notified |
| remindStudents and escalateUnconfirmed (jobs) | Reminders at 24 and 48 hours and escalation at 72 hours, all counted from awaitingConfirmationSince. Each job locks the booking only (no money moves) and re-checks that it is still AWAITING_STUDENT_CONFIRMATION; escalation creates a dispute opened by the system with reason “no student response” and sets DISPUTED. Each reminder is sent once: a conditional update sets reminder_24h_sent_at or reminder_48h_sent_at and the in-app reminder is created in the same transaction; the email follows the commit. A late reminder is still sent unless the escalation is already due (A5). | Open-dispute unique index; reminder_24h_sent_at and reminder_48h_sent_at (A5) | Reminders, admin notified |
| Resolve dispute (POST /admin/disputes/:id/resolve) | Booking disputes only: lock the wallet (the provider’s for RELEASE, the seeker’s for REFUND), then the booking, the escrow hold and the dispute; re-check that the dispute is OPEN and the booking DISPUTED; release or refund with a ledger entry; set the thread read-only; write the audit log with the reason (barter disputes: lock the pact and the dispute; re-check that the dispute is OPEN and the pact DISPUTED; record the decision for each unconfirmed session; set the pact COMPLETED or CLOSED_AFTER_REVIEW; set the thread read-only; write the audit log with the reason) | release:\<bookingId\> or refund:\<bookingId\> | Both students notified |
| Top-up (POST /wallet/topups, POST /webhooks/safepay) | Check that the amount is a whole number from 10 to 500 Real Coin; verify the webhook signature; lock the wallet; credit once (the ledger key topup:\<sessionId\> is unique); write the ledger entry and mark the session paid | topup:\<sessionId\> | Student notified |
| Barter session confirm (POST /barter/:id/sessions/:sessionId/confirm) | Lock pact; only the receiver confirms; set PARTIALLY_COMPLETED, then COMPLETED | State check | Both notified |
| Recording complete (POST /rooms/:bookingId/recording-complete, POST /webhooks/assemblyai) | Insert or update recording and segments; booking and escrow are not touched | Unique recording per booking | Participants notified |
| Request cancellation (POST /bookings/:id/cancellation-request) | Lock the booking only; re-check CONFIRMED; insert the cancellation request as PENDING (the partial unique index allows one open request); the escrow hold stays HELD (not locked) | Open-request unique index | Provider notified |
| Review a booking or pact (POST /bookings/:id/review, POST /barter/:id/review) | Eligibility checked in the backend (Section 3.9.2), then insert review; unique indexes are the last guard | Unique indexes | Reviewee notified |
| Accept cancellation (POST /bookings/:id/cancellation-request/accept) | Lock the seeker’s wallet (the hold’s wallet), then the booking, then the escrow hold, then the cancellation request; re-check CONFIRMED and PENDING; refund in full to the original wallet and currency with a ledger entry; set the hold REFUNDED, the booking CANCELLED and the request ACCEPTED | refund:\<bookingId\> | Seeker notified |
| Decline cancellation (POST /bookings/:id/cancellation-request/decline) and escalateCancellations (job, every minute) | Lock the booking, then the cancellation request; re-check CONFIRMED and PENDING (the job: provider declined or no answer by the scheduled start); set the request DECLINED and ESCALATED, insert the dispute with reason CANCELLATION_REQUEST (opened by SYSTEM) and set the booking DISPUTED; the escrow hold stays HELD (not locked) | Open-dispute unique index | Seeker and admin notified |
| Send message (POST /threads/:id/messages) | Insert the message and its attachments (new rows) after checking the participant, the university, that the thread is not read-only and that the text has no contact details; no wallet, booking or escrow lock is needed | None (a resend is a new message) | Other student notified |
| Forgot and reset password (POST /auth/forgot-password, /auth/reset-password) | On reset: lock the user, then its RESET_PASSWORD code row; check the hash, expiry and attempts; set the code used, the new password hash and passwordChangedAt | Code is used once (state check) | Security e-mail sent |
| Change password (POST /auth/change-password) | Lock the user; check the current password; set the new hash and passwordChangedAt | State check | Security e-mail sent |
| Report a barter problem (POST /barter/:id/report-problem) | Lock pact; allowed only in IN_PROGRESS or PARTIALLY_COMPLETED; insert dispute; set DISPUTED; the administrator decides in the resolve step above | Open-dispute unique index | Admin notified |
