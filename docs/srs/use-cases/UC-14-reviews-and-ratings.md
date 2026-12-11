# UC-14: Reviews and Ratings

<!-- Source: UniSpace FYP documentation (final scope, decisions resolved 11 Dec 2026). Edit the FYP doc first, then this file. -->

**Use Case ID**
UC-14

**Use Case Name**
UC_Reviews and Ratings

**Actors**
Student

**Description**
This use case lets a verified participant review a completed booking or barter pact, and report a review that breaks the rules.

**Precondition**
Student is logged in. / The booking (or barter pact) is COMPLETED.

**Basic Flow**
- Actor’s Action  →  System’s Response
- 1. Student opens the review form.  →  2. System checks that the booking or pact is COMPLETED, that the student is a verified participant who may review (the student who booked, for a paid booking; either student, for a barter pact), and that the allowed number of reviews has not been reached.
- 3. Student gives 1 to 5 stars and an optional comment.  →  4. System saves the review and updates the provider’s average rating.
- 5. Student reports a review.  →  6. System creates a review report for the admin.

**Alternate Flows**
A second review of the same paid booking, or a second review by the same student in a pact → rejected. / The booking or pact is not COMPLETED → rejected. / Student is not an allowed participant → access denied.

**Postconditions**
Review is stored and the rating is updated.
