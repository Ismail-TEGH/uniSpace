# UC-21: Smart Virtual Room Session

<!-- Source: UniSpace FYP documentation (final scope, decisions resolved 11 Dec 2026). Edit the FYP doc first, then this file. -->

| Use Case ID | UC-21 | |
|---|---|---|
| Use Case Name | UC_Smart Virtual Room Session | |
| Actors | Student (Tutor and Learner, or the two students of a barter pact), Agora | |
| Description | This use case runs a one-to-one live session in the browser, for tutoring (recorded only after both participants consent) or for an online barter session (never recorded), with screen sharing for both. | |
| Precondition | A tutoring booking is CONFIRMED, or a barter session is scheduled as online. / The room can be opened from 10 minutes before the scheduled start. | |
| Basic Flow | **Actor’s Action** | **System’s Response** |
| | 1. Tutor and student open the room. | 2. System checks that both are participants of the booking and issues an Agora token to each. |
| | 3. Both read the recording notice and give consent. | 4. System stores each consent; recording is allowed only if both consented. |
| | 5. The session starts. | 6. When the session starts (not before the scheduled start), the system sets the booking to IN_PROGRESS, starts recording and shows a recording indicator and timer. |
| | 7. Tutor ends the session. | 8. System stops the call and sets the booking to AWAITING_STUDENT_CONFIRMATION. |
| | 9. A participant chooses Share screen. | 10. System starts the screen share through the Agora Web SDK for the other participant; there is no whiteboard and no code scratchpad. |
| Alternate Flows | A participant does not consent → the session continues without recording. / Connection drops → session state is kept and the booking is never marked completed. / Barter online session → the room token is issued to the two students through the barter session route; there is no recording, consent or transcript. The room can be opened from 10 minutes before the scheduled start, as for tutoring. | |
| Postconditions | Session has ended and awaits student confirmation (UC-12). | |
