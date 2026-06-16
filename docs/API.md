# API Documentation

This document describes the auth and user endpoints for the project.

All responses follow the ServiceResult contract:

```json
{ "success": true|false, "message": "short_code", "result": { ... } }
```

Base URL (local dev): http://localhost:3000

## Endpoints

### POST /auth/send-otp

- Purpose: send an OTP to a phone or email.
- Authentication: none
- Body (JSON):

```json
{ "userIdentifier": "7777777777" }
```

- or (email):

```json
{ "userIdentifier": "user@example.com" }
```

- Notes: `userIdentifier` must be provided. If it contains `@` it is treated as an email, otherwise a phone number. In development the API returns the `otp` in the result for testing; in production `result.otp` is omitted.

- Success example (dev):

```json
{
  "success": true,
  "message": "otp_sent",
  "result": { "userId": null, "otp": 123456 }
}
```

### POST /auth/verify-otp

- Purpose: verify an OTP and sign the user in (create user on verify if needed).
- Authentication: none
- Body:

```json
{ "userIdentifier": "7777777777", "otp": "123456" }
```

- Success example:

```json
{
  "success": true,
  "message": "otp_verified",
  "result": {
    "token": "<ACCESS_JWT>",
    "refreshToken": "<REFRESH_TOKEN>",
    "user": { "id": "1", "phone": "7777777777", "is_phone_verified": true }
  }
}
```

### POST /auth/refresh

- Purpose: exchange a refresh token for a new access token (and rotate refresh token).
- Body:

```json
{ "refreshToken": "<REFRESH_TOKEN>" }
```

- Success example:

```json
{
  "success": true,
  "message": "token_refreshed",
  "result": { "token": "<NEW_ACCESS_JWT>", "refreshToken": "<NEW_REFRESH_TOKEN>" }
}
```

### POST /auth/logout

- Purpose: revoke a refresh token.
- Body:

```json
{ "refreshToken": "<REFRESH_TOKEN>" }
```

- Success example:

```json
{ "success": true, "message": "refresh_token_revoked", "result": null }
```

### GET /user

- Purpose: return the current authenticated user's data.
- Authentication: Bearer access token in `Authorization` header.
- Example header:

```
Authorization: Bearer <ACCESS_JWT>
```

- Success example:

```json
{
  "success": true,
  "message": "user_found",
  "result": { "user": { "id": "1", "phone": "7777777777", "is_phone_verified": true } }
}
```

## Redis key formats (what we store)

- OTPs (TTL 300s):
  - key: `phone:<phone>` or `email:<email>`
  - value: OTP as string

- Send attempts (LPUSH list, TTL 24h):
  - key: `send:phone:<phone>` or `send:email:<email>`
  - value: list of timestamps

- Verify attempts / locks (INCR with TTL lockMinutes):
  - key: `verify:phone:<phone>` or `verify:email:<email>`
  - value: integer counter (resets after TTL)

## Environment variables

Put these in a `.env` file for local dev (example values shown in project root):

- NODE_ENV=development
- PORT=3000
- JWT_SECRET=your_jwt_secret_here
- JWT_EXPIRES_IN=15m
- REFRESH_TOKEN_EXPIRES_DAYS=30
- SUPABASE_URL=
- SUPABASE_KEY=
- REDIS_URL=redis://:password@host:6379/0
- SMTP_URL=smtps://user:pass@smtp.example.com:465
- TWILIO_ACCOUNT_SID=
- TWILIO_AUTH_TOKEN=
- TWILIO_FROM=+15551234567

## Quick curl examples

- Send OTP (phone):

```bash
curl -X POST http://localhost:3000/auth/send-otp \
  -H 'Content-Type: application/json' \
  -d '{"userIdentifier":"7777777777"}'
```

- Verify OTP:

```bash
curl -X POST http://localhost:3000/auth/verify-otp \
  -H 'Content-Type: application/json' \
  -d '{"userIdentifier":"7777777777","otp":"123456"}'
```

- Get user:

```bash
curl -H "Authorization: Bearer <ACCESS_JWT>" http://localhost:3000/user
```

## PowerShell (Invoke-RestMethod) snippets

- Send OTP:

```powershell
Invoke-RestMethod -Method Post -Uri 'http://localhost:3000/auth/send-otp' -ContentType 'application/json' -Body (ConvertTo-Json @{ userIdentifier = '7777777777' })
```

- Verify OTP:

```powershell
Invoke-RestMethod -Method Post -Uri 'http://localhost:3000/auth/verify-otp' -ContentType 'application/json' -Body (ConvertTo-Json @{ userIdentifier = '7777777777'; otp = '123456' })
```

## Notes & tips

- In development the OTP may be logged to the server console for manual testing; in production OTPs are not returned.
- Consider normalizing phone numbers to E.164 for consistency. The controller trims and lowercases email identifiers.
- Ensure Redis is configured with persistence/replication in production to avoid losing rate-limiting state on failures.

---

If you want, I can also generate a Postman collection or OpenAPI spec from this documentation. Which would you prefer next?
