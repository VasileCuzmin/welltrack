# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project status

WellTrack is a symptom and wellness tracker for people with chronic health conditions. The backend has the database schema and seeds, a health check, authentication, user profile, and symptom endpoints. `frontend/` is a Vite + React app with the theme, API client, login state and routing set up; login, registration and password reset pages work, and logged-in pages share a layout with navigation; the dashboard shows a "Your Stats" card; History, Trends and Settings are placeholders.

## Commands

Backend, run from `backend/` (there is no root `package.json`):

- `npm install`, then copy `.env.example` to `.env` and fill in `JWT_ACCESS_SECRET`
- `docker compose up -d --wait` (from the repo root): PostgreSQL on localhost:5432
- `npm run db:migrate -- --name <name>`: create and apply a migration after changing `prisma/schema.prisma`; `npm run db:seed`: add missing system defaults; `npm run db:seed:demo`: recreate a demo account (`demo@example.com` / `welltrack-demo`) with 30 days of mood and symptom logs
- `npm test`; one file: `npm test -- tests/health.test.ts`; by test name: `npm test -- -t "pattern"`
- `npm run dev`: server with reload (transpile only, so it does not report type errors)
- `npm run typecheck`, `npm run lint`, `npm run format:check` (`npm run format` to fix)
- `npm run build`, then `npm start`

Frontend, run from `frontend/`:

- `npm run dev`: Vite on http://localhost:5173; proxies `/api` to the backend on port 3000
- `npm test` (Vitest, once; `npm run test:watch` to watch); one file: `npm test -- src/services/api.test.ts`; by name: `npm test -- -t "pattern"`
- `npm run typecheck`, `npm run lint` (Oxlint), `npm run format:check`, `npm run build`
- npm 10.9 crashes ("reading 'edgesOut'") when resolving Vitest's dependencies. Install from the lockfile normally, but to add or upgrade frontend packages use `npx npm@11 install <pkg>`.

## Backend conventions

- `src/app.ts` builds the Express app without listening, so tests can import it; `src/index.ts` starts the server.
- Tests need PostgreSQL running. They use a separate `welltrack_test` database, created and migrated automatically, and wipe its tables. ts-jest does not type-check, so also run `npm run typecheck`.
- Read configuration from `env` in `src/config/env.ts`, never from `process.env`. It validates with Zod and exits at startup if anything is invalid. Add new variables there and to `.env.example`.
- Mount routers on `apiRouter` in `src/routes/index.ts`. Put routes that need a user behind `requireAuth`, which sets `res.locals.userId`. Parse input with `validate(schema, input)`. Throw `AppError` for client errors; `src/middleware/error.middleware.ts` returns them as `{ "error": message, "details"?: [...] }`. Express 5 forwards rejected async handlers to it, so no wrapper is needed.
- `src/services/symptom.service.ts` is the pattern for resources: scope every query by `userId`, return 404 for other users' rows, 403 for forbidden changes to system rows, and map rows to camelCase DTOs with a per-user `isActive` and `isSystem`.
- `GET /api/users/me/stats` (`src/services/stats.service.ts`) does its date math in PostgreSQL with `AT TIME ZONE`, so days follow the user's timezone; reuse that approach for other per-day aggregation.
- `docs/authentication.md` explains how the auth files connect; update it when auth changes. Access tokens are 15-minute JWTs. Refresh tokens (30 days, not rotated on use) and password reset tokens (1 hour, single use) are random strings from `src/utils/token.ts`, not JWTs. Resetting a password revokes all refresh tokens.
- No email provider is chosen; `src/services/email.service.ts` logs the reset link (built from `APP_URL`) outside production and sends nothing in production.
- Emails are trimmed and lowercased before storage and lookup, and can't be changed after registration. Shared Zod field schemas (display name, timezone) live in `src/utils/schemas.ts`.
- Deleting an account requires the current password; a wrong one returns 403, because the frontend will treat any 401 as an expired token.
- Test files run one at a time because they share a database; use `resetDatabase` and `createAuthedUser` from `tests/helpers.ts`.
- Prisma 6, ESLint 9, and TypeScript 5 are deliberate: Prisma 7 and ESLint 10 don't support the local Node 23, and typescript-eslint doesn't support TypeScript 7.

