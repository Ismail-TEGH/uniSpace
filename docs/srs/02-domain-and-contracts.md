# Domain model and operation contracts

<!-- Source: UniSpace FYP documentation (final scope, decisions resolved 11 Dec 2026). Edit the FYP doc first, then this file. -->

## 3.2. Domain Model

A domain model describes the real-world concepts of the problem and the associations between them. It lists only meaningful concepts and their main attributes; operations and implementation details are left to the design class diagram. The conceptual classes of UniSpace were taken from the workflow and the use cases. They are shown in Figure 3.1 and described in Table 3.2.

![dm.png](diagrams/dm.png)

*Figure 3.1: Domain Model of UniSpace*

*Table 3.2: Conceptual Classes of the Domain Model*

| **Conceptual Class** | **Description** |
|---|---|
| University | A campus registered on the platform with its approved email domains; it owns all students and records of that campus. |
| Student | A verified user who can act as Provider (offers gigs) and as Seeker (books gigs, proposes barter). |
| CentralAdmin | The single administrator who manages universities, moderates content and decides disputes. |
| Profile | Academic and skill details of a student: department, courses, skills, availability, bio, interests, strengths and teaching approach. |
| Wallet | Holds the two balances of a student: Campus Credits and Real Coin. |
| WalletTransaction | One entry of the append-only ledger that records every money change. |
| Gig | A tutoring or freelance service offered by a student, with skill tags and, for tutoring, topics covered. |
| FlaggedItem | A record created when a gig matches the cheating filter and waits for the administrator. |
| Booking | A request to receive a gig at a chosen time, with its status from request to completion. |
| EscrowHold | The money reserved for a paid booking until it is released or refunded. |
| Dispute | A problem on a booking or barter pact that the administrator must decide; it is opened by the seeker, the provider or the system (for example after a cancellation request that was declined or not answered). |
| Review | A rating from 1 to 5 with an optional comment about a completed booking or pact. |
| BarterPact | An agreement between two students to swap skills without money. |
| Notification | A message that informs a user about an event. |
| Recording | The stored video of a tutoring session, available only after both participants consent. |
| TranscriptSegment | A timestamped piece of text of a recording that makes it searchable. |
| MessageThread | The chat of one booking or one barter pact, created automatically and open only to its two students; the administrator can read it only while the booking is disputed or after the dispute is resolved. |
| Message | One text message in a thread; it is never edited or deleted. The administrator’s posts are labelled “UniSpace Admin”. |
| MessageAttachment | A file (up to 25 MB) attached to a message and stored in cloud storage. |
| DeliveryFile | A file that the provider attaches when delivering freelance work. |
| CancellationRequest | A request by the seeker to cancel a CONFIRMED booking, with a reason and a status (PENDING, ACCEPTED, DECLINED or ESCALATED). |
| NotificationPreference | A student’s choice to receive or not receive e-mail for one type of notification. |

## 3.6. Operation Contracts

An operation contract describes how one system operation changes the state of the system. It states what must be true before the operation (preconditions) and what has changed after it (postconditions), without describing how the change is made. Postconditions are written in the past tense: an instance was created, an attribute was changed, or an association was formed. The contracts below cover the operations of the system sequence diagrams. Tables 3.3 to 3.16 give one contract for each operation.

*Table 3.3: Operation Contract: register*

| **Name** | register(fullName, email, password) |
|---|---|
| **Responsibilities** | Create an unverified student account and send a verification OTP by email. |
| **Cross References** | UC-01 Registration and Email Verification; SSD 1 |
| **Exceptions** | The email domain is not approved or its university is inactive; the normalized email is already registered. |
| **Preconditions** | The email was normalized (trimmed, lower-cased) before the check. |
| **Postconditions** | A User u was created with isVerified = false, role STUDENT and the normalized email. u.universityId was set from the email domain. u.passwordHash was set with bcrypt (cost 12). An OtpCode o was created for u with the same universityId; only the OTP hash was stored, it expires after 10 minutes, and its attempt counter starts at 0. The OTP was emailed after the transaction committed. |

*Table 3.4: Operation Contract: verifyOtp*

