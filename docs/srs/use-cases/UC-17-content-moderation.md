# UC-17: Content Moderation

<!-- Source: UniSpace FYP documentation (final scope, decisions resolved 11 Dec 2026). Edit the FYP doc first, then this file. -->

**Use Case ID**
UC-17

**Use Case Name**
UC_Content Moderation

**Actors**
Central Admin

**Description**
This use case lets the admin decide on flagged gigs and remove gigs or reviews that break the rules.

**Precondition**
Admin is logged in. / At least one flagged gig or reported review exists.

**Basic Flow**
- Actor’s Action  →  System’s Response
- 1. Admin opens the flagged gigs.  →  2. System lists the flagged gigs with the matched phrases.
- 3. Admin approves or rejects a gig.  →  4. System sets the gig to PUBLISHED or REJECTED, notifies the provider and writes the audit log.
- 5. Admin removes a gig or a reported review.  →  6. System applies the removal and writes the audit log.

**Alternate Flows**
A rejected gig is edited and resubmitted → the filter runs again.

**Postconditions**
Gig or review status is updated and logged.
