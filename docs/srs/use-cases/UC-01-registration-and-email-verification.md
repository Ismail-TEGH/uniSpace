# UC-01: Registration and Email Verification

<!-- Source: UniSpace FYP documentation (final scope, decisions resolved 11 Dec 2026). Edit the FYP doc first, then this file. -->

**Use Case ID**
UC-01

**Use Case Name**
UC_Registration and Email Verification

**Actors**
Student, Email Service

**Description**
This use case allows a new student to register with an approved university email address, verify it with a 6-digit one-time password (OTP), and activate the account.

**Precondition**
Student has internet access. / Student does not have an account yet. / The email domain belongs to an approved, active university.

**Basic Flow**
- Actor’s Action  →  System’s Response
- 1. Student enters full name, university email and password.  →  2. System normalizes the email, checks the domain against approved universities and assigns the university automatically.
- 3. Student submits the registration form.  →  4. System hashes the password, creates an unverified account and emails a 6-digit OTP (valid for 10 minutes).
- 5. Student enters the OTP on the verify page.  →  6. System checks the OTP hash, verifies the account, creates the wallet and grants the welcome bonus once.
- 7. Student is sent to profile setup.  →  8. System shows the profile setup page.

**Alternate Flows**
Unapproved or personal email domain → registration is rejected with an error message. / Email already registered → system shows “Email already registered”. / Wrong OTP → attempt counter increases; after 5 wrong attempts the OTP is locked. / Expired OTP → student requests a new OTP.

**Postconditions**
Account is verified and active. / University is assigned and a wallet with the welcome bonus exists.
