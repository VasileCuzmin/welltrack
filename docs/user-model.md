# The User Model and What Depends On It

`User` sits at the root of the data model: every other table belongs to a user, and most of the code is scoped to the logged-in user's ID. This page lists everything that uses it, directly or indirectly, and what to update when it changes.

## The chain at a glance

```
prisma/schema.prisma: model User
 ├─ 12 models with a userId foreign key (all onDelete: Cascade)
 │
 ├─ DIRECT: query the users table or import the User type
 │   ├─ src/services/auth.service.ts ──► controllers/auth.controller.ts ──► routes/auth.routes.ts
 │   ├─ src/services/user.service.ts ──► controllers/user.controller.ts ──► routes/user.routes.ts
 │   │     (also exports toUserDto/UserDto, used by auth.service)
 │   └─ src/middleware/auth.middleware.ts (requireAuth)
 │          ├─► routes/user.routes.ts
 │          └─► routes/symptom.routes.ts ──► symptom.controller ──► symptom.service
 │
 ├─ INDIRECT: the user's ID, passed along as userId
 │   ├─ src/utils/jwt.ts            (the access token's sub is the user ID)
 │   ├─ src/types/express.d.ts      (declares res.locals.userId)
 │   └─ prisma/defaults.ts          (userId null means a shared system row)
 │
 └─ HTTP contract: UserDto as JSON (auth responses and /users/me)
     └─ frontend/src/types/user.ts: User
         ├─ services/auth.ts ──► context/AuthProvider.tsx + auth-context.ts ──► hooks/useAuth.ts
         │       └─► UserMenu, HomePage (read user)
         │       └─► LoginPage, RegisterPage, ResetPasswordPage, ProtectedRoute, PublicOnlyRoute
         └─ test/fakeBackend.ts
```

## Database

Defined in `backend/prisma/schema.prisma`. `User` has `id`, `email` (unique, stored trimmed and lowercased), `passwordHash`, `displayName`, `timezone` (an IANA name, default `UTC`) and `createdAt`.

Twelve models point to it. Every relation uses `onDelete: Cascade`, so deleting a user removes everything they own.

| Model                                                | `userId`                | Notes                                                                |
| ---------------------------------------------------- | ----------------------- | -------------------------------------------------------------------- |
| `RefreshToken`, `PasswordResetToken`                 | Required                | Sessions and reset tokens                                            |
| `Symptom`, `Habit`                                   | Nullable                | `null` marks a shared system default, seeded by `prisma/defaults.ts` |
| `HiddenSymptom`, `HiddenHabit`                       | Part of the primary key | Hides a system row for one user without affecting anyone else        |
| `SymptomLog`, `MoodLog`, `MedicationLog`, `HabitLog` | Required                | Indexed on `(userId, loggedAt)`                                      |
| `Medication`                                         | Required                | Always belongs to a user                                             |

The day boundaries for "today", streaks and history follow `User.timezone`, not UTC.

## Backend

All paths are under `backend/`.

### Direct users

These files query the `users` table or import Prisma's `User` type.

| File                                | What it does with `User`                                                                                                                                        |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/services/auth.service.ts`      | Creates users (register), finds them by email (login, forgot password), updates `passwordHash` (reset password)                                                 |
| `src/services/user.service.ts`      | Defines `UserDto` and `toUserDto`, the only way a user leaves the backend; it leaves out `passwordHash`. Also `getProfile`, `updateProfile` and `deleteAccount` |
| `src/middleware/auth.middleware.ts` | `requireAuth` checks that the token's user still exists, so a deleted account is locked out immediately                                                         |

### Indirect users

| File                                                                                                       | How it depends on `User`                                         |
| ---------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| `src/controllers/auth.controller.ts`, `src/routes/auth.routes.ts`                                          | Call `auth.service` and return `UserDto`                         |
| `src/controllers/user.controller.ts`, `src/routes/user.routes.ts`                                          | `GET`, `PATCH` and `DELETE /api/users/me`, behind `requireAuth`  |
| `src/routes/symptom.routes.ts`, `src/controllers/symptom.controller.ts`, `src/services/symptom.service.ts` | Behind `requireAuth`; every query is scoped by `userId`          |
| `src/utils/jwt.ts`                                                                                         | Puts the user's ID in the access token's `sub` and reads it back |
| `src/types/express.d.ts`                                                                                   | Types `res.locals.userId`, which `requireAuth` sets for handlers |
| `src/services/email.service.ts`                                                                            | Receives `user.email` from `auth.service` for the reset link     |
| `prisma/defaults.ts`, `prisma/seed.ts`                                                                     | Seed system symptoms and habits with `userId: null`              |
| `src/routes/index.ts`, `src/app.ts`                                                                        | Mount the routers above                                          |

New resources follow the `symptom.service.ts` pattern: they take `userId` from `res.locals`, never from the request body, and scope every query by it.

### Tests

- `tests/helpers.ts`: `createUser`, `createAuthedUser`, and `resetDatabase`, which deletes all users
- `tests/database.test.ts`: the unique email constraint and the cascades
- `tests/auth.test.ts`, `tests/users.test.ts`, `tests/symptoms.test.ts`: endpoints that create, read or delete users

## Frontend

All paths are under `frontend/src/`. The frontend never sees the database model, only `UserDto` as JSON. `types/user.ts` mirrors it by hand, with `createdAt` as an ISO string rather than a `Date`, and also defines `AuthResponse` and `RegisterInput`.

| File                                                                                                                       | Uses                                                                                     |
| -------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `services/auth.ts`                                                                                                         | Returns `User` from `login`, `register` and `getCurrentUser` (`GET /users/me`)           |
| `context/auth-context.ts`, `context/AuthProvider.tsx`                                                                      | Hold `user` in state and restore it on startup; `main.tsx` wraps the app in the provider |
| `hooks/useAuth.ts`                                                                                                         | Gives components access to the context                                                   |
| `components/UserMenu.tsx`                                                                                                  | Reads `displayName` (initials and name) and `email`                                      |
| `pages/HomePage.tsx`                                                                                                       | Reads `displayName`                                                                      |
| `pages/LoginPage.tsx`, `RegisterPage.tsx`, `ResetPasswordPage.tsx`, `components/ProtectedRoute.tsx`, `PublicOnlyRoute.tsx` | Use only `login`, `register`, `logout` or `status`, not the user's fields                |
| `test/fakeBackend.ts`                                                                                                      | The `testUser` fixture                                                                   |

## Changing the model

To add a field that clients should see:

1. Add it to `backend/prisma/schema.prisma` and create a migration with `npm run db:migrate -- --name <name>`.
2. Add it to `UserDto` and `toUserDto` in `src/services/user.service.ts`.
3. If users can edit it, add it to the `PATCH /users/me` schema in `src/controllers/user.controller.ts`, and to `src/utils/schemas.ts` if registration shares the rule.
4. Update the response examples in [`docs/api.md`](api.md).
5. Update `frontend/src/types/user.ts` and `testUser` in `frontend/src/test/fakeBackend.ts`.

Renaming or removing a field fails loudly in the backend: once `prisma generate` runs, TypeScript flags every use. The compiler doesn't check the frontend type against the backend, so step 5 is the one that's easy to miss. A field that must never reach clients, like `passwordHash`, simply stays out of `toUserDto`.
