# UC-02: Login and Session Management

<!-- Source: UniSpace FYP documentation (final scope, decisions resolved 11 Dec 2026). Edit the FYP doc first, then this file. -->

**Use Case ID**
UC-02

**Use Case Name**
UC_Login and Session Management

**Actors**
Student, Central Admin

**Description**
This use case verifies user credentials and keeps the user signed in securely using short-lived access tokens and refresh tokens.

**Precondition**
User has a verified account. / User is not logged in.

**Basic Flow**
- Actor’s Action  →  System’s Response
- 1. User enters email and password.  →  2. System checks the password, that the account is verified and not suspended, and that the university is active.
- 3. User submits the login form.  →  4. System sets a 15-minute access token and a 7-day refresh token in httpOnly cookies and opens the dashboard.
- 5. User keeps using the system after the access token expires.  →  6. Frontend calls refresh once, system checks the user is still valid, and the request is retried once.
- 7. User selects Logout.  →  8. System clears the cookies.

**Alternate Flows**
Invalid credentials → system shows an error message. / Account not verified → system asks for OTP verification. / Account suspended or university inactive → login is denied. / Refresh fails → user is asked to log in again.

**Postconditions**
A session is created, refreshed or cleared as requested.