## Frontend conventions

- Folders follow `documents/Tasks.md`: `components`, `pages`, `hooks`, `services`, `context`, `types`. Tests sit next to the file they test as `*.test.ts(x)`.
- Call the backend only through `api` in `src/services/api.ts`. It sends the access token, and on a 401 refreshes it once and retries. Every failure rejects with `ApiError` (`status`, `message` safe to show, field `details`; status 0 means no response). Pass `{ skipAuthRefresh: true }` for requests whose 401 means wrong credentials.
- Tokens are managed only by `src/services/session.ts`: the access token is kept in memory, the refresh token in `localStorage`. Refreshes are shared between concurrent requests; a rejected refresh clears the session, a network failure keeps it.
- Read login state with `useAuth()` (`status`: `loading` | `authenticated` | `unauthenticated`). Put pages for logged-in users under `ProtectedRoute` in `src/App.tsx`, and login-type pages under `PublicOnlyRoute`.
- Logged-in pages go inside the `AppLayout` route in `src/App.tsx`. It renders the header (title from `src/components/navItems.ts`, which also sets `document.title`), a sidebar from `md` up and a bottom tab bar below it, plus the account menu. The tabs follow the wireframes (Home, History, Trends, Settings); there is no Log tab, because logging starts from the dashboard. Pages inside the layout shouldn't render their own `h1`.
- Data that a page loads goes through a service in `src/services/` and a hook in `src/hooks/` returning a `loading` | `success` | `error` state with `retry` (see `useUserStats`). Show a skeleton while loading, and on error a message with a "Try again" button; show `ApiError.message` only for status 0 (no connection), since server messages like "Internal server error" aren't meant for users. Number, plural and date formatting helpers are in `src/utils/format.ts`; YYYY-MM-DD days from the backend are already in the user's time zone, so format them as UTC.
- Forms use react-hook-form with `zodResolver` and `mode: 'onTouched'`, built from `TextField`, `SubmitButton` (loading state) and `FormAlert`. Field rules shared with the backend (email, new password) are in `src/utils/validation.ts`. On failure, `applyApiError` puts server field errors on the matching fields and returns any other message for a `FormAlert`.
- Tests for anything that calls the API use `fakeBackend()` from `src/test/fakeBackend.ts`; reset with `clearSession()` and `localStorage.clear()` in `beforeEach`. `backend.hold(route)` pauses a request to test loading states; `backend.unreachable` and `backend.broken` make a route fail with a network error or a 500. Render whole pages with `renderApp(path)` from `src/test/renderApp.tsx`.
- Use the theme colors from `src/index.css` (`teal-*`, `sage-*`); the stock Tailwind teal is replaced by the softer one.
- Uses `react-router` v8, which replaces `react-router-dom`. TypeScript 7, Vite 8, Vitest 5 with happy-dom (jsdom doesn't support Node 23).

## Sources of truth

- `documents/Requirements.md`: data model, full API endpoint list, seed data, phased timeline, and out-of-scope items. Read it before adding a model, endpoint, or screen.
- `documents/Tasks.md`: phased task checklist, plus the intended folder structure for `backend/` and `frontend/`. Tick items as they are completed.
- `documents/wireframes/*.png`: mobile-width layouts for Dashboard, History, Trends, Settings, Log Mood, Log Symptom, and Manage Symptoms. There are none for auth, medication/habit logging, or managing habits/medications; follow the patterns of the existing ones. The wireframes are greyscale, so take colors from the requirements.

## Planned architecture

- `frontend/`: React + TypeScript + Tailwind CSS
- `backend/`: Node.js + Express REST API under `/api`, PostgreSQL through Prisma, JWT auth with refresh tokens, bcrypt password hashing
- Hosting is undecided (Vercel, Railway, or Render)

The domain splits into **definitions** (Symptom, Habit, Medication) and **logs** (SymptomLog, HabitLog, MedicationLog, plus MoodLog, which has no definition). Dashboard, History, Trends, and CSV export all combine the log types.

- Symptoms and habits with a null `user_id` are shared system defaults, seeded in the database. List endpoints return system and custom rows together; users can delete only their own. Medications always belong to a user.
- Hiding a system symptom/habit adds a `HiddenSymptom`/`HiddenHabit` row for that user. Never change `is_active` on a system row, since that affects everyone; `is_active` is for the user's own rows.
- Deleting a symptom, habit, or medication cascades to its logs, and deleting a user cascades to everything they own.
- Refresh and password reset tokens are stored only as hashes.
- `Habit.tracking_type` (`boolean`, `numeric`, `duration`) determines which `HabitLog` column is used: `value_boolean`, `value_numeric`, or `value_duration` (minutes).
- `logged_at` is when the event happened and can be backfilled; `created_at` is when the row was inserted. Use `logged_at` for grouping, filtering, and trends, and index log tables on `(user_id, logged_at)`.
- Day boundaries ("today", streaks, history grouping, heatmap) follow the user's `timezone`, not UTC or the server's.

## Gaps in the requirements

Resolve these with the user when the work reaches them, and update `Requirements.md` with the decision:

- The requirements call for line charts of symptom severity; the Trends wireframe shows bars.

## UI constraints

- Users may have brain fog or fatigue: keep logging quick, with large tap targets and few required fields.
- Keep the look calming and non-clinical, using soft teal and sage rather than harsh blues.

## Git workflow
1. Create a new branch named feature/<task-number>-<brief-description> before starting work
2. Make atomic commits with conventional commit messages:
    - feat: for new features
    - fix: for bug fixes
    - docs: for documentation
    - test: for tests
    - refactor: for refactoring
3. After completing a task, create a pull request with:
    - A descriptive title matching the task
    - A summary of changes made
    - Any testing notes or considerations
4. Update the task checkbox in TASKS.md to mark it complete

## Testing Requirments
Before marking any task as complete:

    1. Write unit tests for new functionality
    2. Run the full test suite with: npm test
    3. If tests fail:
        - Analyze the failure output
        - Fix the code (no the tests, unless tests are incorrect)
        - Re-run tests until all pass

    4. For API endpoints, include integration tests that verify:
        - Success responses with valid input
        - Authentication requirements
        - Edge cases

## Test Commands
- Backend tests: cd backend && npm test
- Frontend tests: cd frontend && npm test
- Run specific test file: npm test -- path/to/test.ts
- Run test matching pattern: npm test -- --grep "pattern"


## Documentation Requirements

### README.md
Keep updated with:
- Quick start instructions (clone, install, run)
- Environment variables table with descriptions
- Available npm scripts and what they do

Update README when:
- Adding new features or endpoints
- Changing environment variables
- Adding new npm scripts or dependencies

### Code Comments
Add comments when:
- The "why" isn't obvious from the code
- There's a non-obvious edge case being handled
- You're working around a bug or limitation
- The function has complex parameters or return values

Don't add comments when:
- The code is self-explanatory
- You'd just be restating what the code does

For exported functions, use JSDoc format:
/**
 * Creates a new symptom log for the authenticated user.
 * @param userId - The ID of the user creating the log
 * @param data - The symptom log data
 * @returns The created symptom log with ID
 * @throws AppError 404 if symptom doesn't exist
 */


 ### API Documentation
Maintain a simple API reference in /docs/api.md with:
- Endpoint URL and method
- Brief description
- Whether auth is required
- Request body example (if applicable)
- Success response example

Format example:
### Create Symptom Log
POST /api/symptom-logs (requires auth)

Request:
{
  "symptomId": "uuid",
  "severity": 7,
  "notes": "Started after lunch"
}

Response: 201 Created
{
  "id": "uuid",
  "symptomId": "uuid",
  "severity": 7,
  ...
}

## Security requirtments
- NEVER hardcode credentials - always use environment varaibles
- Use .env.example for templates, never commit .env files
- Sanitize all user inputs before database queries
- Use parametrized queries - never string concatenation for SQL
- Log errors without exposing sensitive data