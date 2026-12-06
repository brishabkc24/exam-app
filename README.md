# Exam

Exam practice for Nepal: IOE engineering entrance, CEE medical entrance, Loksewa
first paper and job interviews. One codebase gives a website, an installable web
app, and an Android app.

**Live: https://examnepal.onrender.com** (free hosting, so the first visit
after a quiet spell takes up to a minute to wake).

The app's name, "Exam", is set in `frontend/src/lib/brand.ts`,
`frontend/src/lib/hooks.tsx` (tab titles), `frontend/index.html`,
`frontend/public/manifest.webmanifest`, `frontend/capacitor.config.ts` and the
Android project's `strings.xml`. The Android app id is `app.exam.prep`.

## What works

- **No sign-up wall.** A new visitor is a guest from the first tap and can sign up
  later without losing anything. Logging in on a new phone brings the guest's work along.
- **Practice.** Ten questions at a time by subject or topic. New questions come
  first, then the ones answered wrong. The answer and an explanation show at once.
- **Mock tests.** A timed paper drawn fresh for each sitting, with the exam's own
  negative marking, an answer sheet, and mark-for-review. Answers save as you go;
  when the time is up the server marks whatever was saved.
- **Results.** Score, rank among all sittings, a table by section, and every
  question with the right answer and why.
- **Progress.** Day streak, the last fourteen days, each subject, every test sat.
- **Saved and mistakes.** Bookmark any question; wrong answers wait in a list
  until they come out right.
- **Interview cards.** A question, then a model answer, sorted so the ones you
  did not know come first.
- **Nepali and maths.** Questions in Devanagari, and formulas written as LaTeX
  between dollar signs and drawn by KaTeX.
- **Admin page** at `/admin`: the numbers, the question bank, add one question
  in a form or paste many as JSON.

## The question bank

26,533 questions ship in `backend/seed/questions/`:

| Exam | Questions |
| --- | --- |
| CEE Medical | 10,013 (zoology 1,660, botany 1,660, chemistry 2,662, physics 2,662, mental agility 1,369) |
| IOE Entrance | 10,061 (mathematics 3,100, physics 2,667, chemistry 2,664, English 1,630) |
| Loksewa | 2,545, all in Nepali (Nepal GK 904, constitution 540, world GK 549, IQ 552) |
| Job Interviews | 3,914 (245 HR cards, 720 CS cards, 2,949 aptitude questions) |

The mental agility questions include 359 "count the shapes" problems with line
drawings (see Drawings in `backend/seed/FORMAT.md`).

Physics and chemistry are shared: files named `cee+ioe.*.json` load into both
exams, because the two entrance exams share the NEB syllabus. Every file passes
`backend/tools/check_bank.py` and `frontend/scripts/check-formulas.mjs`, and
every calculated answer was checked by program when it was written. The format
and the checks are described in `backend/seed/FORMAT.md`. Add questions by
adding a file there, or through the admin page.

The first 4,156 questions were each read by hand. Every later batch was answered a
second time, blind, by a solver who had not seen the answers; each difference and
each doubtful fact was then settled by hand, and every drawing was recounted by
`backend/tools/check_figures.py`. Interview cards have no options to answer blind, so each
batch of cards was read by a second reviewer instead.

Exams, subjects and mock tests are listed in `backend/seed/catalog.json`, which
the server reads at every start. A mock test is hidden from students until each
of its subjects has enough questions; the admin overview shows what is short.
The full-length IOE (100 questions), CEE (200 questions) and Nayab Subba first
paper (50 questions) are all open.

The mock formats follow the exam bodies' published rules as of November 2026:
IOE's 2083 pattern (100 one-mark questions, 5% negative), MEC's CEE (200
questions, 0.25 negative) and PSC's first paper (two marks each, 20% negative).
IOE changed its pattern in 2083 and some sites still show the old 140-mark
paper, so check the current notice before a real launch.

## Run it on a laptop

The server (Python 3.13):

```
cd backend
python -m venv .venv
.venv\Scripts\python -m pip install -r requirements-dev.txt
.venv\Scripts\python -m uvicorn app.main:app --port 8030
```

The website (Node 22 or newer), in a second terminal:

```
cd frontend
npm install
npm run dev
```

Open http://127.0.0.1:5183. For the admin page, copy `backend/.env.example` to
`backend/.env` and set a password of twelve characters or more.

Tests and checks:

```
cd backend && .venv\Scripts\python -m pytest
cd frontend && npm run build
```

## Put it on the internet

`Dockerfile` builds one image that serves the website and the API from one
address, and `render.yaml` describes it for Render's free plan. It needs two
settings: `DATABASE_URL` (a Postgres address, since the free plan keeps no disk)
and `EXAMAPP_ADMIN_PASSWORD`.

The live site runs this way: a Render web service built from `render.yaml`,
with its data in a Neon Postgres database. Use Neon's pooled address (the host
name contains `-pooler`) for `DATABASE_URL`. `neon.ts` declares what the Neon
project provides (Postgres only); with the Neon CLI, `neon deploy` applies it
and writes the addresses to a local `.env.local`, which git ignores.

## The Android app

The app is the built website packed with Capacitor; the project is in
`frontend/android`. It needs the server's address, because the app carries its
own pages:

1. Copy `frontend/.env.app.example` to `frontend/.env.app` and set `VITE_API_URL`.
2. `npm run build:app` builds the site for the app and copies it into the Android project.
3. `npm run apk` builds `android/app/build/outputs/apk/debug/app-debug.apk`.

Step 3 needs JDK 21 and the Android SDK (platform 36). After re-creating the
Android project, `python scripts/android-icons.py` redraws its icons.

## How it is put together

```
backend/app
  server.py        builds the app: database, starter content, routes, website
  models.py        the tables (SQLite on a laptop, Postgres on a host)
  accounts.py      password hashing, session tokens, limits on guessing
  catalog.py       exams, subjects, tests and the checks every question must pass
  routes_auth.py   guests, sign-up, login
  routes_study.py  exams, practice sets, cards, saved questions, progress
  routes_tests.py  mock tests: drawing a paper, saving, marking, ranks
  routes_admin.py  the admin page's API
frontend/src
  lib/             the API client, session, formatting, option shuffling
  components/      the question block, the frame, loading and empty states
  pages/           one file per screen
  styles/          tokens.css (colours, type, spacing) and app.css
```

The right answers never leave the server while a test is running. Options are
shown in a shuffled order that stays the same when a test is reopened.

## Not built yet

- Password reset by email, and email verification.
- Offline practice (the installed app opens offline, but questions need a connection).
- Pictures in questions.
- A dark theme.
- Editing exams and mock tests from the admin page (they are edited in `catalog.json`).
- Database migrations: new tables are created at start, but a changed column needs a manual step.
