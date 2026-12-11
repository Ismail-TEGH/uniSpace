# UC-18: Dispute Resolution

<!-- Source: UniSpace FYP documentation (final scope, decisions resolved 11 Dec 2026). Edit the FYP doc first, then this file. -->

**Use Case ID**
UC-18

**Use Case Name**
UC_Dispute Resolution

**Actors**
Central Admin

**Description**
This use case lets the admin resolve a disputed paid booking, including a dispute opened by either student or from a cancellation request, by releasing the money to the provider (RELEASE) or refunding the student (REFUND). A barter pact involves no money, so these outcomes do not apply to it; for a barter dispute the admin decides, for each session that is not confirmed, whether it counts as delivered or does not count, and the pact becomes COMPLETED or CLOSED_AFTER_REVIEW.

**Precondition**
Admin is logged in. / A dispute is OPEN.

****
- Actor’s Action  →  System’s Response
- 1. Admin opens the disputes list.  →  2. System shows the open disputes.
- 3. Admin opens a dispute.  →  4. System shows the booking details, the report, who opened the dispute, the evidence (for tutoring, the recording and transcript) and the booking thread, which the admin can read now and can post in, labelled “UniSpace Admin”.
- 5. For a booking dispute, admin chooses RELEASE or REFUND and gives a reason.  →  6. System runs the escrow service in one transaction, records the decision, writes the audit log and notifies both students.
- 7. For a barter dispute, the admin marks each unconfirmed session as counted or not counted and gives a reason.  →  8. System records the decision with its reason, sets the pact to COMPLETED (both sessions count) or CLOSED_AFTER_REVIEW, writes the audit log, notifies both students and makes the pact thread read-only.

**Alternate Flows**
Dispute is already resolved → the decision is blocked. / Barter disputes have no money to release or refund; the admin decides only on the sessions that are not confirmed, and a session that is already confirmed stays confirmed.

**Postconditions**
A booking dispute is RESOLVED with a recorded outcome (RELEASE or REFUND), and its thread becomes read-only. A barter dispute is RESOLVED with the decision and its reason recorded; the pact is COMPLETED (both sessions count) or CLOSED_AFTER_REVIEW, and its thread becomes read-only. No reviews are allowed for a CLOSED_AFTER_REVIEW pact.
