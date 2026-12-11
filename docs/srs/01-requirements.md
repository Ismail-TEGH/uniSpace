# Requirements

<!-- Source: UniSpace FYP documentation (final scope, decisions resolved 11 Dec 2026). Edit the FYP doc first, then this file. -->

### 2.1.1. Systems Specifications

**Introduction**

UniSpace is a web-based skill-sharing, peer-tutoring and freelance marketplace for university students. It serves many universities, but each student sees only their own university, and one central administrator runs the whole platform. Students can teach skills, learn from each other, offer legitimate freelance services, book tutoring sessions, and swap skills without money.

The platform lets a student register with an approved university email, search and recommend gigs, book tutoring or freelance services with the payment held in escrow, pay with two virtual wallets (Campus Credits and Real Coin), propose money-free barter pacts, review completed work, and attend one-to-one live tutoring sessions in a Smart Virtual Room whose recordings become searchable transcripts. A keyword-based cheating filter flags suspicious gigs for the administrator. Together these features give students a trustworthy and academically compliant way to help each other.

**Existing System**

Currently, students rely on:

- **Informal WhatsApp and Facebook groups** to ask for tutoring or freelance help. These groups are flexible but unorganized, with no identity verification, no payment protection, and no way to resolve disputes, which leaves students open to scams and unpaid work.

- **Commercial tutoring academies and private tutors,** which many students cannot afford and which are not connected to their own courses and schedules.

- **Generic freelance marketplaces,** which are not limited to one university, so buyers cannot know whether the seller is an enrolled student, and prices and procedures do not fit campus needs.

- **Unmonitored ghostwriting offers,** which threaten academic integrity because nothing detects or blocks requests for assignment solving or exam cheating.

The proposed system, UniSpace, addresses these limitations. Registration is limited to approved university email domains and confirmed with an email OTP, and every student is placed automatically in their own university, so a student only deals with verified peers of the same campus. Paid bookings are protected by escrow: the money is reserved before the provider receives the request and is released only after the student confirms completion, or after the administrator decides a dispute. Students with little money can learn through free welcome Campus Credits or barter pacts. A keyword-based cheating filter sends suspicious gigs to the administrator, and consented session recordings with searchable transcripts support revision and fair dispute decisions.

**Organizational Chart**

Figure 2.2 shows the organizational chart of UniSpace.

![fig2_2.png](diagrams/fig2_2.png)

*Figure 2.2: Organizational Chart*

**Scope of the System**

The UniSpace web application is implemented in phases to ensure efficient development and deployment. The first release is a responsive web application; a React Native mobile application that reuses the same backend is planned for a later phase and is outside the scope of this project.

**Phase 1 – Core Platform (Build 1)**

The first phase builds the foundation: registration with approved university emails and OTP verification, login and sessions, profile management, role and university access control, tutoring and freelance gig management with the cheating filter, marketplace search and recommendations, and the provider profile page. It also includes the administrator’s management of universities, email domains and students, and the moderation of flagged gigs, because registration and gig publishing depend on them.

**Phase 2 – Transactions and Trust (Build 2)**

The second phase adds the virtual economy and trust features: the two wallets and Safepay sandbox top-ups, tutoring and freelance bookings with escrow, provider acceptance, student confirmation, administrator-decided disputes, barter pacts, reviews and ratings, notifications, and the scheduled jobs that expire requests, send reminders and escalate unconfirmed bookings.

**Phase 3 – Dashboard and Smart Virtual Room (Build 3)**

The third phase adds the administrator dashboard with platform statistics and the audit log, and the Smart Virtual Room, which is built last: one-to-one live tutoring through Agora, consent-based recording, upload to Cloudflare R2, AssemblyAI transcription, and keyword search that jumps to the exact moment in the recording.

The following are outside the scope of the system: group video classes (tutoring is always one tutor and one student), real-money payments (the Safepay sandbox only), QR code or OTP handshakes for sessions, open-ended chat between students outside a booking or barter pact, and any analysis of message content (messages are only checked for contact details), per-university admin accounts, and Real Coin withdrawal.

**Summary of Requirements: (Initial Requirements)**

**1. Functional Requirements**

Functional requirements specify what the system should do. They define the core operations, features, and interactions that the system must perform to fulfill its intended purpose.

**User Registration and Email Verification**

The system should let students register only with an approved university email, assign the university automatically, and verify the account with an email OTP. A wallet and a one-time welcome bonus are created on verification.

**Authentication and Session Management**

The system should let verified users log in and log out securely and keep sessions with short-lived access tokens and refresh tokens.

**Role and University Access Control**

The system should apply the Student and Central Admin roles and keep every student inside their own university on every request.

**Profile Management**

Students should be able to complete, skip and update a profile with department, courses, skills offered and wanted, availability and bio.

**Gig Management and Cheating Filter**

Providers should be able to create, edit, pause, resume and archive tutoring and freelance gigs. Gig titles and descriptions are checked by a keyword filter, and flagged gigs wait for the administrator.

