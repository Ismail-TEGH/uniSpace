# Overview, scope and vision

<!-- Source: UniSpace FYP documentation (final scope, decisions resolved 11 Dec 2026). Edit the FYP doc first, then this file. -->

## 1.1. Introduction

In modern university environments, students frequently require academic assistance in specific courses alongside technical or creative services such as graphic design, web development, and report formatting. Currently, students rely on informal WhatsApp and Facebook groups to seek peer tutoring or freelance help. However, these unstructured channels lack identity verification, secure payment protection, and dispute resolution, leaving students vulnerable to scams, uncompensated work, or undelivered services. Additionally, financially constrained students often cannot afford commercial tutoring academies, while academic integrity is threatened by unmonitored ghostwriting offers.

Our proposed platform, UniSpace, addresses these challenges by introducing a university-based skill-sharing, peer-tutoring and freelance marketplace exclusively for university students. The platform serves many universities, but each student sees only their own university: registration is limited to approved university email domains, the university is assigned automatically from the email domain, and the account is activated through an email one-time password (OTP). One central administrator manages the whole platform. With a single account a student can act as a Provider (offering tutoring or freelance gigs) and as a Seeker (booking gigs or proposing a skill swap), and can attend one-to-one live tutoring sessions inside an integrated Smart Virtual Room. Paid bookings are protected by escrow: the money is reserved before the request reaches the provider and is released only after the student confirms completion, or after the administrator decides a dispute.

The platform promotes inclusivity and financial accessibility through two virtual wallets and a money-free option. Campus Credits are non-withdrawable, are never bought, and every newly verified student receives a welcome bonus; Real Coin is topped up through the Safepay sandbox and cannot be withdrawn; and Barter Pacts let two students swap skills without any money. Combined with a keyword-based cheating filter that flags suspicious gig titles and descriptions for administrator review, and with consent-based session recordings converted into searchable, timestamped transcripts, UniSpace provides a trustworthy, collaborative, and academically compliant digital ecosystem for Pakistani universities. The first release is a responsive web application whose clean REST API allows a mobile application to be added in a later phase.

## 1.3. Project/Product Scope

The scope of the UniSpace project encompasses the design, development, testing, and cloud deployment of a responsive, university-based web application that enables students to exchange skills, peer tutoring, and freelance services within a secure virtual economy. The system supports registration with email OTP verification, student profiles, tutoring and freelance gigs, marketplace search and recommendations, bookings protected by escrow, two wallets (Campus Credits and Real Coin), Barter Pacts, reviews, notifications, and a central admin dashboard.

Further core modules include Safepay sandbox top-ups, a keyword-based cheating filter that sends flagged gigs to the administrator, scheduled jobs that expire booking requests, send reminders and escalate unconfirmed bookings, and a browser-based Smart Virtual Room (built last) powered by the Agora video SDK, MediaRecorder, Cloudflare R2 storage, and AssemblyAI transcription for keyword-searchable session playback. The first release is a web application, and a React Native mobile application that reuses the same backend is planned for a later phase.

The first release also includes one chat thread per booking and per barter pact (created automatically, text and attachments up to 25 MB, no standalone Messages page), freelance delivery with files and an optional link, a Report a Problem option for either student, cancellation requests for confirmed bookings, protection of the time slot by pending, confirmed and in-progress bookings, forgot-password and change-password with an e-mail code, screen sharing and online barter sessions in the Smart Virtual Room (without recording, consent or transcript), gig cover images, linked courses and prerequisites, profile interests, strengths and teaching approach, and per-type e-mail notification settings.

However, certain features fall outside the current project scope: group video classes (tutoring is strictly one tutor and one student), real-money payments (restricted to the Safepay sandbox), QR code or OTP handshakes for sessions, open-ended chat between students outside a booking or barter pact, and any analysis of message content (messages are only checked for contact details), per-university admin accounts, and Real Coin withdrawal.

> *1.3.1. Future Work*

The following ideas are outside the current scope and are recorded for a later phase:

- **AI-assisted cheating filter:** The cheating filter stays keyword-based in this release; a later phase could add an assisted filter, always with administrator decision.

- **Rescheduling by mutual agreement:** Booked sessions cannot be moved in this release; both students could later agree on a new time without cancelling.