| **Name** | verifyOtp(email, otp) |
|---|---|
| **Responsibilities** | Check the OTP, activate the account, and create the wallet with the welcome bonus. |
| **Cross References** | UC-01 Registration and Email Verification; SSD 1 |
| **Exceptions** | The OTP is wrong, expired, or locked after 5 wrong attempts. |
| **Preconditions** | An unverified User u with this email exists and has an unused OtpCode o. |
| **Postconditions** | o.usedAt was set. u.isVerified was set to true and u.status to ACTIVE. A Wallet w (same universityId as u) was created. The welcome bonus was added to w.campusCredits once, and a WalletTransaction with reason WELCOME_BONUS and idempotency key welcome:\<userId\> was written in the same transaction as the balance change. A wrong OTP increments o.attempts; the fifth wrong attempt locks the OTP. |

*Table 3.5: Operation Contract: createGig*

| **Name** | createGig(data) |
|---|---|
| **Responsibilities** | Create a tutoring or freelance gig and publish it, or hold it for administrator review. |
| **Cross References** | UC-05 Gig Management and Cheating Filter; SSD 2 |
| **Exceptions** | The data is invalid; profile details required for the gig type are missing. |
| **Preconditions** | The provider is logged in and ACTIVE. The cheating filter checks only the title and the description. |
| **Postconditions** | A Gig g was created with the provider’s universityId, its price as a whole number with its unit, the linked courseId, the prerequisites and, if a cover image was uploaded, its coverImageKey. If no keyword rule matched, g.status was set to PUBLISHED. If a rule matched, g.status was set to PENDING_REVIEW (g stays unpublished) and a FlaggedItem f with status PENDING and the matched phrases was created for g; the administrator was notified. |

*Table 3.6: Operation Contract: requestBooking*

| **Name** | requestBooking(gigId, scheduledStart, currency, idempotencyKey) |
|---|---|
| **Responsibilities** | Reserve the payment in escrow and create a booking request for the provider. |
| **Cross References** | UC-09 Request Tutoring Booking; SSD 3 |
| **Exceptions** | The gig is not published or belongs to another university (treated as not found); the currency is not the currency of the gig (a tutoring gig has one currency; freelance gigs accept Real Coin only); the slot overlaps another active booking of the provider (database constraint; PENDING, CONFIRMED and IN_PROGRESS bookings block the slot); the balance is not enough; the seeker is the provider; the idempotency key was already used (the original result is returned). |
| **Preconditions** | The seeker is logged in and ACTIVE, and the gig and the seeker’s wallet exist. |
| **Postconditions** | In ONE transaction (locks: the seeker’s wallet row, then the booking; the escrow hold is a new row): the wallets of the provider’s overdue PENDING bookings (response deadline passed) were locked together with the seeker’s wallet (lowest id first), then those bookings and holds, and the bookings were expired and refunded. A Booking b was created with status PENDING, the university of the gig, its scheduledStart and scheduledEnd (tutoring) and respondBy six hours ahead; the seeker’s balance in the chosen currency was reduced with a conditional update (balance \>= price); an EscrowHold e with status HELD was created for b; a MessageThread was created for b with the same universityId (no money lock is needed for it); a WalletTransaction with reason ESCROW_RESERVE and key reserve:\<idempotencyKey\> was written. Nothing was kept if any step failed. The provider was notified after the commit. |

*Table 3.7: Operation Contract: respondToRequest*

| **Name** | respondToRequest(bookingId, decision) |
|---|---|
| **Responsibilities** | Accept or reject a pending booking request. |
| **Cross References** | UC-11 Manage Booking Requests and Fulfilment; SSD 4 |
| **Exceptions** | The booking is not PENDING; the response deadline has passed (the booking is then expired, not accepted). |
| **Preconditions** | The provider is logged in and the booking b exists. |
| **Postconditions** | Accepting locks the booking only. Rejecting locks the seeker’s wallet (the hold’s wallet), then the booking, then the escrow hold. If accepted, b.status was set to CONFIRMED. If rejected, the amount was returned to the original wallet and currency, e.status was set to REFUNDED, a WalletTransaction ESCROW_REFUND with key refund:\<bookingId\> was written in the same transaction, and b.status was set to REJECTED. The seeker was notified after the commit. |

*Table 3.8: Operation Contract: confirmCompletion*

