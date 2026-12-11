# UniSpace API contract

The single source of truth for how frontend and backend talk. The backend adds or updates an entry in the same task that builds the endpoint, and the frontend builds only from what is written here.

## Conventions
- Base path: `/api` (the frontend calls `/api/...`; Next.js rewrites it to the Express backend).
- Auth: httpOnly cookies (`access` 15 min, `refresh` 7 days). `universityId` comes from the token, never from the request.
- JSON in and out. Money is in whole numbers with a currency: `{ "amount": 25, "currency": "RC" }` (`CC` or `RC`).
- Dates are ISO 8601 UTC strings.
- Error body: `{ "error": { "code": "STRING_CODE", "message": "Readable text", "fields": { "email": "..." } } }`
- Status codes: 400 validation, 401 not signed in, 403 wrong role, 404 not found **or another university's record**, 409 state conflict or duplicate, 422 business rule refused, 429 rate limit.

## Endpoint template
Copy this for each endpoint, grouped under its use case. The example shows the format only; the real fields and codes come from the UC-01 spec.

```
### POST /api/auth/register  (UC-01)
Auth: none
Request: { "fullName": "string", "email": "string", "password": "string" }
201: { "user": { "id": "...", "email": "...", "status": "UNVERIFIED" } }
Errors: 400 VALIDATION_ERROR · 409 EMAIL_EXISTS · 422 DOMAIN_NOT_APPROVED · 422 UNIVERSITY_INACTIVE
Side effects: OTP email sent after commit
Screens: register, register--personal-email-error, register--email-already-exists
```

## Endpoints
(none yet)
