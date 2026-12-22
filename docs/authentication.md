# Authentication Module

This explains how authentication is put together in the backend. For request and response formats, see the [API reference](api.md#authentication).

## Files

All paths are under `backend/`.

| Layer | File | Role |
| --- | --- | --- |
| Routes | `src/routes/auth.routes.ts` | Maps the six `POST /api/auth/*` URLs to controller functions |
| Controller | `src/controllers/auth.controller.ts` | Validates request bodies with Zod and sends responses |
| Service | `src/services/auth.service.ts` | Business logic: accounts, sessions, password resets |
| Service | `src/services/user.service.ts` | `toUserDto`, which keeps the password hash out of responses |
| Service | `src/services/email.service.ts` | Delivers reset tokens (logs them for now) |
| Middleware | `src/middleware/auth.middleware.ts` | `requireAuth`, which protects other routes |
| Middleware | `src/middleware/error.middleware.ts` | Turns thrown `AppError`s into JSON responses |
| Utility | `src/utils/jwt.ts` | Signs and verifies access tokens |
| Utility | `src/utils/token.ts` | Generates and hashes refresh and reset tokens |
| Utility | `src/utils/password.ts` | Hashes and checks passwords with bcrypt |
| Utility | `src/utils/validate.ts`, `src/utils/app-error.ts` | Input parsing and client-facing errors |
| Utility | `src/utils/schemas.ts` | Display name and timezone rules, shared with the user endpoints |
| Config | `src/config/env.ts`, `src/config/prisma.ts` | `JWT_ACCESS_SECRET` and the shared database client |
| Types | `src/types/express.d.ts` | Declares `res.locals.userId` |
| Data | `prisma/schema.prisma` | `User`, `RefreshToken`, `PasswordResetToken` |
| Tests | `tests/auth.test.ts` | Endpoint tests against a real database |
| Tests | `tests/auth-utils.test.ts`, `tests/jwt.test.ts` | Unit tests for the utilities |

## How they connect

```mermaid
flowchart TD
  client[Client] -->|POST /api/auth/*| routes[auth.routes]
  routes --> controller[auth.controller]
  controller -->|validate| zod[Zod schemas]
  controller --> service[auth.service]
  service --> password[utils/password]
  service --> token[utils/token]
  service --> jwt[utils/jwt]
  service --> email[email.service]
  service --> users[user.service]
  service --> db[(PostgreSQL via Prisma)]

  client -->|Bearer access token| protected[Protected routes, e.g. /api/symptoms]
  protected --> middleware[requireAuth]
  middleware --> jwt
  middleware --> db

  controller -. throws AppError .-> errors[error.middleware]
  service -. throws AppError .-> errors
  middleware -. throws AppError .-> errors
```

Each layer only calls the one below it. Controllers never touch the database, and services never see `req` or `res`, so they can be tested and reused without HTTP.

## Tokens

There are three kinds of token, and only the access token is a JWT.

| Token | Format | Lifetime | Stored as | Revoked by |
| --- | --- | --- | --- | --- |
| Access | JWT signed with `JWT_ACCESS_SECRET` (HS256), user ID in `sub` | 15 minutes | Not stored | Expiry, or deleting the account |
| Refresh | 32 random bytes, base64url | 30 days | SHA-256 hash in `refresh_tokens` | Logout (that session) or password reset (all sessions) |
| Password reset | 32 random bytes, base64url | 1 hour, single use | SHA-256 hash in `password_reset_tokens` | Use, or requesting a new one |

Refresh and reset tokens are random strings rather than JWTs because they have to be looked up in the database anyway, to support revocation. That's also why there is no refresh secret.

## Flows

**Register and log in.** The service hashes the password, creates the user, and calls `startSession`. That stores a new refresh token's hash and returns the user with both tokens. Login also deletes the user's expired refresh tokens, but keeps sessions on other devices.

**Calling a protected route.** `requireAuth` reads the `Authorization: Bearer` header, verifies the JWT, and checks that the user still exists. It then sets `res.locals.userId`, which handlers use to scope every query. The database check means a deleted account is locked out immediately rather than after 15 minutes.

**Refreshing.** The client sends the refresh token, the service looks up its hash, and returns a new access token. The refresh token isn't rotated, so several tabs can refresh at once without logging each other out.

**Logging out.** Deletes the refresh token's hash. The current access token keeps working until it expires, so the client should discard it.

**Resetting a password.** Forgot-password replaces any earlier reset token and passes the new one to `email.service`. Reset-password runs in one transaction: it consumes the token, updates the password hash, and deletes all of the user's refresh tokens.

## Login, step by step

This traces one `POST /api/auth/login` from the browser to the database and back. Backend paths are under `backend/`, frontend paths under `frontend/src/`.

```
LoginPage ─► AuthProvider.login ─► services/auth.ts ─► api (axios) ─► Vite proxy /api
                                                                          │
   ┌──────────────────────────────────────────────────────────────────────┘
   ▼  backend
app.ts (JSON body parser) ─► routes/index.ts (/auth) ─► auth.routes.ts (POST /login)
   ─► auth.controller.ts (validate input) ─► auth.service.ts (the logic)
         ├─ prisma: find the user ............................ SELECT users
         ├─ password.ts: bcrypt compare
         ├─ prisma: remove the user's expired refresh tokens .. DELETE refresh_tokens
         ├─ token.ts: new refresh token ─► prisma ............ INSERT refresh_tokens
         └─ jwt.ts: sign the access token
   ◄─ 200 { user, accessToken, refreshToken }
   ◄─ or, on any thrown error: error.middleware.ts ─► { error, details? }
```

1. **The browser sends the request.** `pages/LoginPage.tsx` validates the form and calls `login()` from `useAuth()`. `context/AuthProvider.tsx` calls `login` in `services/auth.ts`, which posts `{ email, password }` through `api` with `skipAuthRefresh: true`: on this request a 401 means wrong credentials, not an expired token, so it must not trigger a refresh. In development, Vite forwards `/api` to the backend on port 3000.
2. **Express routes it.** In `src/app.ts`, `express.json()` parses the body (malformed JSON becomes a 400), and `/api` goes to `apiRouter`. `src/routes/index.ts` sends `/auth` to `authRouter`, and `src/routes/auth.routes.ts` sends `POST /login` to `authController.login`. There's no `requireAuth`, since the caller isn't logged in yet.
3. **The controller checks the input.** `loginSchema` in `src/controllers/auth.controller.ts` is strict, so unknown keys are rejected. It trims and lowercases the email, matching how emails are stored, and only requires the password to be 1 to 200 characters: the new-password rules apply when setting a password, not when logging in. `validate()` returns the parsed body or throws `AppError(400, 'Validation failed', details)` listing the bad fields. The controller then passes the clean values to the service and sends what it returns with `res.json`. It deals only with HTTP.
4. **The service does the work.** `login` in `src/services/auth.service.ts`:
   1. Finds the user with `prisma.user.findUnique({ where: { email } })`, using the shared client from `src/config/prisma.ts` and the unique index on `users.email`.
   2. Checks the password with `verifyPassword` (`src/utils/password.ts`). If there's no such user, it still compares against a dummy hash, so response times don't reveal which emails are registered.
   3. Throws `AppError(401, 'Invalid email or password')` for a wrong email or password alike.
   4. Deletes this user's expired refresh tokens. Valid ones stay, so logging in on one device doesn't log out another.
   5. Calls `startSession`, which:
      - creates a refresh token (`src/utils/token.ts`) and stores only its SHA-256 hash in `refresh_tokens`;
      - maps the user through `toUserDto` (`src/services/user.service.ts`), which leaves out `passwordHash`;
      - signs a 15-minute access token with `signAccessToken` (`src/utils/jwt.ts`).
5. **The response goes back.** It is a `200` with `{ user, accessToken, refreshToken }`. The raw refresh token appears only in this response and is never stored. In the browser, `saveSession` (`services/session.ts`) keeps the access token in memory and the refresh token in `localStorage`.
6. **Errors take a different path.** Controllers have no try/catch: Express 5 passes the rejected promise to `errorHandler` in `src/middleware/error.middleware.ts`. An `AppError` becomes its status and `{ error, details? }`, Express's own 4xx errors (such as bad JSON) keep their status, and anything else is logged and returned as a plain 500.

The login touches the database three times: the user lookup, the delete of expired tokens and the insert of the new one. They don't need a transaction, because a failed insert leaves nothing half done. Requests after login send `Authorization: Bearer <accessToken>`, which `requireAuth` checks as described under [Flows](#flows). `tests/auth.test.ts` covers this endpoint.

## Patterns

- **Layering:** routes, controllers, services and utilities, as shown above. New resources follow the same structure.
- **Validate at the edge:** controllers parse every body with `validate(schema, req.body)`. Schemas are strict, so unknown fields are rejected. Emails are trimmed and lowercased there, so services always receive normalized input.
- **Errors as exceptions:** code throws `AppError(status, message)` and `error.middleware` formats it. Express 5 forwards errors from async handlers, so there is no try/catch in controllers.
- **Never store secrets in plain text:** passwords use bcrypt (cost 12, or 4 in tests for speed); tokens use SHA-256, which is safe because they are long and random.
- **Don't reveal which emails exist:** login gives the same error for a wrong password and an unknown email, and compares against a dummy hash so both take the same time. Forgot-password always gives the same response. Register is the exception, since it has to report a taken email (`409`).
- **Let the database settle races:** the unique email constraint decides simultaneous registrations, and the delete count decides which of two simultaneous resets with the same token wins.
- **Dependent data cascades:** deleting a user removes their tokens through `onDelete: Cascade` in the schema.

## Frontend

All paths are under `frontend/src/`.

| File | Role |
| --- | --- |
| `services/session.ts` | Holds the tokens and refreshes the access token |
| `services/api.ts` | Sends the access token; on a 401, refreshes once and retries |
| `services/auth.ts` | Login, register, logout and loading the current user |
| `context/AuthProvider.tsx`, `hooks/useAuth.ts` | Login state for components, restored from a saved session on startup |
| `components/ProtectedRoute.tsx`, `components/PublicOnlyRoute.tsx` | Route guards in `App.tsx` |
| `pages/LoginPage.tsx`, `RegisterPage.tsx`, `ForgotPasswordPage.tsx`, `ResetPasswordPage.tsx` | The auth forms. Registration sends the browser's time zone. The reset page reads the token from `?token=` and logs out any session in the browser after a reset |

- **Storage:** the access token is kept only in memory. The refresh token is in `localStorage` so users stay logged in across visits. A script injected into the page could read it, so httpOnly cookies would be safer, but they need backend changes.
- **Startup:** if a refresh token is stored, the app shows a loading screen while it loads `/users/me`. That request has no access token yet, so it gets a 401 and triggers a refresh.
- **Refresh:** concurrent requests that get a 401 share one refresh, and each request is retried at most once. If the backend rejects the refresh token, the session is cleared and the app returns to the login page. If the backend can't be reached, the tokens are kept.

## Known limitations

- No email provider yet: reset links are logged outside production, and nothing is sent in production.
- No rate limiting on these endpoints yet (task 4.5).
- An access token stays valid for up to 15 minutes after logout or a password reset.
- **Refresh token in `localStorage` (revisit before the beta; tracked in task 4.5).** Any script running on the page can read `localStorage`, so a cross-site scripting (XSS) bug would let an attacker steal the refresh token and stay logged in as the user for up to 30 days. The access token is safer because it lives only in memory and expires after 15 minutes.
  - *Why it was done this way:* the backend returns tokens in the JSON body, and keeping users logged in across visits needed somewhere to store the refresh token.
  - *The fix:* have the backend set the refresh token as an `httpOnly`, `Secure`, `SameSite` cookie scoped to `/api/auth`, and read it from there in `refresh` and `logout`. The frontend then stops storing it, and `services/session.ts` sends requests with credentials instead. Cookies bring cross-site request forgery (CSRF) into play, so `SameSite` (or a CSRF token, if the frontend and API end up on different sites) is part of the change.
  - *Until then:* React escapes rendered text by default, so avoid `dangerouslySetInnerHTML` and keep third-party scripts to a minimum.