| **Name** | confirmCompletion(bookingId) |
|---|---|
| **Responsibilities** | Confirm the work and release the escrow to the provider. |
| **Cross References** | UC-12 Confirm Completion or Report Problem; SSD 5 |
| **Exceptions** | The booking is not AWAITING_STUDENT_CONFIRMATION; the caller is not the seeker. |
| **Preconditions** | The seeker is logged in and the booking b exists. |
| **Postconditions** | Locks taken in order: the provider’s wallet, the booking, then the escrow hold. e.status was set to RELEASED and e.settledAt was set. The provider’s wallet was credited and a WalletTransaction ESCROW_RELEASE with key release:\<bookingId\> was written in the same transaction. b.status was set to COMPLETED and b.completedAt was set. The review option was opened for both participants. Student silence never reaches this operation. |

*Table 3.9: Operation Contract: reportProblem*

| **Name** | reportProblem(bookingId, description) |
|---|---|
| **Responsibilities** | Stop the payment and send the booking to the administrator; either student can report. |
| **Cross References** | UC-12 Confirm Completion or Report Problem; SSD 5 |
| **Exceptions** | The booking is not CONFIRMED, IN_PROGRESS or AWAITING_STUDENT_CONFIRMATION; the caller is neither the seeker nor the provider of the booking. |
| **Preconditions** | The seeker or the provider is logged in and the booking b exists. |
| **Postconditions** | A Dispute d was created with status OPEN, openedBy = SEEKER or PROVIDER, the reporter and reportText = description, and associated with b. b.status was set to DISPUTED. e.status stayed HELD. The administrator was added to the thread of b and notified. |

*Table 3.10: Operation Contract: resolveDispute*

| **Name** | resolveDispute(disputeId, outcome, reason) |
|---|---|
| **Responsibilities** | Decide a booking dispute by releasing the money to the provider or refunding the seeker, or decide a barter dispute by marking each unconfirmed session as counted or not counted (no money is involved). |
| **Cross References** | UC-18 Dispute Resolution; SSD 6 |
| **Exceptions** | The dispute is already resolved; the outcome does not fit the dispute (RELEASE or REFUND for a booking; PACT_COMPLETED or PACT_CLOSED for a barter pact); no reason was given. |
| **Preconditions** | The administrator is logged in and the dispute d exists. |
| **Postconditions** | Locks taken in order: the wallet (the provider’s for RELEASE, the seeker’s for REFUND), the booking, the escrow hold, then the dispute; the states are re-checked after locking. If the outcome was RELEASE, the escrow was released to the provider and b.status was set to COMPLETED. If it was REFUND, the escrow was returned to the original wallet and currency and b.status was set to CANCELLED. d.status was set to RESOLVED with its outcome and reason, and an AuditLog entry was written in the same transaction. The thread of b was set read-only. Both students were notified after the commit. For a barter dispute no money was moved: for each session that was not confirmed the decision (counts or does not count) was recorded with the reason, d.outcome was set to PACT_COMPLETED (both sessions count) and the pact status to COMPLETED, or d.outcome to PACT_CLOSED and the pact status to CLOSED_AFTER_REVIEW; the pact thread was set read-only. |

*Table 3.11: Operation Contract: completeRecording*

| **Name** | completeRecording(bookingId) |
|---|---|
| **Responsibilities** | Register an uploaded session recording and start its transcription. |
| **Cross References** | UC-21, UC-22 Smart Virtual Room; SSD 7 |
| **Exceptions** | A participant did not consent; the uploaded file is missing; the booking is not an online tutoring booking. |
| **Preconditions** | The booking b exists and its session has ended. |
| **Postconditions** | A Recording r was created with its r2Key for b. r.status was set to UPLOADED and then TRANSCRIBING. When the transcript arrived, TranscriptSegment instances were created for r and r.status was set to READY. If a step failed, r.status was set to FAILED, which is final (no retry is offered, team decision). In every case the booking b and the escrow e were left unchanged. |

*Table 3.12: Operation Contract: deliverWork*

| **Name** | deliverWork(bookingId, link, files) |
|---|---|
| **Responsibilities** | Store the delivery files and the optional link of a freelance booking and ask the seeker to confirm. |
| **Cross References** | UC-11 Manage Booking Requests and Fulfilment; SSD 4 |
| **Exceptions** | The booking is not CONFIRMED or IN_PROGRESS; the caller is not the provider; a file is larger than 25 MB or of a type that is not allowed. |
| **Preconditions** | The provider is logged in and the booking b exists. |
| **Postconditions** | Lock order: the booking only. A DeliveryFile instance was created for b for each file with its r2Key, name, type and size (same universityId as b). b.deliveryLink and b.deliveredAt were set. b.status was set to AWAITING_STUDENT_CONFIRMATION and b.awaitingConfirmationSince was set. The escrow hold e was not changed. The seeker was notified after the commit. |

