# Design classes (boundary, entity, control)

<!-- Source: UniSpace FYP documentation (final scope, decisions resolved 11 Dec 2026). Edit the FYP doc first, then this file. -->

## 3.7. Design Class Diagram

The design class diagram describes the classes that will be implemented, with their attributes, operations, visibility and relationships. The classes come from the domain model, the sequence diagrams and the collaboration diagrams; every message in a sequence diagram is an operation of the receiving class.

### 3.7.1. Create Initial Design Classes

The initial design classes were found from the domain model and the use cases and sorted into boundary, control and entity classes. Figure 3.26 shows the classes grouped by module: in each row a page calls a service, and the service reads or writes its entities.

![overview.png](diagrams/overview.png)

*Figure 3.26: Overview of Design Classes of UniSpace (Boundary, Control and Entity)*

### 3.7.2. Designing Boundary Classes

Each screen of the website is a boundary class. Boundary classes only show information and collect input; they pass every request to a control class and never contain business rules.

*Table 3.17: Boundary Classes*

| **Boundary Class** | **Responsibility** | **Control Class Used** |
|---|---|---|
| RegisterPage | Collects name, email, password and the OTP; shows registration errors. | AuthService |
| LoginPage | Collects credentials and opens the dashboard. | AuthService |
| ProfilePage | Shows and edits the profile (including interests, strengths and teaching approach) and the completeness reminders. | ProfileService |
| GigFormPage | Creates, edits, pauses, resumes and archives gigs; collects the cover image, course, prerequisites and the whole-number price; shows the publish or review status. | GigService |
| MarketplacePage | Searches and filters gigs, shows recommendations, gig details and provider profiles. | MarketplaceService, RecommendationService |
| WalletPage | Shows both balances and the history, and starts a Real Coin top-up. | WalletService |
| BookingFormPage | Lets the seeker choose a slot and wallet and request a booking. | BookingService |
| BookingRequestsPage | Lets the provider accept or reject requests, deliver work with files and a link, end a session and answer a cancellation request. | BookingService |
| BookingDetailPage | Shows a booking and lets the seeker confirm completion or request cancellation, and either student report a problem; shows the booking thread. | BookingService |
| BarterPage | Proposes, revises and accepts barter pacts, schedules and confirms sessions (online or in person) and shows the pact thread. | BarterService |
| ReviewForm | Collects a rating and comment; reports a review. | ReviewService |
| NotificationsPage | Lists notifications, marks them as read and sets the e-mail option for each notification type. | NotificationService |
| VirtualRoomPage | Joins the room (tutoring or online barter), asks for consent and shows the recording indicator for tutoring, shares the screen, uploads the recording and searches the transcript. | RoomService, RecordingService |
| AdminDashboardPage | Shows platform statistics, bookings, escrow, wallet activity and the audit log. | AdminService |
| AdminModerationPage | Shows flagged gigs and reported reviews for a decision. | AdminService |
| AdminDisputePage | Shows a dispute with its evidence and thread, lets the administrator post in the thread and records the decision. | DisputeService |
| AdminUniversityPage | Manages universities, domains, students and the welcome bonus. | AdminService |
| ThreadPanel | Shows the thread of a booking or barter pact inside BookingDetailPage and BarterPage (there is no standalone Messages page): the banner, the messages, the attachments and the read-only notice; refreshes every 10 seconds while visible. | MessageService |
| ForgotPasswordPage | Collects the email, the 6-digit code and the new password. | PasswordService |
| ChangePasswordPage | Collects the current and the new password of a logged-in student. | PasswordService |

### 3.7.3. Designing Entity Classes

Entity classes hold the information the system manages and are saved in the database. Figure 3.27 shows the account, gig and wallet entities; Figure 3.28 shows the booking, escrow, dispute, barter, review, recording and notification entities; Figure 3.29 shows the message thread, message and attachment entities. Operations that change state, such as accept() or release(), are kept in the entity so that every status change follows the state charts of Section 3.8.

![ent_a.png](diagrams/ent_a.png)

*Figure 3.27: Entity Classes: Accounts, Gigs and Wallet*

![ent_b.png](diagrams/ent_b.png)

*Figure 3.28: Entity Classes: Bookings, Escrow, Disputes, Barter, Reviews and Recordings*

![ent_b.png](diagrams/ent_b-2.png)

*Figure 3.29: Entity Classes: Messaging Threads, Messages and Attachments*

### 3.7.4. Designing Control Classes