- **Portfolio samples on gigs:** Freelance providers could later attach sample work to a gig.

- **Profile privacy controls:** Students could later choose which profile fields are visible.

- **Real-time chat with WebSockets:** The chat polls every 10 seconds in this release; a later version could push messages instantly.

- **React Native mobile app:** A mobile application that reuses the same backend is planned for a later phase.

## 1.11. Vision Document

**Introduction**

UniSpace is a responsive web application built exclusively for university students to exchange academic tutoring and freelance digital skills within a trusted campus environment. By restricting registration to approved university email domains, activating accounts through email OTP, showing each student only their own university’s content, and securing every paid booking with escrow, student confirmation, and administrator-decided disputes, UniSpace eliminates the fraud and disorganization of informal social media groups. Furthermore, its Smart Virtual Room records consented tutoring sessions and converts speech into searchable, timestamped text, bridging collaborative peer learning with modern web engineering.

**Problem Statement**

University students routinely seek peer tutoring for difficult courses as well as creative and technical services such as web development, graphic design, and report formatting. Because campuses currently lack a dedicated digital marketplace, students rely on unmoderated WhatsApp and Facebook groups, resulting in four critical problems:

- **Lack of Trust:** Open groups attract scammers and offer no mechanism to verify whether a user is an enrolled student at the same university.

- **Financial Barriers:** Students with limited budgets cannot afford commercial tutoring academies or paid freelancers.

- **Absence of Dispute & Payment Protection:** Without escrow holding, learners risk paying for undelivered work, while student tutors risk completing sessions without receiving payment.

- **Academic Integrity Risks:** Informal groups fail to prevent or flag unethical ghostwriting and exam-cheating requests.

**Stakeholders**

- **Students (Provider and Seeker):** Verified university students who offer tutoring or freelance gigs, book gigs, and propose barter pacts using Campus Credits, Real Coin, or skill swaps.

- **Central Admin:** The single administrator for all universities who manages universities and email domains, reviews flagged gigs, resolves disputes, moderates reviews, sets the welcome bonus, and monitors platform statistics and the audit log.

- **Development Team:** The software engineering students (Adeel Habib, Muhammad Ismail, and Asad Azam) responsible for designing, building, testing, and deploying UniSpace.

- **Project Supervisor:** Mr. Tauqeer-ul-Amin (Department of Software Engineering, UOG), providing academic oversight, architectural reviews, and milestone approvals.

- **External Service Providers:** Third-party services integrated into the platform, including the Safepay Sandbox, Agora, Cloudflare R2, AssemblyAI, and the email (Brevo SMTP, with Gmail SMTP as a fallback) service.

- **Cloud Hosting Providers:** Infrastructure platforms (Vercel, Render and Neon) ensuring uptime and database reliability.

**System Boundaries**

UniSpace encompasses registration with approved-domain email OTP verification, login and session management, student profiles, tutoring and freelance gigs with a keyword-based cheating filter, marketplace search and recommendations, a dual wallet (Campus Credits and Real Coin) with Safepay sandbox top-ups, bookings with escrow and student confirmation, administrator-decided disputes, Barter Pacts, reviews, notifications, scheduled jobs, a central admin dashboard, and a one-on-one Smart Virtual Room with consented recording and AssemblyAI transcript search.

Features explicitly outside the system boundary include group video classes, real-money payments (restricted to Safepay sandbox testing), QR code or OTP handshakes for sessions, open-ended chat between students outside a booking or barter pact, and any analysis of message content (messages are only checked for contact details), per-university admin accounts, and Real Coin withdrawal. A React Native mobile application is planned for a later phase.

**Key Features**

- **University-Based Registration & Isolation:** Allows signup only with approved university email domains, assigns the university automatically, verifies the account with an email OTP, and ensures students see and touch only their own university’s data.

- **Profiles & Gig Management:** Enables students to list courses, offered and wanted skills, weekly availability, and tutoring or freelance gigs, with pause, resume, edit, and archive controls.

- **Marketplace Search & Recommendations:** Lets students search and filter published gigs of their own university and ranks recommendations by wanted skills, course overlap, category, rating, availability, and keyword relevance.

- **Bookings with Escrow:** Reserves the payment in escrow before the request reaches the provider, gives the provider six hours to accept or reject, refunds expired or rejected requests to the original wallet, and releases money only after student confirmation or an administrator decision.

