# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project status

WellTrack is a symptom and wellness tracker for people with chronic health conditions. The backend is scaffolded with only a health check endpoint. There is no Prisma schema or test runner yet, and `frontend/` is empty. Update this file as those land, including how to run a single test, migrations, and seeds.

## Commands

Run from `backend/` (there is no root `package.json`):

- `npm install`, then copy `.env.example` to `.env` and fill in the JWT secrets
- `npm run dev`: server with reload (transpile only, so it does not report type errors)
- `npm run typecheck`, `npm run lint`, `npm run format:check` (`npm run format` to fix)
- `npm run build`, then `npm start`

## Backend conventions

- `src/app.ts` builds the Express app without listening, so tests can import it; `src/index.ts` starts the server.
- Read configuration from `env` in `src/config/env.ts`, never from `process.env`. It validates with Zod and exits at startup if anything is invalid. Add new variables there and to `.env.example`.
- Mount routers on `apiRouter` in `src/routes/index.ts`. Errors are returned as `{ "error": message }` by `src/middleware/error.middleware.ts`; Express 5 forwards rejected async handlers to it, so no wrapper is needed.
- Prisma 6, ESLint 9, and TypeScript 5 are deliberate: Prisma 7 and ESLint 10 don't support the local Node 23, and typescript-eslint doesn't support TypeScript 7.

## Sources of truth

- `documents/Requirements.md`: data model, full API endpoint list, seed data, phased timeline, and out-of-scope items. Read it before adding a model, endpoint, or screen.
- `documents/Tasks.md`: phased task checklist, plus the intended folder structure for `backend/` and `frontend/`. Phases 1 and 2 are ticked, but as of 2026-12-21 only 1.1 has actually been done, so check the source before relying on a ticked item.
- `documents/wireframes/*.png`: mobile-width layouts for Dashboard, History, Trends, Settings, Log Mood, Log Symptom, and Manage Symptoms. There are none for auth, medication/habit logging, or managing habits/medications; follow the patterns of the existing ones. The wireframes are greyscale, so take colors from the requirements.

## Planned architecture

- `frontend/`: React + TypeScript + Tailwind CSS
- `backend/`: Node.js + Express REST API under `/api`, PostgreSQL through Prisma, JWT auth with refresh tokens, bcrypt password hashing
- Hosting is undecided (Vercel, Railway, or Render)

The domain splits into **definitions** (Symptom, Habit, Medication) and **logs** (SymptomLog, HabitLog, MedicationLog, plus MoodLog, which has no definition). Dashboard, History, Trends, and CSV export all combine the log types.

- Symptoms and habits with a null `user_id` are shared system defaults, seeded in the database. List endpoints return system and custom rows together; users can delete only their own. Medications always belong to a user.
- `Habit.tracking_type` (`boolean`, `numeric`, `duration`) determines which `HabitLog` column is used: `value_boolean`, `value_numeric`, or `value_duration` (minutes).
- `logged_at` is when the event happened and can be backfilled; `created_at` is when the row was inserted. Use `logged_at` for grouping, filtering, and trends, and index log tables on `(user_id, logged_at)`.
- Day boundaries ("today", streaks, history grouping, heatmap) follow the user's `timezone`, not UTC or the server's.

## Gaps in the requirements

Resolve these with the user when the work reaches them, and update `Requirements.md` with the decision:

- Users can hide system symptoms/habits, but `is_active` sits on the shared row, so toggling it would hide the item for everyone. Per-user visibility needs its own storage.
- `MedicationLog` has only an optional `taken_at` and no `logged_at`, so an entry with `taken = false` has no event date, and the `(user_id, logged_at)` index doesn't apply.
- The data model has no storage for refresh tokens or password reset tokens.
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
