# UC-23: Booking and Barter Chat

<!-- Source: UniSpace FYP documentation (final scope, decisions resolved 11 Dec 2026). Edit the FYP doc first, then this file. -->

**Use Case ID**
UC-23

**Use Case Name**
UC_Booking and Barter Chat

**Actors**
Student (Seeker and Provider, or Student A and Student B), Central Admin

**Description**
This use case lets the two students of a booking or barter pact discuss the deal and exchange files in one thread that is created automatically; it is the only place for such discussion, and there is no standalone Messages page.

**Precondition**
Student is logged in and is one of the two students of the booking or pact. / The booking or pact exists in the student’s university.

**Basic Flow**
- Actor’s Action  →  System’s Response
- 1. Student opens the booking or the barter pact.  →  2. System shows the thread of that booking or pact with the banner “To protect your money and escrow, keep all discussion and files here.” and refreshes it every 10 seconds while it is visible.
- 3. Student writes a message and may attach files (up to 25 MB each).  →  4. System checks the text for phone numbers, e-mail addresses and WhatsApp or Telegram links only, gives a presigned Cloudflare R2 upload URL for each file, stores the message and its attachments, and notifies the other student in the app (e-mail according to the settings).
- 5. Student opens an attachment.  →  6. System checks that the student belongs to the thread and returns a short-lived presigned download URL.
- 7. The booking is disputed and the admin opens the thread.  →  8. System lets the admin read the thread and post in it, labelled “UniSpace Admin”.

**Alternate Flows**
Message contains a phone number, e-mail address or WhatsApp or Telegram link → the message is refused and the student is told why. / File larger than 25 MB or of another type → the file is refused. / Booking COMPLETED, REJECTED, EXPIRED or CANCELLED, or dispute resolved → the thread is read-only with the text “This booking is closed. Start a new booking for a new deal.”; messages are never edited or deleted. / A student or record of another university → answered as not found.

**Postconditions**
The message and attachments are stored in the thread. / The other student is notified.
