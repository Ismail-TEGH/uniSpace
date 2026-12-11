# UC-11: Manage Booking Requests and Fulfilment

<!-- Source: UniSpace FYP documentation (final scope, decisions resolved 11 Dec 2026). Edit the FYP doc first, then this file. -->

| Use Case ID | UC-11 | |
|---|---|---|
| Use Case Name | UC_Manage Booking Requests and Fulfilment | |
| Actors | Student (Provider) | |
| Description | This use case lets a provider accept or reject booking requests, mark the work as done with files and an optional link, and answer a cancellation request of the seeker. | |
| Precondition | Provider is logged in. / A booking request for the provider’s gig is PENDING, or the booking is CONFIRMED (for work delivery or a cancellation request). | |
| Basic Flow | **Actor’s Action** | **System’s Response** |
| | 1. Provider opens booking requests. | 2. System lists the pending requests with their deadlines. |
| | 3. Provider accepts a request. | 4. System sets the booking to CONFIRMED and notifies the seeker. |
| | 5. Provider rejects a request. | 6. System sets the booking to REJECTED and refunds the escrow to the original wallet. |
| | 7. Provider delivers freelance work by attaching delivery files (and optionally a link) and choosing Mark as Delivered, or ends the tutoring session. | 8. System stores the delivery files, the link and the delivery time, sets the booking to AWAITING_STUDENT_CONFIRMATION and asks the seeker to confirm. |
| | 9. Provider accepts the seeker’s cancellation request of a CONFIRMED booking. | 10. System sets the request to ACCEPTED, sets the booking to CANCELLED, refunds the full escrow to the original wallet in one transaction and notifies the seeker. |
| | 11. Provider declines the cancellation request. | 12. System sets the request to DECLINED and escalates it to the admin as a dispute with the reason CANCELLATION_REQUEST; the escrow stays HELD. |
| Alternate Flows | No answer within 6 hours (counted from the request) → the scheduler expires the request and refunds (UC-16). / No answer to a cancellation request before the scheduled start → the every-minute job escalates it to the admin as a dispute with the reason CANCELLATION_REQUEST (UC-16, UC-18). / Only one cancellation request can be open for a booking. | |
| Postconditions | Booking is CONFIRMED, REJECTED, CANCELLED (full refund), awaiting student confirmation, or DISPUTED after an escalated cancellation request. | |
