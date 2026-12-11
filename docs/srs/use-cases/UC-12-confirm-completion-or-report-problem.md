# UC-12: Confirm Completion or Report Problem

<!-- Source: UniSpace FYP documentation (final scope, decisions resolved 11 Dec 2026). Edit the FYP doc first, then this file. -->

| Use Case ID | UC-12 | |
|---|---|---|
| Use Case Name | UC_Confirm Completion or Report Problem | |
| Actors | Student (Seeker or Provider) | |
| Description | This use case lets the seeker confirm that a session or work was completed, which releases the escrow, lets either student report a problem, and lets the seeker request the cancellation of a CONFIRMED booking. | |
| Precondition | Student is logged in. / To confirm completion, the booking is AWAITING_STUDENT_CONFIRMATION (seeker only). / To report a problem, the booking is CONFIRMED, IN_PROGRESS or AWAITING_STUDENT_CONFIRMATION. / To request cancellation, the booking is CONFIRMED (seeker only). | |
| Basic Flow | **Actor’s Action** | **System’s Response** |
| | 1. Seeker reviews the session or delivered work. | 2. System shows Confirm completion and Report a problem. |
| | 3. Seeker chooses Confirm completion. | 4. In one transaction the system releases the escrow to the provider, sets the booking to COMPLETED and opens the review option. |
| | 5. Seeker or provider chooses Report a problem and describes it. | 6. System sets the booking to DISPUTED (opened by SEEKER or PROVIDER), keeps the escrow HELD, adds the admin to the booking thread and notifies the admin. |
| | 7. Seeker chooses Request cancellation of a CONFIRMED booking and gives a reason. | 8. System creates a cancellation request with the status PENDING (only one open request per booking), keeps the escrow HELD and notifies the provider, who answers in UC-11. |
| Alternate Flows | Seeker does not respond → reminders at 24 and 48 hours and escalation to the admin at 72 hours, counted from the moment the booking became AWAITING_STUDENT_CONFIRMATION (UC-16). / Student silence never releases the money by itself. / A cancellation request is already open → a second request is refused. / Freelance delivery is overdue → the seeker may report a problem; the admin decides. | |
| Postconditions | Booking is COMPLETED with money released, or DISPUTED with money held. / A cancellation request is PENDING when requested. | |
