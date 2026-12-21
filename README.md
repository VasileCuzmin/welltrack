# WellTrack

A symptom and wellness tracker for people with chronic health conditions. Built with React, Express, and PostgreSQL.

The project is in early development. The backend currently has a health check and symptom endpoints; registration, login, and the frontend aren't built yet. See [the task list](documents/Tasks.md) for progress.

## Quick start

You need Node.js (22 LTS or later) and Docker.

```sh
git clone https://github.com/VasileCuzmin/welltrack.git
cd welltrack
docker compose up -d --wait      # PostgreSQL on localhost:5432

cd backend
npm install
cp .env.example .env             # then fill in the two JWT secrets
npx prisma migrate dev           # create the tables
npm run db:seed                  # add default symptoms and habits
npm run dev                      # http://localhost:3000/api/health
```

Generate each JWT secret with:

```sh
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

## Environment variables

Set these in `backend/.env`. The server won't start if a required one is missing or invalid.

| Variable | Required | Description |
| --- | --- | --- |
| `NODE_ENV` | No | `development` (default), `test`, or `production` |
| `PORT` | No | Port the API listens on (default `3000`) |
| `DATABASE_URL` | Yes | PostgreSQL connection string |
| `JWT_ACCESS_SECRET` | Yes | Signs access tokens; at least 32 characters |
| `JWT_REFRESH_SECRET` | Yes | Reserved for refresh tokens; at least 32 characters and different from the access secret |
| `TEST_DATABASE_URL` | No | Database for `npm test`, **which wipes it** (default: `welltrack_test` on localhost). Set it in your shell; tests don't read it from `.env` |

## Scripts

Run these from `backend/`.

| Script | What it does |
| --- | --- |
| `npm run dev` | Start the server and restart on changes |
| `npm run build` | Generate the Prisma client and compile to `dist/` |
| `npm start` | Run the compiled server |
| `npm test` | Run all tests (PostgreSQL must be running) |
| `npm run typecheck` | Check types, including tests |
| `npm run lint` | Run ESLint |
| `npm run format` | Format files with Prettier |
| `npm run format:check` | Check formatting without changing files |
| `npm run db:migrate` | Create and apply migrations after schema changes |
| `npm run db:seed` | Add any missing default symptoms and habits |

## Documentation

- [API reference](docs/api.md)
- [Requirements](documents/Requirements.md)
