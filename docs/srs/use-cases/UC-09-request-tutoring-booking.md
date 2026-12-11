# UC-09: Request Tutoring Booking

<!-- Source: UniSpace FYP documentation (final scope, decisions resolved 11 Dec 2026). Edit the FYP doc first, then this file. -->

**Use Case ID**
UC-09

**Use Case Name**
UC_Request Tutoring Booking

**Actors**
Student (Seeker)

**Description**
This use case lets a seeker book a tutoring session; the money is reserved in escrow before the provider sees the request.

**Precondition**
Seeker is logged in. / The gig is published in the same university. / Wallet balance is enough.

**Basic Flow**
- Actor’s Action  →  System’s Response
- 1. Seeker selects a tutoring gig, a free date and time (the free slots come from the provider’s profile availability, minus the time already blocked by PENDING, CONFIRMED and IN_PROGRESS bookings), and the wallet of the gig’s currency (Campus Credits or Real Coin).  →  2. System checks the gig, the university, that the chosen wallet matches the gig’s currency, the free slot and the balance. PENDING, CONFIRMED and IN_PROGRESS bookings of the same provider block the slot; a PENDING booking that is already past its response deadline is first expired and refunded in the same transaction, so that a delayed job never blocks a free slot.
- 3. Seeker confirms the booking.  →  4. In one database transaction the system reserves the amount in escrow, writes the ledger row, creates the booking as PENDING with a 6-hour response deadline and creates the chat thread of the booking.
- 5. Seeker waits for the response.  →  6. System notifies the provider.
- 7. Seeker cancels while the request is PENDING.  →  8. System cancels the booking and refunds the escrow to the original wallet.

**Alternate Flows**
Slot already taken (database constraint) → the request is rejected and nothing is reserved. / Balance not enough, or the chosen wallet does not match the gig’s currency (currency not allowed) → system shows an error. / The slot is freed again when the booking becomes REJECTED, EXPIRED or CANCELLED.

**Postconditions**
Booking is PENDING and the escrow hold is HELD. / The booking thread exists (UC-23).
