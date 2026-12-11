# UC-07: View Provider Profile

<!-- Source: UniSpace FYP documentation (final scope, decisions resolved 11 Dec 2026). Edit the FYP doc first, then this file. -->

**Use Case ID**
UC-07

**Use Case Name**
UC_View Provider Profile

**Actors**
Student

**Description**
This use case shows the details of a gig and the public profile, ratings and reviews of its provider.

**Precondition**
Student is logged in. / The gig is published in the student’s university.

**Basic Flow**
- Actor’s Action  →  System’s Response
- 1. Student opens a gig.  →  2. System shows the description, price, duration and the provider’s availability.
- 3. Student opens the provider profile.  →  4. System shows skills, average rating and the list of reviews.

**Alternate Flows**
Gig belongs to another university → shown as not found. / Gig is paused or archived → system shows it as unavailable.

**Postconditions**
Gig and provider details are displayed.