**Marketplace Search and Recommendations**

Students should be able to browse, search and filter published gigs of their university and receive ranked recommendations, and open provider profiles with ratings and reviews.

**Wallet and Real Coin Top-Up**

The system should keep Campus Credits and Real Coin separately, support Real Coin top-ups through the Safepay sandbox, and record every money change in an append-only ledger.

**Booking and Escrow**

Seekers should be able to book tutoring or freelance gigs with the amount reserved in escrow first; providers accept or reject within 6 hours, and unanswered requests expire with a refund.

**Completion and Disputes**

Students confirm completion to release the escrow or report a problem; the administrator decides disputes, and silent students are reminded and escalated.

**Barter Pacts**

Two students should be able to agree on terms and swap skills without money, with both sessions confirmed before completion.

**Reviews and Ratings**

Verified participants should be able to leave one review per completed booking, and reviews that break the rules can be reported and removed.

**Notifications and Scheduled Jobs**

The system should notify users about important events and run background jobs that expire, remind and escalate.

**Smart Virtual Room, Recording and Transcripts**

Tutor and student should be able to hold a live one-to-one session, record it only with both consents, and search a transcript to jump to a moment.

**Central Admin Dashboard**

The administrator should be able to manage universities, domains and students, moderate content, resolve disputes, set the welcome bonus, view statistics and read the audit log.

**2. Non-Functional Requirements**

Non-functional requirements describe the quality attributes of a system rather than its specific behaviors. They define how the system performs its functions, focusing on aspects such as security, data integrity, performance, and usability.

**Security**

Passwords must be hashed with bcrypt (cost 12) and OTPs stored only as hashes. Sessions use JWT in httpOnly sameSite cookies. Role and university checks apply on every protected route, with rate limits on login, register and OTP. Webhooks must be verified and repeat-safe, secrets kept only in environment variables, and private files served through short-lived presigned URLs.

**Data Integrity**

All money and escrow changes must use database transactions with an append-only ledger. Unique constraints must guarantee one review per booking and one use of each idempotency key, and no balance may become negative.

**Performance**

The main pages and booking actions should respond in about 2 seconds.

**Usability**

The interface should be mobile-first and responsive, with readable text, visible focus, and loading, empty and error states everywhere.

**Maintainability**

The backend should keep routes thin and put business rules in services, keep constants in one place, and follow a shared API contract file as the single source of truth.

**Testing**

Unit and integration tests should cover money handling, escrow states, scheduled jobs, OTP, review rules and university isolation.

### 2.1.4. Capture “shall” Statements

*Table 2.1: Shall Statements*

