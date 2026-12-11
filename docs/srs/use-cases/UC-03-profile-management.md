# UC-03: Profile Management

<!-- Source: UniSpace FYP documentation (final scope, decisions resolved 11 Dec 2026). Edit the FYP doc first, then this file. -->

**Use Case ID**
UC-03

**Use Case Name**
UC_Profile Management

**Actors**
Student

**Description**
This use case lets a student complete, skip or update their profile so that matching and booking can use accurate details.

**Precondition**
Student is logged in.

**Basic Flow**
- Actor’s Action  →  System’s Response
- 1. Student opens the profile page.  →  2. System shows the current profile and its completeness.
- 3. Student enters picture, department, degree program, semester, courses they can teach, skills offered and wanted, weekly availability, bio, interests, strengths and teaching approach.  →  4. System validates the input, saves the profile and updates the completeness flag.
- 5. Student chooses to skip setup.  →  6. System keeps the account usable and shows reminders for the missing details.

**Alternate Flows**
Invalid input → system shows field errors. / An action needs missing details → system lists exactly what is missing.

**Postconditions**
Profile is saved. / Completeness status is updated.
