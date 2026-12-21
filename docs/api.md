# API Reference

Requests and responses use JSON. Endpoints marked "requires auth" need an `Authorization: Bearer <access token>` header. Access tokens last 15 minutes. There is no endpoint that issues them yet.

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
| 401 | Access token missing, invalid, or expired, or the account was deleted |
| 403 | Not allowed for a system default |
| 404 | Not found, or belongs to another user |

## Health

### Check Health

`GET /api/health` (no auth)

Response: `200 OK`

```json
{ "status": "ok" }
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
