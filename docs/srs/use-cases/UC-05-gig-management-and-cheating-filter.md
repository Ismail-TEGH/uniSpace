# UC-05: Gig Management and Cheating Filter

<!-- Source: UniSpace FYP documentation (final scope, decisions resolved 11 Dec 2026). Edit the FYP doc first, then this file. -->

**Use Case ID**
UC-05

**Use Case Name**
UC_Gig Management and Cheating Filter

**Actors**
Student (Provider)

**Description**
This use case lets a provider create and manage tutoring or freelance gigs; the cheating filter checks each new gig before it is published.

**Precondition**
Provider is logged in. / For a tutoring gig, the profile has teachable skills and availability.

**Basic Flow**
- Actor’s Action  →  System’s Response
- 1. Provider opens Create Gig and enters title, category, description, service type, price (a whole number with its unit), currency, duration, skill tags (up to 8), topics covered (tutoring gigs), delivery method, the linked course and the prerequisites, and may add a cover image. Tutoring gigs use the weekly availability of the provider’s profile.  →  2. System validates the input (the price must be a whole number; a tutoring gig has one currency, Campus Credits or Real Coin, and a freelance gig always Real Coin; at most 8 skill tags). For a cover image (JPG, PNG or WebP up to 5 MB) the system returns a presigned Cloudflare R2 upload URL (POST /gigs/cover-upload-url) and stores the file key as coverImageKey.
- 3. Provider submits the gig.  →  4. System runs the cheating filter on the title and description only.
- 5. Provider waits for the result.  →  6. If no phrase matches, the gig is PUBLISHED; if a phrase matches, the gig becomes PENDING_REVIEW and a flagged item is created for the admin.
- 7. Provider edits, pauses, resumes or archives a gig.  →  8. System updates the gig status; an edited rejected gig is resubmitted and filtered again.

**Alternate Flows**
Profile details missing → system lists what is missing. / Validation fails → system shows field errors. / Gig is flagged → it stays hidden until the admin decides. / Cover image is not JPG, PNG or WebP or is larger than 5 MB → the image is rejected and the gig is not changed.

**Postconditions**
Gig is published or waiting for admin review.
