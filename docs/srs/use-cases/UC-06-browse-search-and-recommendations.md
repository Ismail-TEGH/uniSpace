# UC-06: Browse, Search and Recommendations

<!-- Source: UniSpace FYP documentation (final scope, decisions resolved 11 Dec 2026). Edit the FYP doc first, then this file. -->

**Use Case ID**
UC-06

**Use Case Name**
UC_Browse, Search and Recommendations

**Actors**
Student

**Description**
This use case lets a student browse and search published gigs of their own university and view ranked recommendations.

**Precondition**
Student is logged in.

**Basic Flow**
- Actor’s Action  →  System’s Response
- 1. Student opens the marketplace.  →  2. System shows published gigs of the student’s university, 12 per page.
- 3. Student enters a keyword, a skill (matched with the gig’s skill tags) or a category and sets filters (service type, price range, rating, availability, delivery method).  →  4. System applies the filters and returns paged results (maximum 24 per page).
- 5. Student opens recommendations.  →  6. System ranks gigs by wanted skills (matched with the gig’s skill tags), provider skills, course overlap, category, rating, availability and keyword relevance.

**Alternate Flows**
No results → system shows an empty-state message. / Profile incomplete → browsing works, but recommendations are limited.

**Postconditions**
Student sees relevant gigs of their own university.