Control classes direct the flow of a use case and hold the business rules. They are the services of the backend; routes only call them and entities never call each other’s services. Figures 3.30 and 3.31 show their operations and dependencies, and Table 3.18 states the responsibility of each one. External wrappers isolate the third-party services from the rest of the code.

![ctl_a.png](diagrams/ctl_a.png)

*Figure 3.30: Control Classes: Accounts, Marketplace and Wallet*

![ctl_b.png](diagrams/ctl_b.png)

*Figure 3.31: Control Classes: Bookings, Disputes, Barter, Reviews, Administration and Virtual Room*

*Table 3.18: Control Classes*

| **Control Class** | **Responsibility** |
|---|---|
| AuthService | Registers students, verifies the OTP, logs in, refreshes and ends sessions. |
| ProfileService | Reads and updates profiles and checks their completeness. |
| GigService | Creates and manages gigs and calls the cheating filter before publishing. |
| CheatingFilterService | Compares gig titles and descriptions with the keyword and phrase rules. |
| MarketplaceService | Searches published gigs of the student’s own university. |
| RecommendationService | Ranks gigs by wanted skills, courses, category, rating and availability. |
| WalletService | Keeps balances, reserves and refunds money, handles top-ups and writes the ledger inside one transaction. |
| EscrowService | Holds, releases and refunds the money of a booking exactly once. |
| BookingService | Runs the booking life cycle from request to completion. |
| DisputeService | Opens disputes (by the seeker, the provider or the system) and applies the administrator’s decision. |
| BarterService | Manages proposals, revisions, scheduled online or in-person sessions and completion of barter pacts. |
| ReviewService | Accepts one review per completed booking and handles review reports. |
| NotificationService | Creates in-app notifications and sends emails where useful, according to each student’s settings. |
| RoomService | Checks the participants and that the room is opened no earlier than 10 minutes before the scheduled start, issues room tokens and records consent. |
| RecordingService | Creates upload links, registers recordings, requests transcripts and searches them. |
| AdminService | Provides the administrator’s management, statistics and audit functions. |
| MessageService | Creates the thread of a booking or pact, checks the participants and the university, blocks contact details, stores messages and attachments, and lets the administrator read and post while a dispute is open or resolved. |
| DeliveryService | Stores the delivery files and the optional link of freelance work and moves the booking to student confirmation. |
| CancellationService | Records a cancellation request, lets the provider accept or decline it, and escalates declined or unanswered requests to the administrator. |
| PasswordService | Sends the reset code, sets a new password after a correct code, changes the password and ends older sessions. |
| BookingJobs | Runs the scheduled jobs that expire, remind, escalate and escalate cancellation requests. |
| EmailService «external» | Wraps Nodemailer to send OTP, password-reset and notification emails. |
| SafepayClient «external» | Wraps the Safepay sandbox for top-up sessions and webhook checks. |
| AgoraTokenService «external» | Creates the room token for one participant. |
| R2Storage «external» | Creates short-lived presigned URLs for recordings, chat attachments, delivery files and cover images. |
| AssemblyAIClient «external» | Sends a recording for transcription and returns the segments. |

### 3.7.5. Identify Persistent Classes

Persistent classes are those whose objects must be kept permanently; they are mapped to the tables of Section 3.9. Some objects exist only for a short time and are never stored.

*Table 3.19: Persistent and Transient Classes*

| **Class** | **Persistence** | **Storage** |
|---|---|---|
| University, UniversityDomain | Persistent | university, university_domain |
| User, OtpCode, Profile | Persistent | user_account, otp_code, profile |
| Wallet, WalletTransaction, TopupSession | Persistent | wallet, wallet_transaction, topup_session |
| Gig, GigSkill, FlaggedItem, KeywordRule | Persistent | gig, gig_skill, flagged_item, keyword_rule |
| Booking, EscrowHold, Dispute | Persistent | booking, escrow_hold, dispute |
| DeliveryFile, CancellationRequest | Persistent | delivery_file, cancellation_request |
| BarterPact, BarterSession, BarterTermsRevision | Persistent | barter_pact, barter_session, barter_terms_revision |
| Review, ReviewReport, Notification, AuditLog | Persistent | review, review_report, notification, audit_log |
| MessageThread, Message, MessageAttachment, NotificationPreference | Persistent | message_thread, message, message_attachment (files in cloud storage), notification_preference |
| Recording, RecordingConsent, TranscriptSegment | Persistent | recording (file in cloud storage), recording_consent, transcript_segment |
| OTP code in plain text, access and refresh tokens, search filters | Transient | Not stored in plain form: the OTP is stored only as a hash and tokens stay in cookies |
| Recording file before upload | Transient | Kept in the browser until it is uploaded to cloud storage |

