# UniSpace API contract

The single source of truth for how frontend and backend talk. The backend adds or updates an entry in the same task that builds the endpoint, and the frontend builds only from what is written here.

## Conventions
- Base path: `/api` (the frontend calls `/api/...`; Next.js rewrites it to the Express backend).
- Auth: httpOnly cookies (`access` 15 min, `refresh` 7 days). `universityId` comes from the token, never from the request.
- JSON in and out. Money is in whole numbers with a currency: `{ "amount": 25, "currency": "RC" }` (`CC` or `RC`).
- Dates are ISO 8601 UTC strings.
- Every response has the same envelope.
  - Success: `{ "statusCode": 200, "data": { ... }, "message": "Readable text", "success": true }`
  - Error: `{ "statusCode": 422, "data": null, "message": "Readable text", "success": false, "error": { "code": "STRING_CODE", "fields": { "email": "..." } } }` (`fields` only on validation errors)
- Always check `error.code` (stable, for example `EMAIL_EXISTS`) in the frontend and in tests, never `message`. The frontend's `src/lib/api.js` unwraps `data` once, so pages receive the data directly.
- In the endpoint entries below, the success body shown is the contents of `data`.
- Status codes: 400 validation, 401 not signed in, 403 wrong role, 404 not found **or another university's record**, 409 state conflict or duplicate, 422 business rule refused, 429 rate limit.

## Endpoint template
Copy this for each endpoint, grouped under its use case. The example shows the format only; the real fields and codes come from the UC-01 spec.

```
### POST /api/auth/register  (UC-01)
Auth: none
Request: { "fullName": "string", "email": "string", "password": "string" }
201 data: { "user": { "id": "...", "email": "...", "status": "UNVERIFIED" } }   (full body: { "statusCode": 201, "data": { "user": {...} }, "message": "Registered", "success": true })
Errors: 400 VALIDATION_ERROR · 409 EMAIL_EXISTS · 422 DOMAIN_NOT_APPROVED · 422 UNIVERSITY_INACTIVE
Side effects: OTP email sent after commit
Screens: register, register--personal-email-error, register--email-already-exists
```

## Endpoints

### POST /api/auth/register  (UC-01)
Auth: none
Request: `{ "fullName": "string 2-100", "email": "string", "password": "string 8-72, at least one letter and one digit" }`
- The server trims and lower-cases `email` (` Ali@UOG.edu.pk ` = `ali@uog.edu.pk`). The university comes from the email domain.
201 data: `{ "user": { "id": "uuid", "email": "ali@uog.edu.pk", "status": "UNVERIFIED" } }`
- Registering again with an email whose account is still UNVERIFIED replaces its name and password and sends a new code; the response is the same 201.
Errors:
| Status | `error.code` | When |
|---|---|---|
| 400 | `VALIDATION_ERROR` | bad name, email format or password; `error.fields` has one message per field (`fullName`, `email`, `password`) |
| 409 | `EMAIL_EXISTS` | the email belongs to a verified account |
| 422 | `PERSONAL_EMAIL` | gmail.com, yahoo.com, outlook.com, hotmail.com, icloud.com |
| 422 | `DOMAIN_NOT_APPROVED` | any other domain that is not in the approved list |
| 422 | `UNIVERSITY_INACTIVE` | the domain or its university is switched off |
| 429 | `RATE_LIMITED` | more than 10 requests in 15 minutes from one IP |
| 502 | `EMAIL_SEND_FAILED` | the account is saved but the code email failed; the student can request a new code (resend, task 5) |
Side effects: a 6-digit code (valid 10 minutes) is emailed after the database commit. The code is never in the response.
Screens: `register`, `register--personal-email-error`, `register--email-already-exists`, `register--university-not-on-unispace`

### GET /api/healthcheck  (Task 0)
Auth: none
200 data: { "status": "ok" }
Errors: none
Side effects: none. Does not query the database, so Neon can sleep when idle.