| **Sr.No** | **Initial Requirements** |
|---|---|
| 1 | The system shall allow a student to register only with an email address from an approved, active university domain, shall reject all other addresses, and shall assign the university automatically from the domain. |
| 2 | The system shall verify each new account with a 6-digit email OTP that is stored only as a hash, expires after 10 minutes, and locks after 5 wrong attempts. |
| 3 | The system shall create a wallet for each verified student and grant the welcome bonus (default 2 Campus Credits, editable by the admin) only once. |
| 4 | The system shall allow verified, non-suspended students and the admin to log in with email and password and to log out securely. |
| 5 | The system shall keep sessions with a 15-minute access token and a 7-day refresh token stored in httpOnly cookies, rotate the refresh token when it is used, and clear both cookies on logout. |
| 6 | The system shall support the Student and Central Admin roles and shall restrict all admin features to the admin role. |
| 7 | The system shall enforce university scope on every query so that students see and change only the records of their own university. |
| 8 | The system shall allow students to create, view, edit and skip the setup of a profile with department, degree program, semester, courses, offered and wanted skills, weekly availability, bio, interests, strengths and teaching approach. |
| 9 | The system shall mark incomplete profiles, show reminders, and tell the student which details are missing when an action needs them. |
| 10 | The system shall allow providers to create, edit, pause, resume and archive tutoring and freelance gigs with title, category, description, price (always a whole number with its unit), currency (one per gig: Campus Credits or Real Coin for tutoring, Real Coin only for freelance), duration, skill tags (up to 8), topics covered (tutoring) and delivery method. Tutoring gigs use the weekly availability of the provider’s profile. |
| 11 | The system shall run a keyword and phrase cheating filter on gig titles and descriptions only, and shall publish gigs that match no phrase. |
| 12 | The system shall hold gigs that match the filter as pending review, keep them unpublished, and create a flagged item for the admin. |
| 13 | The system shall allow the admin to approve or reject flagged gigs and remove gigs, and shall let rejected gigs be edited and resubmitted. |
| 14 | The system shall show students only published gigs of their own university and allow search by keyword, skill (using the gig’s skill tags) and category with filters for service type, price range, rating, availability and delivery method, in pages of 12 (maximum 24). |
| 15 | The system shall recommend gigs by ranking wanted skills (matched with the gig’s skill tags), provider skills, course overlap, category, rating, availability and keyword relevance within the student’s university, giving these factors equal weights kept in configuration (Appendix A, A9). |
| 16 | The system shall show a gig detail page and a provider profile with ratings and reviews. |
| 17 | The system shall show Campus Credits and Real Coin balances separately with transaction history, and shall not allow Campus Credits to be bought or any balance to be withdrawn. |
| 18 | The system shall allow Real Coin top-up through the Safepay sandbox for a whole-number amount from 10 to 500 Real Coin per top-up and shall credit the money once, only after a verified webhook. |
| 19 | The system shall record every money change in an append-only ledger inside the same database transaction as the balance change, using whole-number amounts and an idempotency key. |
| 20 | The system shall allow a seeker to request a tutoring booking for a free slot, shall reserve the amount in escrow in the same transaction that creates the booking and before the request reaches the provider, and shall allow cancellation while the request is pending. |
| 21 | The system shall allow a seeker to request a freelance booking paid in Real Coin only, with a delivery deadline chosen by the seeker, using the same escrow reservation. |
| 22 | The system shall let the provider accept or reject a booking request within 6 hours and shall refund a rejected request to the original wallet. |
| 23 | The system shall let the provider deliver freelance work with delivery files and an optional link (“Mark as Delivered”) or end a tutoring session, after which the booking waits for student confirmation. |
| 24 | The system shall expire booking requests that are not answered within 6 hours and refund the escrow to the original wallet and currency. |
| 25 | The system shall release escrow to the provider only after the student confirms completion or the admin decides a dispute, and never because of student silence. |
| 26 | The system shall allow either student of a booking, the seeker or the provider, to report a problem while the booking is CONFIRMED, IN_PROGRESS or AWAITING_STUDENT_CONFIRMATION, which sets the booking to disputed and keeps the escrow held. |
| 27 | The system shall send reminders at 24 and 48 hours and shall escalate an unconfirmed booking to the admin as a dispute after 72 hours. These three timers are counted from the moment the booking enters AWAITING_STUDENT_CONFIRMATION (stored as awaitingConfirmationSince); they are separate from the provider’s 6-hour response deadline, which is counted from the booking request. |
| 28 | The system shall allow the admin to resolve a disputed paid booking, including a dispute opened from a cancellation request, by releasing the money to the provider or refunding the student, with a recorded reason, after inspecting the evidence including the recording, transcript and chat thread. For a barter dispute the admin reads the pact thread and the session details and decides, for each session that is not confirmed, that it counts as delivered or does not count, with a recorded reason; a confirmed session stays confirmed. If both sessions then count, the pact becomes COMPLETED; otherwise it becomes CLOSED_AFTER_REVIEW. No money is involved. |
| 29 | The system shall support barter pacts in which two students propose, revise, accept and complete a money-free skill swap after both sessions are confirmed. |
| 30 | The system shall allow one public review per completed paid booking, written by the student who booked about the provider, and one review by each of the two students about the other in a completed barter pact, only by verified participants and only after the booking or pact is COMPLETED. The paid-booking rule and the barter rule are separate. |
| 31 | The system shall allow users to report reviews and the admin to remove reviews that break the rules. |
| 32 | The system shall send in-app notifications, and emails where useful, for important events such as booking changes, confirmations, disputes, barter updates, moderation results and reviews. |
| 33 | The system shall allow the admin to manage universities and approved email domains, suspend and reactivate students, and set the welcome bonus. |
| 34 | The system shall allow a tutor and a student to join a one-to-one Smart Virtual Room for a confirmed online tutoring booking (freelance bookings have no Virtual Room), and the two students of a barter pact to join it for an online barter session, with a token issued only to those two participants, shall allow the room to be opened from 10 minutes before the scheduled start (a tutoring booking becomes IN_PROGRESS only when the session starts, at or after the scheduled start), and shall never mark a booking completed because of a dropped connection. |
| 35 | The system shall require consent from both participants before recording starts, shall start and stop the recording automatically, and shall show a visible recording indicator. The consent notice wording and the 30-day retention of recordings and transcripts are fixed in Appendix A, A11. |
| 36 | The system shall upload each recording directly to cloud storage through a short-lived presigned URL, transcribe it into timestamped segments, and let the two participants (and the admin during a dispute) search a word and jump the video to that moment. |
| 37 | The system shall give the admin a dashboard of platform statistics, monitoring of bookings, escrow, wallet transactions and barter pacts, and an audit log of important admin actions. |
| 38 | The system shall normalize every email address (trim and lower-case) before checking its domain and uniqueness, and shall store passwords only as bcrypt hashes. |
| 39 | The system shall refuse login and token refresh for suspended students and for students of an inactive university. |
| 40 | The system shall store the university on every university-owned record, as the workflow’s general ownership rule requires, shall apply the university limit in the backend (not only in the web pages), and shall answer a request for another university’s record as not found; global records (admin account, settings, keyword rules, audit log, skills) carry no university, while courses belong to a university. Each of the eight child tables also stores its own redundant university_id, protected by a composite foreign key to its parent row (team decision, Appendix A, A6). |
| 41 | The system shall reserve escrow with a conditional balance update inside one transaction so that a wallet never becomes negative and an amount is never reserved twice, and shall process a repeated request with the same idempotency key only once. |
| 42 | The system shall prevent a provider’s tutoring bookings that have a scheduled time from overlapping while they are PENDING, CONFIRMED or IN_PROGRESS, enforced by a database constraint and not only by an application check; the slot is freed when the booking becomes REJECTED, EXPIRED or CANCELLED. Freelance bookings without a scheduled time are not checked for overlap. |
| 43 | The system shall return escrow to the original wallet and currency exactly once when a PENDING booking is rejected, expires or is cancelled by the seeker, when the provider accepts the seeker’s cancellation request for a CONFIRMED booking (full refund), and when the administrator decides a refund of a disputed booking, and shall never both release and refund the same hold. |
| 44 | The system shall allow the seeker to request the cancellation of a CONFIRMED booking with a reason, and shall set the booking to CANCELLED with a full refund of the escrow when the provider accepts the request. |
| 45 | The system shall make scheduled jobs safe to run twice by re-checking the booking state under a row lock before every change, and shall write an audit log entry for every admin release or refund with its reason. The system shall also send the 24-hour and the 48-hour reminder only once each. Each reminder is recorded in its own booking column (reminder_24h_sent_at, reminder_48h_sent_at), set by a conditional update in the same transaction that creates the in-app reminder; the email is sent after the commit. A reminder that became due while the job was not running is sent late, unless the 72-hour escalation is already due, in which case only the escalation runs (team decision, Appendix A, A5). |
| 46 | The system shall leave the booking and escrow unchanged when a recording, upload or transcription fails or a connection drops, and shall create recordings for online tutoring bookings only. A recording that has become FAILED stays FAILED. No retry is offered (team decision). |
| 47 | The system shall validate every review in the backend: the reviewer must be a verified participant who is allowed to review (the student who booked, for a paid booking; either student, for a barter pact), the booking or pact must be COMPLETED, and the allowed number of reviews must not be exceeded. Database uniqueness alone does not prove eligibility or completion. |
| 48 | The system shall expire, inside the booking request transaction, any overlapping PENDING booking of the same provider whose response deadline has passed (with refund), so that a delayed scheduled job never blocks a free slot. |
| 49 | The system shall create one chat thread for every booking and every barter pact automatically when it is created, open only to the two students of that booking or pact; there shall be no standalone Messages page, and the thread shall show the banner “To protect your money and escrow, keep all discussion and files here.” |
| 50 | The system shall let the two students send text messages and attachments in the thread (up to 25 MB per file; PDF, JPG, PNG, WebP, ZIP, DOCX, PPTX, XLSX, TXT and source code files), uploaded and downloaded through short-lived presigned Cloudflare R2 URLs, and shall never edit or delete a message. |
| 51 | The system shall block a message that contains a phone number, an e-mail address or a WhatsApp or Telegram link, and shall check messages for nothing else; this discourages sharing contact details but does not guarantee it. |
| 52 | The system shall show new messages by polling every 10 seconds while the thread is visible (no WebSocket), and shall make the thread read-only, with the text “This booking is closed. Start a new booking for a new deal.”, when its booking or pact is COMPLETED, REJECTED, EXPIRED or CANCELLED or when the administrator has resolved its dispute. |
| 53 | The system shall let the administrator read a thread only while its booking or pact is DISPUTED or after the administrator has resolved the dispute, and post in it labelled “UniSpace Admin”; shall apply the same-university rule to every thread, message and attachment (a record of another university behaves as not found); and shall send an in-app notification of each new message to the other student (email according to the notification settings). |
| 54 | The system shall store the files and the optional link of a freelance delivery (DeliveryFile, deliveryLink and deliveredAt; up to 25 MB per file, same file types as the chat) when the provider chooses “Mark as Delivered”, and shall then set the booking to AWAITING_STUDENT_CONFIRMATION. |
| 55 | The system shall record who opened each dispute (SEEKER, PROVIDER or SYSTEM), shall add the administrator to the booking thread when a dispute is opened, shall keep the escrow HELD, and shall never release money because of silence; the reminders at 24 and 48 hours and the escalation at 72 hours stay as they are. |
| 56 | The system shall keep each cancellation request with the status PENDING, ACCEPTED, DECLINED or ESCALATED, shall allow only one open request per booking, and shall let the provider of the booking accept or decline it. |
| 57 | The system shall open a dispute with the reason CANCELLATION_REQUEST, opened by the system, when the provider declines a cancellation request or does not answer before the scheduled start; the check is made by the existing every-minute job; the escrow stays HELD until the administrator decides RELEASE or REFUND. |
| 58 | The system shall let the two students of a barter pact hold an online session in the Smart Virtual Room without recording, consent or transcript (in-person sessions remain possible), shall store scheduledStart, scheduledEnd and deliveryMethod for each session, and shall issue the room token only to the two students, from 10 minutes before the scheduled start, through POST /barter/:id/sessions/:sessionId/room-token. |
| 59 | The system shall let a participant of a tutoring or barter online session share the screen using the Agora Web SDK; there shall be no whiteboard and no code scratchpad. |
| 60 | The system shall let a student who forgot the password request a 6-digit reset code by email (OtpCode purpose RESET_PASSWORD; stored only as a hash, valid 10 minutes, locked after 5 wrong attempts), shall give the same response whether or not the email exists, shall rate-limit the requests, and shall set a new password only after a correct code. |
| 61 | The system shall let a logged-in student change the password by entering the current password, shall store passwordChangedAt on every password change or reset so that all older sessions end, and shall apply rate limits. |
| 62 | The system shall let a provider add a cover image to a gig (JPG, PNG or WebP up to 5 MB), uploaded to Cloudflare R2 with a presigned URL from POST /gigs/cover-upload-url and stored as coverImageKey. |
| 63 | The system shall let a gig have a linked course (courseId) and prerequisites, and shall require every gig price to be a whole number with its unit (tutoring: Campus Credits or Real Coin, one currency per gig; freelance: Real Coin only). |
| 64 | The system shall let a student add interests, strengths and a teaching approach to the profile. |
| 65 | The system shall let each student switch e-mail notifications on or off for each notification type (NotificationPreference, userId and type), shall always create the in-app notification, and shall always send security e-mails (OTP and password reset). |

