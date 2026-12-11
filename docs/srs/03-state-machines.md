# State machines

<!-- Source: UniSpace FYP documentation (final scope, decisions resolved 11 Dec 2026). Edit the FYP doc first, then this file. -->

## 3.8. State Chart Diagram

A state chart shows the states an object can be in and the events that move it from one state to another. Four classes of UniSpace have behavior that depends on their state: Booking, Gig, BarterPact and Recording.

**State Chart 1: Booking**

A booking starts as PENDING when the seeker requests it and the amount has been reserved in escrow. The provider can accept it (CONFIRMED) or reject it (REJECTED), the seeker can cancel it while it is pending (CANCELLED), and a request that is not answered within 6 hours of the request expires (EXPIRED); in these three cases the escrow is refunded to the original wallet and currency. A confirmed booking can also be cancelled when the seeker asks and the provider accepts (CANCELLED, full refund). A confirmed tutoring booking becomes IN_PROGRESS when the session starts (at or after the scheduled start; the room can be opened 10 minutes earlier) and AWAITING_STUDENT_CONFIRMATION when it ends, while a confirmed freelance booking goes straight to AWAITING_STUDENT_CONFIRMATION when the work is delivered. The 24-hour and 48-hour reminders and the 72-hour escalation are counted from the moment of that state. The student then confirms (COMPLETED, escrow released), or reports a problem, or stays silent for 72 hours. Either student can also report a problem while the booking is CONFIRMED, IN_PROGRESS or AWAITING_STUDENT_CONFIRMATION. A problem report, 72 hours of silence, and a cancellation request that the provider declines or does not answer before the scheduled start make the booking DISPUTED and keep the escrow held until the administrator releases it (COMPLETED) or refunds it (CANCELLED). PENDING, CONFIRMED and IN_PROGRESS bookings block the time slot of the provider; the slot is free again when the booking becomes REJECTED, EXPIRED or CANCELLED. A freelance booking that passes its delivery deadline stays CONFIRMED (shown as overdue) until the work is delivered or a problem is reported.

Figure 3.32 shows the state chart of Booking: its states and the events that change them.

![st_booking.png](diagrams/st_booking.png)

*Figure 3.32: State Chart Diagram of Booking*

**State Chart 2: Gig**

A new gig starts as DRAFT. If the cheating filter finds no phrase in its title or description it is published at once (PUBLISHED); otherwise it waits in PENDING_REVIEW, unpublished, until the administrator approves it (PUBLISHED) or rejects it (REJECTED). A rejected gig can be edited and resubmitted; the cheating filter runs again, so it returns to PENDING_REVIEW if a phrase matches or becomes PUBLISHED at once if none matches. A published gig can be paused and resumed (PAUSED), and a gig in any state can be archived (ARCHIVED).

Figure 3.33 shows the state chart of Gig: its states and the events that change them.

![st_gig.png](diagrams/st_gig.png)

*Figure 3.33: State Chart Diagram of Gig*

**State Chart 3: BarterPact**

A pact is PENDING until the partner accepts or rejects it or the proposer cancels it; a rejected or cancelled pact ends as CANCELLED and its thread becomes read-only. Once both students have agreed to the terms it becomes ACCEPTED and then IN_PROGRESS. After it is ACCEPTED or IN_PROGRESS either student can still cancel it (CANCELLED), but only until session 1 is confirmed. In session 1 Student A provides and Student B confirms; in session 2 Student B provides and Student A confirms. Both sessions may be scheduled at any time, but session 2 can be marked delivered or confirmed only after session 1 is confirmed. A session is held in person or online in the Smart Virtual Room; an online session is not recorded and needs no consent or transcript. When session 1 is confirmed the pact is PARTIALLY_COMPLETED, and when session 2 is confirmed it is COMPLETED. A PARTIALLY_COMPLETED pact can no longer be cancelled; a student who has a problem reports it. A reported problem in IN_PROGRESS or PARTIALLY_COMPLETED makes the pact DISPUTED. The administrator then decides each session that is not confirmed (counts as delivered or does not count): if both sessions count, the DISPUTED pact becomes COMPLETED, otherwise CLOSED_AFTER_REVIEW. No reviews are allowed for a CLOSED_AFTER_REVIEW pact.

Figure 3.34 shows the state chart of BarterPact: its states and the events that change them.

![st_barter.png](diagrams/st_barter.png)

*Figure 3.34: State Chart Diagram of BarterPact*

**State Chart 4: Recording**

A recording is UPLOADING while the browser sends it to cloud storage, UPLOADED when the upload is complete, and TRANSCRIBING while the transcript is prepared. It becomes READY when the timestamped segments are saved. An upload or transcription error makes it FAILED. FAILED is a final state: the diagram shows no retry. No retry is offered (team decision). A failed or missing recording never changes the booking or the escrow.

Figure 3.35 shows the state chart of Recording: its states and the events that change them.

![st_rec.png](diagrams/st_rec.png)

*Figure 3.35: State Chart Diagram of Recording*

**State Chart 5: CancellationRequest**

A cancellation request starts as PENDING when the seeker asks to cancel a CONFIRMED booking and gives a reason. If the provider accepts, it becomes ACCEPTED and the booking is CANCELLED with a full refund. If the provider declines it becomes DECLINED and is at once ESCALATED to the administrator as a dispute with the reason CANCELLATION_REQUEST; a request that is still PENDING when the scheduled start arrives is ESCALATED in the same way by the every-minute job. At most one request can be open for a booking. During the dispute the escrow stays held until the administrator releases it or refunds it.

Figure 3.36 shows the state chart of CancellationRequest: its states and the events that change them.

![st_rec.png](diagrams/st_rec-2.png)

*Figure 3.36: State Chart Diagram of CancellationRequest*