*Table 3.13: Operation Contract: requestCancellation*

| **Name** | requestCancellation(bookingId, reason) |
|---|---|
| **Responsibilities** | Ask the provider to agree to cancel a CONFIRMED booking. |
| **Cross References** | UC-12 Confirm Completion or Report Problem; SSD 5 |
| **Exceptions** | The booking is not CONFIRMED; the caller is not the seeker; no reason was given; an open request already exists. |
| **Preconditions** | The seeker is logged in and the booking b exists. |
| **Postconditions** | Lock order: the booking only. A CancellationRequest c was created with status PENDING, the reason, the requester, the same universityId as b and associated with b; the partial unique index allows one PENDING request per booking. b.status and e.status were not changed (e stays HELD). The provider was notified after the commit. |

*Table 3.14: Operation Contract: respondToCancellation*

| **Name** | respondToCancellation(bookingId, decision) |
|---|---|
| **Responsibilities** | Accept or decline the seeker’s cancellation request; a declined request goes to the administrator. |
| **Cross References** | UC-11 Manage Booking Requests and Fulfilment; SSD 4 |
| **Exceptions** | There is no PENDING request for the booking; the caller is not the provider of the booking; the booking is no longer CONFIRMED. |
| **Preconditions** | The provider is logged in and the booking b and its cancellation request c exist. |
| **Postconditions** | If accepted, locks taken in order: the seeker’s wallet (the hold’s wallet), the booking, the escrow hold, then c; states were re-checked after locking. The amount was returned in full to the original wallet and currency, e.status was set to REFUNDED, a WalletTransaction ESCROW_REFUND with key refund:\<bookingId\> was written in the same transaction, b.status was set to CANCELLED and c.status to ACCEPTED. If declined, locks taken: the booking, then c. c.status was set to DECLINED and then ESCALATED, a Dispute d with reason CANCELLATION_REQUEST and openedBy = SYSTEM was created, b.status was set to DISPUTED and e.status stayed HELD. The seeker or the administrator was notified after the commit. The same escalation is made by the every-minute job when the provider has not answered by the scheduled start. |

*Table 3.15: Operation Contract: sendMessage*

| **Name** | sendMessage(threadId, body, attachments) |
|---|---|
| **Responsibilities** | Add a text message and optional attachments to the thread of a booking or barter pact. |
| **Cross References** | UC-23 Booking and Barter Chat; SSD 8 |
| **Exceptions** | The caller is not one of the two students of the thread (or the administrator of a thread that may be read); a record of another university (answered as not found); the thread is read-only; the text contains a phone number, an e-mail address or a WhatsApp or Telegram link; an attachment is larger than 25 MB or of a type that is not allowed. |
| **Preconditions** | The sender is logged in and the thread t exists. |
| **Postconditions** | A Message m was created in t with the sender, the sender role (the administrator’s posts are labelled “UniSpace Admin”), the body and the university of t; a MessageAttachment instance was created for m for each uploaded file with its r2Key, name, type and size. m was never changed or deleted afterwards. No wallet, booking or escrow lock was taken. The other student was notified in the app (e-mail according to the notification settings) after the commit. |

*Table 3.16: Operation Contract: resetPassword*

| **Name** | resetPassword(email, otp, newPassword) |
|---|---|
| **Responsibilities** | Set a new password after a correct reset code. |
| **Cross References** | UC-24 Password Recovery and Change |
| **Exceptions** | The OTP is wrong, expired, used or locked after 5 wrong attempts; the password does not meet the rules. The answer to a request for a code is the same whether or not the email exists. |
| **Preconditions** | A User u with this email exists and a RESET_PASSWORD code was requested for u. |
| **Postconditions** | Locks taken in order: the user u, then o. o.usedAt was set. u.passwordHash was set with bcrypt (cost 12) and u.passwordChangedAt was set, so every access or refresh token issued earlier is no longer accepted. A wrong OTP increments o.attempts; the fifth wrong attempt locks the OTP. The security e-mail was sent after the commit. |