- **Dual Wallet & Safepay Top-Up:** Provides non-withdrawable Campus Credits (with a one-time welcome bonus) and Real Coin topped up through the Safepay sandbox, with every money change recorded in an append-only ledger.

- **Barter Pacts:** Lets two students agree on terms and swap skills without money, with both sessions confirmed before the pact is completed.

- **Reviews & Ratings:** Allows one public review per completed paid booking (and one per student in barter) from verified participants only, with administrator removal of rule-breaking reviews.

- **Cheating Filter & Admin Dashboard:** Flags gigs whose title or description matches a keyword list for administrator approval or rejection, and gives the administrator tools for disputes, users, universities, statistics, and an audit log.

- **Smart Virtual Room with Searchable Transcripts:** Delivers one-to-one live video sessions via Agora, records them after both participants consent, stores recordings in Cloudflare R2, and transcribes speech via AssemblyAI so students can search a word and jump to that moment.

## 1.13. Product Features / Product Decomposition

- **University-Based Authentication Module:** Handles approved-domain email registration, OTP verification, login, JWT access and refresh tokens in httpOnly cookies, role-based access control, and university scoping, and forgot-password and change-password with a 6-digit e-mail code (hash only, 10 minutes, 5 attempts) that ends old sessions. (F7)

- **Profile Management Module:** Enables students to maintain academic profiles (department, courses they can teach, offered and wanted skills, weekly availability, bio) and shows reminders for incomplete profiles, and lets them add interests, strengths and a teaching approach. (F10)

- **Gig Management & Cheating Filter Module:** Lets students create, edit, pause, resume, and archive tutoring and freelance gigs, and runs a keyword filter that holds flagged gigs for administrator review. Each gig can have a cover image (JPG, PNG or WebP up to 5 MB), a linked course and prerequisites, skill tags (up to 8) and, for tutoring, topics covered, and its price is always a whole number with a unit in one currency. (F9)

- **Marketplace Search & Recommendation Module:** Searches and filters published gigs of the student’s own university and ranks recommendations by wanted skills, course overlap, rating, and availability.

- **Wallet Module:** Manages non-withdrawable Campus Credits and Real Coin balances, the welcome bonus, Safepay sandbox top-ups, and an append-only transaction ledger.

- **Booking & Escrow Module:** Creates paid bookings with escrow reservation, provider acceptance or rejection, expiry and refunds, session completion, student confirmation, and dispute handling. Freelance work is delivered with files and an optional link (F2); either student can Report a Problem, which moves the booking to DISPUTED with the escrow still held (F3); the seeker can request cancellation of a confirmed booking (F5); and pending, confirmed and in-progress bookings block the time slot (F6).

- **Booking and Barter Chat Module:** Creates one thread per booking and per barter pact automatically, open only to the two students, with text and attachments (25 MB, presigned R2 URLs), a contact-detail blocker, 10-second polling, read-only after the booking or pact is closed, and administrator access only while disputed or after resolution. (F1)

- **Barter Pact Module:** Supports proposing, revising, accepting, and completing money-free skill swaps with two confirmed sessions, with online sessions held in the Smart Virtual Room without recording, consent or transcript. (F4)

- **Review & Rating Module:** Validates completed bookings and barter pacts, enforces one review per completed booking, and calculates provider ratings.

- **Notification Module:** Sends in-app and email notifications for verification, bookings, sessions, confirmations, disputes, barter, moderation results, and reviews, with per-type e-mail settings (in-app notifications are always on and security e-mails are always sent). (F11)

- **Scheduled Jobs Module:** Expires unanswered booking requests, sends 24-hour and 48-hour reminders, and escalates unconfirmed bookings at 72 hours.

- **Smart Virtual Room & Transcription Module:** Provides one-on-one Agora video sessions with recording consent, browser recording uploaded to Cloudflare R2, AssemblyAI transcription, and keyword-driven jump-to-moment search, and screen sharing through the Agora Web SDK in tutoring and barter sessions. (F8)

- **Central Admin Dashboard Module:** Provides the administrator with tools to manage universities and domains, students, flagged gigs, disputes, bookings, barter, reported reviews, the welcome bonus, platform statistics, and the audit log.
