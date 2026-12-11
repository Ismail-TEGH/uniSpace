# UC-13: Barter Pact

<!-- Source: UniSpace FYP documentation (final scope, decisions resolved 11 Dec 2026). Edit the FYP doc first, then this file. -->

| Use Case ID | UC-13 | |
|---|---|---|
| Use Case Name | UC_Barter Pact | |
| Actors | Student A, Student B | |
| Description | This use case lets two students swap skills without money, using agreed terms and two confirmed sessions. | |
| Precondition | Both students are logged in and belong to the same university. | |
| Basic Flow | **Actor’s Action** | **System’s Response** |
| | 1. Student A proposes a pact with the skill offered, the skill wanted and the terms. | 2. System creates the pact as PENDING and notifies Student B. |
| | 3. Student B accepts, rejects or suggests revised terms. | 4. System records each revision or decision; when both agree the pact becomes ACCEPTED and then IN_PROGRESS. |
| | 5. Session 1: Student A provides and Student B confirms. Session 2: Student B provides and Student A confirms. Each session has a scheduled start and end and is held online in the Smart Virtual Room or in person. Session 2 can be confirmed only after Session 1 is confirmed. | 6. For an online session the system issues a room token to the two students only, from 10 minutes before the scheduled start; the session is not recorded, no consent is asked and no transcript is made. Session 2 can be confirmed only after Session 1 is confirmed. After Session 1 is confirmed the pact is PARTIALLY_COMPLETED; after Session 2 it is COMPLETED, and both students can review each other. |
| | 7. A student reports a problem. | 8. System sets the pact to DISPUTED for the admin. |
| | 9. Both students use the pact thread to discuss the terms and share files. | 10. System creates the thread automatically when the pact is created; it is open only to the two students (UC-23). |
| Alternate Flows | Pact is PENDING → the proposer can cancel the proposal and Student B can reject it. / Pact is ACCEPTED or IN_PROGRESS → either student can cancel it, but only until Session 1 is confirmed. / Session 1 is confirmed (PARTIALLY_COMPLETED) → the pact can no longer be cancelled; a student who has a problem uses Report a Problem (DISPUTED). / A cancelled pact is closed (CANCELLED) and its thread becomes read-only. / Terms keep changing → revisions continue until agreement or rejection. / A reported problem → the pact is DISPUTED; the admin decides on the sessions that are not confirmed (UC-18), and the pact becomes COMPLETED or CLOSED_AFTER_REVIEW. | |
| Postconditions | Pact is COMPLETED, CANCELLED, CLOSED_AFTER_REVIEW or DISPUTED. / The pact thread is read-only after the pact is closed. | |
