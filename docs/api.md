# API Reference

Requests and responses use JSON. Endpoints marked "requires auth" need an `Authorization: Bearer <access token>` header. Access tokens last 15 minutes. Use the refresh token to get a new one.

## Errors

Errors have an `error` message. Validation errors also list the `details`; `field` is empty when the problem is with the body as a whole.

```json
{
  "error": "Validation failed",
  "details": [{ "field": "name", "message": "Too small: expected string to have >=1 characters" }]
}
```

| Status | Meaning |
| --- | --- |
| 400 | Invalid input or malformed JSON |
| 401 | Wrong login details, or a token that is missing, invalid, or expired |
| 403 | Not allowed for a system default, or wrong password when deleting the account |
| 404 | Not found, or belongs to another user |
| 409 | Email is already registered |

## Health

### Check Health

`GET /api/health` (no auth)

Response: `200 OK`

```json
{ "status": "ok" }
```

## Authentication

Emails are case-insensitive. New passwords must be at least 8 characters and at most 72 bytes.

### Register

`POST /api/auth/register` (no auth)

Creates an account and logs in. `displayName` is optional and defaults to the part of the email before the @. `timezone` is an optional IANA name and defaults to `UTC`. Returns `409` if the email is already registered.

Request:

```json
{
  "email": "sarah@example.com",
  "password": "correct horse",
  "displayName": "Sarah M.",
  "timezone": "America/New_York"
}
```

Response: `201 Created`

```json
{
  "user": {
    "id": "3f1c1f0e-0d9c-4c86-a7a5-8f2f3a1b7c33",
    "email": "sarah@example.com",
    "displayName": "Sarah M.",
    "timezone": "America/New_York",
    "createdAt": "2026-12-21T16:30:00.000Z"
  },
  "accessToken": "eyJhbGciOi...",
  "refreshToken": "kX2v9q..."
}
```

### Log In

`POST /api/auth/login` (no auth)

Returns `401` if the email or password is wrong.

Request:

```json
{ "email": "sarah@example.com", "password": "correct horse" }
```

Response: `200 OK`

```json
{
  "user": {
    "id": "3f1c1f0e-0d9c-4c86-a7a5-8f2f3a1b7c33",
    "email": "sarah@example.com",
    "displayName": "Sarah M.",
    "timezone": "America/New_York",
    "createdAt": "2026-12-21T16:30:00.000Z"
  },
  "accessToken": "eyJhbGciOi...",
  "refreshToken": "kX2v9q..."
}
```

### Refresh Access Token

`POST /api/auth/refresh` (no auth)

The refresh token lasts 30 days from login and can be reused. Returns `401` if it has expired or been revoked; the user then has to log in again.

Request:

```json
{ "refreshToken": "kX2v9q..." }
```

Response: `200 OK`

```json
{ "accessToken": "eyJhbGciOi..." }
```

### Log Out

`POST /api/auth/logout` (no auth)

Revokes the refresh token, ending that session only. Existing access tokens keep working until they expire, so the client should discard them.

Request:

```json
{ "refreshToken": "kX2v9q..." }
```

Response: `204 No Content`, even if the token was already invalid.

### Forgot Password

`POST /api/auth/forgot-password` (no auth)

Creates a reset token that lasts 1 hour and replaces any earlier one. Email isn't set up yet: outside production, the reset link (`APP_URL/reset-password?token=…`) is printed to the server console.

Request:

```json
{ "email": "sarah@example.com" }
```

Response: `200 OK`, whether or not the email is registered

```json
{ "message": "If that email is registered, a password reset has been sent" }
```

### Reset Password

`POST /api/auth/reset-password` (no auth)

Sets a new password and revokes all of the user's refresh tokens. Returns `400` if the reset token is invalid, expired, or already used.

Request:

```json
{ "token": "Zp81Lw...", "password": "new battery staple" }
```

Response: `204 No Content`

## Users

### Get Profile

`GET /api/users/me` (requires auth)

Response: `200 OK`