### 2.1.6. Prioritize Requirements

*Table 2.3: Prioritize Requirements*

| **Sr.No** | **Rank** | **Initial Requirements** | **Use Case ID** | **Use Case Name** |
|---|---|---|---|---|
| 1 | Highest | The system shall allow a student to register only with an email address from an approved, active university domain, shall reject all other addresses, and shall assign the university automatically from the domain. | UC-01 | UC–Registration and Email Verification |
| 2 | Highest | The system shall verify each new account with a 6-digit email OTP that is stored only as a hash, expires after 10 minutes, and locks after 5 wrong attempts. | UC-01 | UC–Registration and Email Verification |
| 3 | Highest | The system shall create a wallet for each verified student and grant the welcome bonus (default 2 Campus Credits, editable by the admin) only once. | UC-01 | UC–Registration and Email Verification |
| 4 | Highest | The system shall allow verified, non-suspended students and the admin to log in with email and password and to log out securely. | UC-02 | UC–Login and Session Management |
| 5 | Highest | The system shall keep sessions with a 15-minute access token and a 7-day refresh token stored in httpOnly cookies, rotate the refresh token when it is used, and clear both cookies on logout. | UC-02 | UC–Login and Session Management |
| 6 | Highest | The system shall support the Student and Central Admin roles and shall restrict all admin features to the admin role. | UC-04 | UC–Role and University Access Control |
| 7 | Highest | The system shall enforce university scope on every query so that students see and change only the records of their own university. | UC-04 | UC–Role and University Access Control |
| 8 | Medium | The system shall allow students to create, view, edit and skip the setup of a profile with department, degree program, semester, courses, offered and wanted skills, weekly availability, bio, interests, strengths and teaching approach. | UC-03 | UC–Profile Management |
| 9 | Medium | The system shall mark incomplete profiles, show reminders, and tell the student which details are missing when an action needs them. | UC-03 | UC–Profile Management |
| 10 | Highest | The system shall allow providers to create, edit, pause, resume and archive tutoring and freelance gigs with title, category, description, price (always a whole number with its unit), currency (one per gig: Campus Credits or Real Coin for tutoring, Real Coin only for freelance), duration, skill tags (up to 8), topics covered (tutoring) and delivery method. Tutoring gigs use the weekly availability of the provider’s profile. | UC-05 | UC–Gig Management and Cheating Filter |
| 11 | Highest | The system shall run a keyword and phrase cheating filter on gig titles and descriptions only, and shall publish gigs that match no phrase. | UC-05 | UC–Gig Management and Cheating Filter |
| 12 | Highest | The system shall hold gigs that match the filter as pending review, keep them unpublished, and create a flagged item for the admin. | UC-05 | UC–Gig Management and Cheating Filter |
| 13 | Highest | The system shall allow the admin to approve or reject flagged gigs and remove gigs, and shall let rejected gigs be edited and resubmitted. | UC-17 | UC–Content Moderation |
| 14 | Highest | The system shall show students only published gigs of their own university and allow search by keyword, skill (using the gig’s skill tags) and category with filters for service type, price range, rating, availability and delivery method, in pages of 12 (maximum 24). | UC-06 | UC–Browse, Search and Recommendations |
| 15 | Highest | The system shall recommend gigs by ranking wanted skills (matched with the gig’s skill tags), provider skills, course overlap, category, rating, availability and keyword relevance within the student’s university, giving these factors equal weights kept in configuration (Appendix A, A9). | UC-06 | UC–Browse, Search and Recommendations |
| 16 | Medium | The system shall show a gig detail page and a provider profile with ratings and reviews. | UC-07 | UC–View Provider Profile |
| 17 | Highest | The system shall show Campus Credits and Real Coin balances separately with transaction history, and shall not allow Campus Credits to be bought or any balance to be withdrawn. | UC-08 | UC–Wallet and Top-Up |
| 18 | Highest | The system shall allow Real Coin top-up through the Safepay sandbox for a whole-number amount from 10 to 500 Real Coin per top-up and shall credit the money once, only after a verified webhook. | UC-08 | UC–Wallet and Top-Up |
| 19 | Highest | The system shall record every money change in an append-only ledger inside the same database transaction as the balance change, using whole-number amounts and an idempotency key. | UC-08 | UC–Wallet and Top-Up |
| 20 | Highest | The system shall allow a seeker to request a tutoring booking for a free slot, shall reserve the amount in escrow in the same transaction that creates the booking and before the request reaches the provider, and shall allow cancellation while the request is pending. | UC-09 | UC–Request Tutoring Booking |
| 21 | Highest | The system shall allow a seeker to request a freelance booking paid in Real Coin only, with a delivery deadline chosen by the seeker, using the same escrow reservation. | UC-10 | UC–Request Freelance Booking |
| 22 | Highest | The system shall let the provider accept or reject a booking request within 6 hours and shall refund a rejected request to the original wallet. | UC-11 | UC–Manage Booking Requests and Fulfilment |
| 23 | Highest | The system shall let the provider deliver freelance work with delivery files and an optional link (“Mark as Delivered”) or end a tutoring session, after which the booking waits for student confirmation. | UC-11 | UC–Manage Booking Requests and Fulfilment |
| 24 | Highest | The system shall expire booking requests that are not answered within 6 hours and refund the escrow to the original wallet and currency. | UC-16 | UC–Scheduled Jobs |
| 25 | Highest | The system shall release escrow to the provider only after the student confirms completion or the admin decides a dispute, and never because of student silence. | UC-12 | UC–Confirm Completion or Report Problem |
| 26 | Highest | The system shall allow either student of a booking, the seeker or the provider, to report a problem while the booking is CONFIRMED, IN_PROGRESS or AWAITING_STUDENT_CONFIRMATION, which sets the booking to disputed and keeps the escrow held. | UC-12 | UC–Confirm Completion or Report Problem |
| 27 | Highest | The system shall send reminders at 24 and 48 hours and shall escalate an unconfirmed booking to the admin as a dispute after 72 hours. These three timers are counted from the moment the booking enters AWAITING_STUDENT_CONFIRMATION (stored as awaitingConfirmationSince); they are separate from the provider’s 6-hour response deadline, which is counted from the booking request. | UC-16 | UC–Scheduled Jobs |
| 28 | Highest | The system shall allow the admin to resolve a disputed paid booking, including a dispute opened from a cancellation request, by releasing the money to the provider or refunding the student, with a recorded reason, after inspecting the evidence including the recording, transcript and chat thread. For a barter dispute the admin reads the pact thread and the session details and decides, for each session that is not confirmed, that it counts as delivered or does not count, with a recorded reason; a confirmed session stays confirmed. If both sessions then count, the pact becomes COMPLETED; otherwise it becomes CLOSED_AFTER_REVIEW. No money is involved. | UC-18 | UC–Dispute Resolution |
| 29 | Medium | The system shall support barter pacts in which two students propose, revise, accept and complete a money-free skill swap after both sessions are confirmed. | UC-13 | UC–Barter Pact |
| 30 | Medium | The system shall allow one public review per completed paid booking, written by the student who booked about the provider, and one review by each of the two students about the other in a completed barter pact, only by verified participants and only after the booking or pact is COMPLETED. The paid-booking rule and the barter rule are separate. | UC-14 | UC–Reviews and Ratings |
| 31 | Highest | The system shall allow users to report reviews and the admin to remove reviews that break the rules. | UC-17 | UC–Content Moderation |
| 32 | Lowest | The system shall send in-app notifications, and emails where useful, for important events such as booking changes, confirmations, disputes, barter updates, moderation results and reviews. | UC-15 | UC–Notification Management |
| 33 | Highest | The system shall allow the admin to manage universities and approved email domains, suspend and reactivate students, and set the welcome bonus. | UC-19 | UC–University and Student Management |
| 34 | Medium | The system shall allow a tutor and a student to join a one-to-one Smart Virtual Room for a confirmed online tutoring booking (freelance bookings have no Virtual Room), and the two students of a barter pact to join it for an online barter session, with a token issued only to those two participants, shall allow the room to be opened from 10 minutes before the scheduled start (a tutoring booking becomes IN_PROGRESS only when the session starts, at or after the scheduled start), and shall never mark a booking completed because of a dropped connection. | UC-21 | UC–Smart Virtual Room Session |
| 35 | Medium | The system shall require consent from both participants before recording starts, shall start and stop the recording automatically, and shall show a visible recording indicator. The consent notice wording and the 30-day retention of recordings and transcripts are fixed in Appendix A, A11. | UC-21 | UC–Smart Virtual Room Session |
| 36 | Medium | The system shall upload each recording directly to cloud storage through a short-lived presigned URL, transcribe it into timestamped segments, and let the two participants (and the admin during a dispute) search a word and jump the video to that moment. | UC-22 | UC–Recording and Transcript Search |
| 37 | Medium | The system shall give the admin a dashboard of platform statistics, monitoring of bookings, escrow, wallet transactions and barter pacts, and an audit log of important admin actions. | UC-20 | UC–Admin Dashboard and Audit Log |
| 38 | Highest | The system shall normalize every email address (trim and lower-case) before checking its domain and uniqueness, and shall store passwords only as bcrypt hashes. | UC-01 | UC–Registration and Email Verification |
| 39 | Highest | The system shall refuse login and token refresh for suspended students and for students of an inactive university. | UC-02 | UC–Login and Session Management |
| 40 | Highest | The system shall store the university on every university-owned record, as the workflow’s general ownership rule requires, shall apply the university limit in the backend (not only in the web pages), and shall answer a request for another university’s record as not found; global records (admin account, settings, keyword rules, audit log, skills) carry no university, while courses belong to a university. Each of the eight child tables also stores its own redundant university_id, protected by a composite foreign key to its parent row (team decision, Appendix A, A6). | UC-04 | UC–Role and University Access Control |
| 41 | Highest | The system shall reserve escrow with a conditional balance update inside one transaction so that a wallet never becomes negative and an amount is never reserved twice, and shall process a repeated request with the same idempotency key only once. | UC-09 | UC–Request Tutoring Booking |
| 42 | Highest | The system shall prevent a provider’s tutoring bookings that have a scheduled time from overlapping while they are PENDING, CONFIRMED or IN_PROGRESS, enforced by a database constraint and not only by an application check; the slot is freed when the booking becomes REJECTED, EXPIRED or CANCELLED. Freelance bookings without a scheduled time are not checked for overlap. | UC-09 | UC–Request Tutoring Booking |
| 43 | Highest | The system shall return escrow to the original wallet and currency exactly once when a PENDING booking is rejected, expires or is cancelled by the seeker, when the provider accepts the seeker’s cancellation request for a CONFIRMED booking (full refund), and when the administrator decides a refund of a disputed booking, and shall never both release and refund the same hold. | UC-11 | UC–Manage Booking Requests and Fulfilment |
| 44 | Highest | The system shall allow the seeker to request the cancellation of a CONFIRMED booking with a reason, and shall set the booking to CANCELLED with a full refund of the escrow when the provider accepts the request. | UC-12 | UC–Confirm Completion or Report Problem |
| 45 | Highest | The system shall make scheduled jobs safe to run twice by re-checking the booking state under a row lock before every change, and shall write an audit log entry for every admin release or refund with its reason. The system shall also send the 24-hour and the 48-hour reminder only once each. Each reminder is recorded in its own booking column (reminder_24h_sent_at, reminder_48h_sent_at), set by a conditional update in the same transaction that creates the in-app reminder; the email is sent after the commit. A reminder that became due while the job was not running is sent late, unless the 72-hour escalation is already due, in which case only the escalation runs (team decision, Appendix A, A5). | UC-16 | UC–Scheduled Jobs |
| 46 | Medium | The system shall leave the booking and escrow unchanged when a recording, upload or transcription fails or a connection drops, and shall create recordings for online tutoring bookings only. A recording that has become FAILED stays FAILED. No retry is offered (team decision). | UC-22 | UC–Recording and Transcript Search |
| 47 | Medium | The system shall validate every review in the backend: the reviewer must be a verified participant who is allowed to review (the student who booked, for a paid booking; either student, for a barter pact), the booking or pact must be COMPLETED, and the allowed number of reviews must not be exceeded. Database uniqueness alone does not prove eligibility or completion. | UC-14 | UC–Reviews and Ratings |
| 48 | Highest | The system shall expire, inside the booking request transaction, any overlapping PENDING booking of the same provider whose response deadline has passed (with refund), so that a delayed scheduled job never blocks a free slot. | UC-09 | UC–Request Tutoring Booking |
| 49 | Highest | The system shall create one chat thread for every booking and every barter pact automatically when it is created, open only to the two students of that booking or pact; there shall be no standalone Messages page, and the thread shall show the banner “To protect your money and escrow, keep all discussion and files here.” | UC-23 | UC–Booking and Barter Chat |
| 50 | Highest | The system shall let the two students send text messages and attachments in the thread (up to 25 MB per file; PDF, JPG, PNG, WebP, ZIP, DOCX, PPTX, XLSX, TXT and source code files), uploaded and downloaded through short-lived presigned Cloudflare R2 URLs, and shall never edit or delete a message. | UC-23 | UC–Booking and Barter Chat |
| 51 | Medium | The system shall block a message that contains a phone number, an e-mail address or a WhatsApp or Telegram link, and shall check messages for nothing else; this discourages sharing contact details but does not guarantee it. | UC-23 | UC–Booking and Barter Chat |
| 52 | Medium | The system shall show new messages by polling every 10 seconds while the thread is visible (no WebSocket), and shall make the thread read-only, with the text “This booking is closed. Start a new booking for a new deal.”, when its booking or pact is COMPLETED, REJECTED, EXPIRED or CANCELLED or when the administrator has resolved its dispute. | UC-23 | UC–Booking and Barter Chat |
| 53 | Highest | The system shall let the administrator read a thread only while its booking or pact is DISPUTED or after the administrator has resolved the dispute, and post in it labelled “UniSpace Admin”; shall apply the same-university rule to every thread, message and attachment (a record of another university behaves as not found); and shall send an in-app notification of each new message to the other student (email according to the notification settings). | UC-23 | UC–Booking and Barter Chat |
| 54 | Highest | The system shall store the files and the optional link of a freelance delivery (DeliveryFile, deliveryLink and deliveredAt; up to 25 MB per file, same file types as the chat) when the provider chooses “Mark as Delivered”, and shall then set the booking to AWAITING_STUDENT_CONFIRMATION. | UC-11 | UC–Manage Booking Requests and Fulfilment |
| 55 | Highest | The system shall record who opened each dispute (SEEKER, PROVIDER or SYSTEM), shall add the administrator to the booking thread when a dispute is opened, shall keep the escrow HELD, and shall never release money because of silence; the reminders at 24 and 48 hours and the escalation at 72 hours stay as they are. | UC-12 | UC–Confirm Completion or Report Problem |
| 56 | Highest | The system shall keep each cancellation request with the status PENDING, ACCEPTED, DECLINED or ESCALATED, shall allow only one open request per booking, and shall let the provider of the booking accept or decline it. | UC-11 | UC–Manage Booking Requests and Fulfilment |
| 57 | Highest | The system shall open a dispute with the reason CANCELLATION_REQUEST, opened by the system, when the provider declines a cancellation request or does not answer before the scheduled start; the check is made by the existing every-minute job; the escrow stays HELD until the administrator decides RELEASE or REFUND. | UC-11 | UC–Manage Booking Requests and Fulfilment |
| 58 | Medium | The system shall let the two students of a barter pact hold an online session in the Smart Virtual Room without recording, consent or transcript (in-person sessions remain possible), shall store scheduledStart, scheduledEnd and deliveryMethod for each session, and shall issue the room token only to the two students, from 10 minutes before the scheduled start, through POST /barter/:id/sessions/:sessionId/room-token. | UC-13 | UC–Barter Pact |
| 59 | Medium | The system shall let a participant of a tutoring or barter online session share the screen using the Agora Web SDK; there shall be no whiteboard and no code scratchpad. | UC-21 | UC–Smart Virtual Room Session |
| 60 | Highest | The system shall let a student who forgot the password request a 6-digit reset code by email (OtpCode purpose RESET_PASSWORD; stored only as a hash, valid 10 minutes, locked after 5 wrong attempts), shall give the same response whether or not the email exists, shall rate-limit the requests, and shall set a new password only after a correct code. | UC-24 | UC–Password Recovery and Change |
| 61 | Medium | The system shall let a logged-in student change the password by entering the current password, shall store passwordChangedAt on every password change or reset so that all older sessions end, and shall apply rate limits. | UC-24 | UC–Password Recovery and Change |
| 62 | Medium | The system shall let a provider add a cover image to a gig (JPG, PNG or WebP up to 5 MB), uploaded to Cloudflare R2 with a presigned URL from POST /gigs/cover-upload-url and stored as coverImageKey. | UC-05 | UC–Gig Management and Cheating Filter |
| 63 | Medium | The system shall let a gig have a linked course (courseId) and prerequisites, and shall require every gig price to be a whole number with its unit (tutoring: Campus Credits or Real Coin, one currency per gig; freelance: Real Coin only). | UC-05 | UC–Gig Management and Cheating Filter |
| 64 | Lowest | The system shall let a student add interests, strengths and a teaching approach to the profile. | UC-03 | UC–Profile Management |
| 65 | Lowest | The system shall let each student switch e-mail notifications on or off for each notification type (NotificationPreference, userId and type), shall always create the in-app notification, and shall always send security e-mails (OTP and password reset). | UC-15 | UC–Notification Management |
