# WellTrack

A symptom and wellness tracker for people with chronic health conditions. Built with React, Express, and PostgreSQL.

The project is in early development. The backend currently has authentication, user profile, and symptom endpoints; in the frontend you can register, log in and reset a password, but the tracking screens aren't built yet. See [the task list](documents/Tasks.md) for progress.

## Quick start

You need Node.js 22 or later and Docker.

**1. Start the database.** From the repo root:

```sh
git clone https://github.com/VasileCuzmin/welltrack.git
cd welltrack
docker compose up -d --wait
```

This runs PostgreSQL 17 on `localhost:5432` with user, password, and database all `welltrack`. Data persists between restarts; `docker compose down -v` deletes it.

**2. Configure the backend.**

```sh
cd backend
npm install
cp .env.example .env          # PowerShell: Copy-Item .env.example .env
```

Then set `JWT_ACCESS_SECRET` in `.env` to the output of:

```sh
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

**3. Set up the tables and default data.**

```sh
npx prisma migrate deploy     # apply migrations
npm run db:seed               # add default symptoms and habits
npm run db:seed:demo          # optional: a demo account with 30 days of logs
```

**4. Run the dev server.**

```sh
npm run dev
```

It restarts on changes. Check it at http://localhost:3000/api/health, which should return `{"status":"ok"}`.

**5. Run the frontend.** In a second terminal, from the repo root:

```sh
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. The dev server forwards `/api` requests to the backend on port 3000, so start the backend first.

## Environment variables

Set these in `backend/.env`. The server won't start if a required one is missing or invalid.

| Variable | Required | Description |
| --- | --- | --- |
| `DATABASE_URL` | Yes | PostgreSQL connection string. The example value matches the Docker database |
| `JWT_ACCESS_SECRET` | Yes | Signs access tokens; at least 32 characters |
| `PORT` | No | Port the API listens on (default `3000`) |
| `APP_URL` | No | Where the frontend runs, for links in emails (default `http://localhost:5173`) |
| `NODE_ENV` | No | `development` (default), `test`, or `production` |
| `TEST_DATABASE_URL` | No | Database for `npm test`, **which wipes it** (default: `welltrack_test` on localhost). Set it in your shell; tests don't read it from `.env` |

The frontend needs no configuration in development. To point it at another API, set this in `frontend/.env.local`:

| Variable | Required | Description |
| --- | --- | --- |
| `VITE_API_URL` | No | Base URL of the backend API (default `/api`). Built into the app, so set it before `npm run build` |

Password reset emails aren't set up yet. Outside production, the reset link is printed in the backend's terminal instead; open it to choose a new password. In production nothing is sent.

## Scripts

Backend scripts, run from `backend/`:

| Script | What it does |
| --- | --- |
| `npm run dev` | Start the server and restart on changes |
| `npm run build` | Generate the Prisma client and compile to `dist/` |
| `npm start` | Run the compiled server |
| `npm test` | Run all tests (the database must be running) |
| `npm run typecheck` | Check types, including tests |
| `npm run lint` | Run ESLint |
| `npm run format` | Format files with Prettier |
| `npm run format:check` | Check formatting without changing files |
| `npm run db:migrate` | After editing `prisma/schema.prisma`: create a migration and apply it |
| `npm run db:seed` | Add any missing default symptoms and habits |
| `npm run db:seed:demo` | Create `demo@example.com` (password `welltrack-demo`) with 30 days of mood and symptom logs, replacing any earlier demo account. Refuses to run in production |

Frontend scripts, run from `frontend/`:

| Script | What it does |
| --- | --- |
| `npm run dev` | Start the dev server with hot reload on port 5173 |
| `npm run build` | Type-check and build to `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm test` | Run all tests once (`npm run test:watch` to rerun on changes) |
| `npm run typecheck` | Check types |
| `npm run lint` | Run Oxlint |
| `npm run format` | Format files with Prettier |
| `npm run format:check` | Check formatting without changing files |

## Documentation

- [API reference](docs/api.md)
- [How authentication works](docs/authentication.md)
- [The User model and what depends on it](docs/user-model.md)
- [Requirements](documents/Requirements.md)
