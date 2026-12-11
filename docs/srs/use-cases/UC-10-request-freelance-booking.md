# UC-10: Request Freelance Booking

<!-- Source: UniSpace FYP documentation (final scope, decisions resolved 11 Dec 2026). Edit the FYP doc first, then this file. -->

**Use Case ID**
UC-10

**Use Case Name**
UC_Request Freelance Booking

**Actors**
Student (Seeker)

**Description**
This use case lets a seeker order a freelance service, always paid in Real Coin, with the same escrow protection.

**Precondition**
Seeker is logged in. / The freelance gig is published in the same university. / Real Coin balance is enough.

**Basic Flow**
- Actor’s Action  →  System’s Response
- 1. Seeker selects a freelance gig and enters the order details: a project brief, optional files and the delivery deadline.  →  2. System checks the gig, the university and the Real Coin balance.
- 3. Seeker confirms the order.  →  4. In one database transaction the system reserves the Real Coin in escrow, creates the booking as PENDING with a 6-hour response deadline, stores the delivery deadline and creates the chat thread of the booking.
- 5. Seeker waits for the response.  →  6. System notifies the provider. Seeker and provider can discuss the order and share files in the booking thread (UC-23).

**Alternate Flows**
Seeker tries to pay with Campus Credits → not allowed for freelance gigs. / Balance not enough → system shows an error. / Delivery deadline passes without delivery → the booking is shown as overdue; it stays CONFIRMED with the escrow HELD, and the seeker may report a problem (UC-12). No automatic refund.

**Postconditions**
Booking is PENDING and the escrow hold is HELD. / The booking thread exists (UC-23).