### 3.7.6. Define Class Visibility

Attributes are private. Operations that other classes call in the sequence diagrams are public (+); helper operations used only inside a class are private (-). Table 3.20 shows the visibility of the main operations.

*Table 3.20: Operation Visibility of Key Classes*

| **Class** | **Public Operations (+)** | **Private Operations (-)** |
|---|---|---|
| AuthService | register(), verifyOtp(), login(), refresh(), logout() | generateOtp(), hashPassword() |
| GigService | createGig(), updateGig(), pauseGig(), resumeGig(), archiveGig() | validate() |
| CheatingFilterService | checkText() | matchPhrases() |
| WalletService | getBalances(), reserve(), refund(), credit(), createTopup(), handleWebhook() | lockWallet(), writeLedger() |
| EscrowService | hold(), release(), refund() | settle() |
| BookingService | requestBooking(), respond(), cancel(), confirmCompletion(), reportProblem() | validateGigAndSlot(), checkSlotFree() |
| DeliveryService | createUploadUrl(), deliver(), getFiles() | checkFileType() |
| CancellationService | requestCancellation(), accept(), decline(), escalateOverdue() | findOpenRequest() |
| MessageService | getThread(), listMessages(), sendMessage(), createAttachmentUploadUrl(), getAttachmentUrl(), postAdminMessage() | checkContactDetails(), assertParticipant() |
| PasswordService | requestReset(), resetPassword(), changePassword(), endOldSessions() | issueCode() |
| RecordingService | requestUploadUrl(), complete(), search() | startTranscription(), saveSegments() |

### 3.7.7. Design Class Relationships

The relationships used in the class diagrams are summarized in Table 3.21.

*Table 3.21: Class Relationships*

| **From** | **To** | **Type** | **Multiplicity and Explanation** |
|---|---|---|---|
| University | UniversityDomain | Composition | 1 to 1..\*. A domain cannot exist without its university. |
| University | User | Association | 1 to \*. A university has many students. |
| User | Profile | Composition | 1 to 1. Each student has one profile. |
| User | Wallet | Association | 1 to 1. Each student has one wallet. |
| Wallet | WalletTransaction | Composition | 1 to \*. The ledger belongs to the wallet and is never edited. |
| User | Gig | Association | 1 to \*. A provider offers many gigs. |
| Gig | FlaggedItem | Association | 1 to 0..1. Only flagged gigs have one. |
| Booking | EscrowHold | Composition | 1 to 0..1. Only paid bookings reserve money. |
| Booking | Dispute, Review, Recording | Association | 1 to 0..1 each. |
| Recording | TranscriptSegment | Composition | 1 to \*. Segments belong to one recording. |
| Booking | MessageThread | Association | 1 to 0..1. Every booking has one thread, created with it. |
| BarterPact | MessageThread | Association | 1 to 0..1. Every pact has one thread, created with it; a thread belongs to a booking or to a pact, never to both. |
| MessageThread | Message | Composition | 1 to \*. Messages belong to one thread and are never edited or deleted. |
| Message | MessageAttachment | Composition | 1 to \*. Attachments belong to one message. |
| Booking | DeliveryFile | Composition | 1 to \*. Delivery files belong to one booking. |
| Booking | CancellationRequest | Association | 1 to \*. At most one request is open at a time. |
| User | NotificationPreference | Composition | 1 to \*. One row for each notification type of a student. |
| BookingService | DeliveryService, CancellationService, MessageService | Dependency | Delivery, cancellation and chat are handled by their own services. |
| MessageService, DeliveryService | R2Storage | Dependency | Attachments and delivery files are uploaded and downloaded through presigned URLs. |
| BarterPact | BarterSession | Composition | 1 to 2. A pact has two sessions. |
| Boundary classes | Control classes | Dependency | Each page calls only the services it needs. |
| Control classes | Entity classes | Dependency | Services read and write entities through the Prisma data layer. |
| GigService | CheatingFilterService | Dependency | Every new gig is checked before it is published. |
| BookingService | EscrowService, WalletService, DisputeService | Dependency | Money and disputes are handled by their own services. |
| BookingJobs | BookingService | Dependency | The scheduled jobs call the expire and escalate operations. |
