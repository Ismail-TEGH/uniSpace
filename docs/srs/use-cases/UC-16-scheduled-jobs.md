# UC-16: Scheduled Jobs

<!-- Source: UniSpace FYP documentation (final scope, decisions resolved 11 Dec 2026). Edit the FYP doc first, then this file. -->

**Use Case ID**
UC-16

**Use Case Name**
UC_Scheduled Jobs

**Actors**
Scheduler

**Description**
This use case describes the background jobs that expire booking requests, send reminders and escalate unconfirmed bookings.

**Precondition**
The backend is running.

**Basic Flow**
- Actor’s Action  →  System’s Response
- 1. Scheduler runs expireBookings every minute.  →  2. System finds PENDING bookings past their 6-hour response deadline (counted from the request), sets them to EXPIRED and refunds the escrow inside a locked transaction, re-checking the status after the lock.
- 3. Scheduler runs remindStudents.  →  4. System sends one reminder at 24 hours and one at 48 hours after the booking became AWAITING_STUDENT_CONFIRMATION, to students who have not confirmed. Each reminder is sent only once: the job sets reminder_24h_sent_at or reminder_48h_sent_at with a conditional update and creates the in-app reminder in the same transaction; if the 72-hour escalation is already due, the reminders are skipped (Appendix A, A5).
- 5. Scheduler runs escalateUnconfirmed.  →  6. At 72 hours after the booking became AWAITING_STUDENT_CONFIRMATION, the system sets it to DISPUTED with the reason “no student response” (opened by the system) and notifies the admin.
- 7. Scheduler runs the every-minute check of cancellation requests (part of expireBookings).  →  8. System finds PENDING cancellation requests that the provider declined or did not answer before the scheduled start, sets them to ESCALATED, sets the booking to DISPUTED with the reason CANCELLATION_REQUEST (opened by the system) and notifies the admin.

**Alternate Flows**
A job runs twice → nothing changes, because the state is checked inside a locked transaction.

**Postconditions**
Expired requests are refunded. / Unconfirmed bookings reach the admin.
