# UC-24: Password Recovery and Change

<!-- Source: UniSpace FYP documentation (final scope, decisions resolved 11 Dec 2026). Edit the FYP doc first, then this file. -->

**Use Case ID**
UC-24

**Use Case Name**
UC_Password Recovery and Change

**Actors**
Student, Email Service

**Description**
This use case lets a student who forgot the password set a new one with a 6-digit code sent by email, and lets a logged-in student change the password.

**Precondition**
For recovery: the student has a verified account but cannot log in. / For change: the student is logged in.

**Basic Flow**
- Actor’s Action  →  System’s Response
- 1. Student chooses Forgot password and enters the university email.  →  2. System shows the same answer whether or not the email exists; if the account exists it emails a 6-digit code (purpose RESET_PASSWORD, stored only as a hash, valid for 10 minutes).
- 3. Student enters the code and a new password.  →  4. System checks the code hash and the attempt count (locked after 5 wrong attempts), hashes the new password and sets passwordChangedAt, which ends all older sessions.
- 5. Logged-in student chooses Change password and enters the current and the new password.  →  6. System checks the current password, saves the new hash, sets passwordChangedAt and ends the older sessions.

**Alternate Flows**
Wrong or expired code → the new password is refused and the student can ask for a new code. / Five wrong attempts → the code is locked. / Too many requests → the system refuses them (rate limit). / Wrong current password → the change is refused.

**Postconditions**
The password is changed and older sessions are ended. / Security e-mails are always sent, whatever the notification settings.