```json
{
  "id": "3f1c1f0e-0d9c-4c86-a7a5-8f2f3a1b7c33",
  "email": "sarah@example.com",
  "displayName": "Sarah M.",
  "timezone": "America/New_York",
  "createdAt": "2026-12-21T16:30:00.000Z"
}
```

### Update Profile

`PATCH /api/users/me` (requires auth)

Send at least one of `displayName` (up to 100 characters) or `timezone` (an IANA name). The email can't be changed.

Request:

```json
{ "timezone": "Europe/London" }
```

Response: `200 OK`

```json
{
  "id": "3f1c1f0e-0d9c-4c86-a7a5-8f2f3a1b7c33",
  "email": "sarah@example.com",
  "displayName": "Sarah M.",
  "timezone": "Europe/London",
  "createdAt": "2026-12-21T16:30:00.000Z"
}
```

### Delete Account

`DELETE /api/users/me` (requires auth)

Permanently deletes the account with all of its symptoms, medications, habits, logs and sessions. The current password is required to confirm. A wrong password returns `403`, not `401`, so clients don't treat it as an expired token.

Request:

```json
{ "password": "correct horse" }
```

Response: `204 No Content`

### Get Statistics

`GET /api/users/me/stats` (requires auth)

Summarizes the user's logs. Days follow the user's `timezone`. `mood` and `topSymptoms` cover the last 30 days including today (`period`), excluding entries dated in the future.

- `mood.average` is the mean mood score (1-5), rounded to two decimals, or `null` with no logs.
- `topSymptoms` lists up to five symptoms, most logged first; ties are ordered by name.
- `streak.days` counts consecutive days with at least one log of any type, ending today. If nothing is logged yet today, a streak that ended yesterday still counts, with `loggedToday: false`.
- `totals` counts all logs ever, by type.

Response: `200 OK`

```json
{
  "period": { "days": 30, "from": "2026-11-23", "to": "2026-12-22" },
  "mood": { "average": 2.66, "logCount": 35 },
  "topSymptoms": [
    { "symptomId": "7e31b7c5-3b77-4edc-a859-e0e00b620369", "name": "Fatigue", "count": 23 },
    { "symptomId": "54b675e9-29bf-4ad0-a545-7a20faa008ff", "name": "Headache", "count": 13 }
  ],
  "streak": { "days": 9, "loggedToday": true },
  "totals": { "symptom": 57, "mood": 35, "medication": 0, "habit": 0, "all": 92 }
}
```

## Symptoms

System symptoms (`isSystem: true`) are shared defaults. Custom symptoms are visible only to the user who created them. `isActive` is `false` when the current user has hidden the symptom.

### List Symptoms

`GET /api/symptoms` (requires auth)

Returns system symptoms and the user's custom ones, ordered by name. Hidden symptoms are included.

Response: `200 OK`

```json
[
  {
    "id": "0b0e7c1e-5c0f-4b57-9d0e-3a3f0f6f8f11",
    "name": "Headache",
    "category": "pain",
    "isActive": true,
    "isSystem": true
  }
]
```

### Create Symptom

`POST /api/symptoms` (requires auth)

Creates a custom symptom. Both fields are required: `name` up to 100 characters, `category` up to 50.

Request:

```json
{ "name": "Tinnitus", "category": "neurological" }
```

Response: `201 Created`

```json
{
  "id": "7c1f2f0a-9a53-4d0c-8f57-0f3f5b8c2d22",
  "name": "Tinnitus",
  "category": "neurological",
  "isActive": true,
  "isSystem": false
}
```

### Update Symptom

`PATCH /api/symptoms/:id` (requires auth)

Send at least one of `name`, `category`, or `isActive`. For system symptoms only `isActive` is allowed, and it hides or shows the symptom for the current user only; anything else returns `403`.

Request:

```json
{ "isActive": false }
```

Response: `200 OK` with the updated symptom, in the same format as above.

### Delete Symptom

`DELETE /api/symptoms/:id` (requires auth)

Deletes a custom symptom **and all of its logs**. To keep the history, set `isActive` to `false` instead. Deleting a system symptom returns `403`.

Response: `204 No Content`
