# LifeTrack

## 1. Project name and description

**LifeTrack** — *Less typing, more tracking.*

LifeTrack is a MERN web app (MongoDB, Express, React, Node.js) that puts a person's day on one page: habits, reminders, medicines with stock, and college attendance. Instead of typing a prescription in, the user uploads a photo or PDF. Google Gemini reads it, the user reviews and corrects every row, and only then are medicine reminders created.

## 2. The problem and who it is for

People keep their routine in too many places: a timetable photo, a prescription slip, a calendar app and their memory. As a result, classes get missed, tablets run out and habits lapse. Setting up a tracker by hand is tedious, so people give up.

LifeTrack is for **all ages**:

| User | What LifeTrack gives them |
|---|---|
| College student | Attendance against the 75% rule: how many classes they can still skip, and how many they must attend |
| Person on medication | Reminders at times worked out from their meal times, a stock count and a low-stock warning |
| Self-care or fitness user | Daily habit targets, one-tap logging, streaks, skincare and gym reminders |

One account can hold several profiles at once, for example Student and Medicine.

**AI prescription reading is for users aged 18 and over only.** Google's Gemini API terms require this. Registration asks a required Yes/No question, "Are you 18 or older?", and both answers are accepted. For users who answer No, the server refuses the AI endpoints with 403 and the client hides the upload page. Adding medicine reminders by hand stays available to everyone.

## 3. Features (built vs future scope)

### Built

- **Accounts and onboarding:** register, log in and log out. The session is an httpOnly cookie. During onboarding the user sets breakfast, lunch and dinner times and picks profiles. Each profile adds starter habits and reminders.
- **Habits:** daily targets, one-tap +1, Undo, corrections, a progress bar and streaks.
- **Reminders:** recurring or one-time, in categories.
  - Each occurrence can be marked Done or Skipped, with Undo.
  - Medicine reminders track stock and show a low-stock warning at 3 days or fewer.
  - Any reminder can be downloaded as an `.ics` calendar file with an alert.
- **Attendance (Student profile):**
  - A weekly timetable, holidays and exams.
  - Each class can be marked attended, absent or cancelled.
  - Attendance % per subject and overall, plus "can skip" and "must attend" figures.
  - A what-if planner.
- **Today dashboard:**
  - Today's habits, classes and reminders on one page.
  - Countdowns to exams and one-time reminders.
  - Up to three rule-based nudges: overdue reminder, low stock, attendance below the threshold plus a 3-point buffer, and habit behind pace.
  - One-tap actions with Undo.
- **Prescription reading (18+, Medicine profile):**
  - Upload a JPG, PNG or PDF of up to 5 MB.
  - Gemini reads it, and the times are worked out from the user's meal times.
  - A review screen is mandatory, and nothing is saved until the user confirms.
- **Demo seed script:** creates one demo account with three weeks of realistic data.

### Future scope (not built)

These are listed with the other limitations in [PRD section 14](docs/PRD.md#14-known-limitations).

- Browser notifications. The `.ics` calendar alert is used instead.
- F7, timetable from a photo.
- F8, weekly report with charts.
- Account deletion.
- Settings editing screens (meal times, profiles, threshold) and a theme switch. Dark mode follows the system setting.
- A rate limit on register.
- A desktop two-column layout on pages other than Today.

## 4. Technologies used

| Technology | Why |
|---|---|
| Node.js 22+ and JavaScript | One language on both sides; no build step for the server |
| Express 5 | A small, well-known web framework, and async errors reach the error handler without wrappers |
| MongoDB Atlas with Mongoose 9 | Schemas, validation and indexes in code; a free tier for the demo |
| React 19 with Vite | A fast development server, simple builds, and a proxy to the API in development |
| react-router-dom | Page routes and route guards (signed in, onboarded, profile, adult) |
| Plain CSS (variables and CSS modules) | Design tokens from DESIGN.md, with no UI framework |
| Rollup WebAssembly build (`@rollup/wasm-node` via npm `overrides`) | Windows Smart App Control blocked Rollup's native file. Rollup's official WebAssembly build needs no native file, so Vite builds without turning off a security control |
| jsonwebtoken and cookie-parser | A signed session token in an httpOnly cookie |
| bcryptjs | Password hashing in pure JavaScript, so there is no native file for Windows to block |
| express-validator | Declarative input rules on every endpoint |
| helmet | Safe HTTP security headers by default |
| express-rate-limit | Limits on login (per IP) and on prescription reading (per user) |
| multer (memory storage) | Receives the upload in memory only, so it never touches the disk |
| Gemini REST API via Node's built-in `fetch` | Sends the image or PDF straight to a vision model, with no OCR library and no SDK. Google's SDK call never settled on the Windows development machine, so it was replaced |
| luxon | Time-zone-aware dates on the server (the user's day, daylight saving) |
| ics | Builds the `.ics` calendar file with a recurrence rule and an alert |
| Jest, Supertest, mongodb-memory-server | Unit and HTTP tests against a real, private, in-memory MongoDB |
| ESLint and Prettier | One lint and format setup for both parts |

## 5. Architecture

```mermaid
flowchart LR
  B["Browser<br/>React + Vite"] -- "fetch /api<br/>(httpOnly cookie)" --> R["Express routes<br/>auth, validation, rate limits"]
  R --> C["Controllers<br/>(no rules, no models)"]
  C --> S["Services<br/>(business rules)"]
  S --> U["Utils<br/>(pure functions:<br/>streaks, attendance maths,<br/>recurrence, nudges, .ics)"]
  S --> M["Mongoose models"]
  M --> DB[("MongoDB Atlas")]
  S -- "file in memory only" --> G["Google Gemini<br/>REST API"]
```

Every request goes through the same layers: routes, then controllers, then services and utils, then models. Every JSON response has the shape `{ success, data, message }`. Errors are `AppError` objects that one central error handler turns into responses.

```
Life-Track/
├─ package.json        root scripts (install:all, dev:server, dev:client, test, lint, seed)
├─ docs/               PRD, DESIGN, ARCHITECTURE, DATABASE, API
├─ server/
│  ├─ src/
│  │  ├─ config/       environment check, database connection, profile presets
│  │  ├─ routes/       one file per resource
│  │  ├─ middleware/   auth, validation, rate limits, upload, age and profile guards, error handler
│  │  ├─ controllers/  read the request, call a service, send the response
│  │  ├─ services/     business rules, plus the Gemini client
│  │  ├─ utils/        pure functions with unit tests
│  │  ├─ models/       10 Mongoose models
│  │  └─ scripts/      seed.js
│  └─ tests/           unit/ and integration/
└─ client/
   └─ src/             api/, context/, hooks/, components/, pages/, styles/
```

For the full design, see [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). The models are in [docs/DATABASE.md](docs/DATABASE.md) and the UI is in [docs/DESIGN.md](docs/DESIGN.md).

## 6. Setup and installation

You need:

- **Node.js 22 or newer** (`node --version`).
- **A MongoDB Atlas database.** The free tier is enough. Create a database user and copy the connection string.
- **A Gemini API key** from Google AI Studio (https://aistudio.google.com). Use only sample or fake prescriptions while on the free tier.

All commands below are for Windows PowerShell, run from the project folder.

1. Install everything (root, server and client):

   ```powershell
   npm run install:all
   ```

2. Create the server's environment file from the example:

   ```powershell
   Copy-Item server\.env.example server\.env
   ```

3. Open `server\.env` and fill in every value:

   | Variable | What to put |
   |---|---|
   | `NODE_ENV` | `development` |
   | `PORT` | `5000` |
   | `MONGODB_URI` | Your Atlas connection string |
   | `JWT_SECRET` | At least 32 random characters |
   | `JWT_EXPIRES_IN` | For example `7d` |
   | `GEMINI_API_KEY` | Your key from Google AI Studio |
   | `GEMINI_MODEL` | A current Gemini vision model name, written bare (no spaces, quotes or `models/` prefix) |
   | `GEMINI_TIMEOUT_MS` | `20000` |
   | `MAX_UPLOAD_MB` | `5` |
   | `SEED_DEMO_PASSWORD` | A password of 8 to 72 characters for the demo account (only the seed script uses it) |

   The server refuses to start if a variable is missing or still holds a `replace-…` placeholder. The error names the variable, never its value. Never commit `server\.env`.

## 7. Running the app

Use two PowerShell windows, both in the project folder.

```powershell
npm run dev:server
```

```powershell
npm run dev:client
```

The server listens on port 5000. Open the address Vite prints (usually http://localhost:5173). Vite forwards `/api` to the server.

To load demo data, run this once the server's `.env` is filled in:

```powershell
npm run seed
```

Then log in as **demo@lifetrack.test** with the `SEED_DEMO_PASSWORD` you set in `server\.env`.

The script deletes and recreates only that demo account and its data, and refuses to run when `NODE_ENV` is `production`. The demo account holds:

- All four profiles.
- Three weeks of habits and attendance: Maths above 75%, Physics below 75%.
- Upcoming exams.
- A Paracetamol reminder with low stock.
- A one-time dentist reminder.

## 8. Screenshots

| Login | Today | Habits |
|---|---|---|
| ![Login page](docs/screenshots/login.png) | ![Today dashboard](docs/screenshots/today.png) | ![Habits page](docs/screenshots/habits.png) |

| Reminders | Attendance | Prescription upload |
|---|---|---|
| ![Reminders page](docs/screenshots/reminders.png) | ![Attendance page](docs/screenshots/attendance.png) | ![Prescription upload and review](docs/screenshots/upload.png) |

![Today on a phone](docs/screenshots/mobile.png)

Screenshots of every main screen are shown above. A live walkthrough can be given in the interview.

## 9. API overview

Every path starts with `/api`. Every endpoint except register, login, logout and health needs the session cookie.

| Area | Endpoints |
|---|---|
| Health | `GET /health` |
| Auth | `POST /auth/register`, `POST /auth/login` (rate-limited), `POST /auth/logout`, `GET /auth/me` |
| User | `PUT /users/me/onboarding`, `PATCH /users/me` |
| Habits | `GET`, `POST /habits`; `PATCH`, `DELETE /habits/:id`; `POST /habits/:id/logs`; `PUT /habits/:id/logs/:date` |
| Reminders | `GET`, `POST /reminders`; `GET /reminders/occurrences`; `GET`, `PATCH`, `DELETE /reminders/:id`; `PUT /reminders/:id/events`; `GET /reminders/:id/ics` |
| Attendance (Student) | CRUD for `/subjects`, `/timetable`, `/holidays` and `/exams`; `GET /attendance/today`, `PUT /attendance/mark`, `GET /attendance/stats`, `GET /attendance/simulate` |
| Medical (18+, Medicine) | `POST /medical/extract` (5 per hour), `GET /medical/suggest-times`, `POST /medical/confirm` |
| Dashboard | `GET /dashboard/today` |

Request bodies, validation rules, responses and error codes are in [docs/API.md](docs/API.md).

## 10. Testing

```powershell
npm test
```

```powershell
npm run lint
```

**Current result:** 27 test suites and 555 tests, all passing. Lint reports no problems.

**What is covered** (server only; the client has no automated tests):

- **Unit tests (13 suites)** cover the pure utils and small modules:
  - attendance maths (`canSkip`, `mustAttend`, simulate, holidays and cancelled classes, with hand-worked cases)
  - streaks across gaps and time zones
  - dates and time zones
  - recurrence, including a daylight-saving case
  - meal-time conversion
  - stock and days left
  - nudges
  - `.ics` content
  - file type detection from bytes
  - the reminder model
  - the environment check
  - credential hiding in logs
  - the Gemini client, with `fetch` stubbed
- **Integration tests (14 suites)** send HTTP requests with Supertest against mongodb-memory-server:
  - register, login and logout, including the age question
  - onboarding
  - habits, reminders and attendance
  - the dashboard
  - prescription reading with a stubbed Gemini: timeouts, empty answers, oversize and wrong-type files, and proof that extract writes nothing to any collection
  - the 18+ guard and the login rate limit
  - the error handler and health
  - the seed script
  - **ownership**: two users cannot read or change each other's data on any resource; another user's document returns 404

**Manual browser checks done** (recorded in `CODE0_LOG.md`):

- **Auth:** registering, onboarding, logging out and in, and the 18+ and duplicate-email errors. Registering with Yes and with No, and checking that only adults reach the upload page.
- **Habits:** adding, logging, Undo, correcting and deleting a habit.
- **Reminders:** a medicine reminder, the stock change on Done and Undo, the low-stock badge, and importing the `.ics` file into a calendar.
- **Attendance:** subjects, timetable, marking with Undo, the percentage change, and the what-if planner.
- **Prescription reading:** uploading a fake typed prescription, checking the suggested times, editing a row, and confirming.
- **Today page:** habit +1 and Undo, class marking, reminder Done, and the low-stock nudge.

## 11. Known limitations

This list follows [PRD section 14](docs/PRD.md#14-known-limitations), which is the single source.

- **Notifications only via `.ics`.** Browser notifications are not built. The user adds a reminder to their calendar, and the calendar app gives the alert.
- **One-time reminders use the browser's time zone.** The time zone saved on the account is not used for them; recurring reminders do use it.
- **Password length.** Passwords are limited to 72 characters, but bcrypt reads only the first 72 bytes, so characters past the 72nd byte of a password with multi-byte (non-English) characters are ignored.
- **`JWT_EXPIRES_IN` format is not checked** at startup, only that it is set. A wrong value shows up as an error at register or login.
- **No rate limit on register.** Only login and prescription reading are limited.
- **Age is self-declared** and not verified. Parental consent for users under 18 is not implemented.
- **Handwritten prescriptions may be misread.** That is why the review screen is mandatory. This is not medical advice: the app does not check doses, interactions or allergies.
- **Gemini free tier:** Google may use submitted content to improve its products, and human reviewers may read it. Use only sample or fake prescriptions.
- **Single-column layout on desktop**, except on the Today page.
- **Not built:**
  - F7 (timetable from a photo) and F8 (weekly report).
  - Account deletion.
  - Settings editing and the theme switch. The Settings page shows only the account card, although onboarding says meal times and profiles can be changed there.
  - Subject colours.
- **Other limitations:**
  - Attendance assumes a fixed weekly timetable.
  - "Can skip" and "must attend" use the classes held so far.
  - AI reading needs the internet and is subject to free-tier limits.
  - There is one time zone per user and no offline use.

## 12. AI development experience with Code0

I built LifeTrack with **Code0** as my AI coding assistant, and kept a log of each step in [CODE0_LOG.md](CODE0_LOG.md).

- **Planning.**
  - Code0 drafted `docs/PRD.md`. I read every section and found that it stored all dates in UTC. That would have put a 1 AM IST habit log on the previous day, so I changed date-only values to `YYYY-MM-DD` strings in the user's time zone.
  - Code0 then wrote `docs/DESIGN.md`, with a script that checked 53 of 53 colour pairs against WCAG contrast.
  - Next it wrote `ARCHITECTURE.md`, `DATABASE.md` and `API.md`, and asked a second agent (PR Reviewer) to cross-check them.
  - It added `AGENTS.md`, the rules every later task follows: layers, the response shape, validation, security, testing, and PowerShell-only commands.
- **Skeleton.** Code0 built the Express 5 server, the React and Vite client, the design tokens and the navigation shell, with tests. It refused to bypass Windows Smart App Control. I chose Rollup's WebAssembly build instead.
- **Auth.** A Test Writer agent wrote tests from `API.md` before the code existed. PR and Security Reviewer agents then read the result.
- **Debugging.** Code0 found why the health check said "Not reachable" while the server was up: Express answered with a 304 and an empty body.
- **Security upgrade.** Code0 upgraded Mongoose 8 to 9 to remove two critical advisories in the MongoDB driver, then fixed the Jest failure the upgrade caused.

Code0 also built habits, reminders, attendance and prescription reading in the same way.

**An honest note:** later work was done with **Claude** after I reached Code0's daily tool-call limit. That work was:

- the Today dashboard;
- the demo seed script;
- the Gemini fix: replacing the SDK with `fetch`, a development-only error log, and a startup check on `GEMINI_MODEL`.

Claude followed the same `AGENTS.md` rules, and I checked its work the same way: by reading the diff, running the tests and trying it in the browser.

## 13. Five specific Code0 tasks

**1. PRD creation (log entry 1)**

- **What Code0 did:** wrote the full PRD (user stories, requirements, states and success criteria) and listed five decisions for my approval.
- **What I verified:** I read every section. It stored all dates in UTC, which would move a 1 AM IST habit log to the previous day and break streaks and attendance.
- **Outcome:** date-only values are now `YYYY-MM-DD` strings in the user's time zone, and exact moments are in UTC. I also removed semester dates to cut scope. PRD v1.2 was approved.

**2. Project skeleton and a Windows block (log entry 6)**

- **What Code0 did:** built the Express 5 server, the React and Vite client, the design tokens and the navigation shell, with 14 tests. When Windows Smart App Control blocked Rollup's native file, it refused to bypass the control. Its security review caught three problems: the database password could appear in start-up logs, placeholders were accepted as real secrets, and some request errors logged user input.
- **What I verified:** I chose Rollup's official WebAssembly build rather than turning off Smart App Control, which cannot be turned back on without resetting Windows.
- **Outcome:** a working, tested skeleton. The three security issues were fixed with tests, and `AGENTS.md` was added.

**3. Debugging the "Not reachable" health check (log entry 8)**

- **What Code0 did:** found the cause. Express adds an ETag and answers a repeat request with "304 Not Modified" and an empty body, and the fetch wrapper treated that as a failure. Code0 added a `noStore` middleware, switched off ETags and made the client ask with `cache: 'no-store'`. A new test showed that switching off ETags alone was not enough.
- **What I verified:** I narrowed the problem to the link between client and server first. After the fix, a hard refresh showed "Connected", the server logged 200 and the new test passed.
- **Outcome:** fixed. The browser check was mine, because Code0 could not run a browser on my machine.

**4. Authentication with tests written first (log entry 9)**

- **What Code0 did:** built register, login, logout, httpOnly cookie sessions, onboarding with presets and route guards, with 108 tests. A Test Writer agent drafted the tests from `API.md` before the code existed.
- **What I verified:** I registered, onboarded, logged out and in, and checked the 18+ and duplicate-email errors in the browser.
- **Outcome:** the tests caught four bugs:
  - the Reminder model rejected every non-medicine reminder;
  - a partial settings save reset meal times;
  - presets could be created twice on a retry;
  - onboarding got stuck after a 409.

  I chose bcryptjs over bcrypt so that Windows would not block a native file.

**5. Security upgrade: Mongoose 8 to 9 (log entry 10)**

- **What Code0 did:** upgraded to Mongoose 9.13.6 to remove two critical advisories in the MongoDB driver, and confirmed the models and services needed no changes. After the upgrade, 84 of 108 tests failed, because the new driver loads Node's `os` module in a way Jest rejects. Code0 fixed this with the driver's official `runtimeAdapters` option in the test helper only.
- **What I verified:** I merged the work into main myself, re-ran the tests locally (108 of 108 passed) and checked login against Atlas.
- **Outcome:** the production audit reports 0 vulnerabilities, and the app needed no code changes.

## 14. Security and privacy

- **Session cookie:** the session is a signed JWT in an **httpOnly cookie**, so page scripts cannot read it. Passwords are stored only as bcrypt hashes and never returned or logged.
- **Every database query is filtered by the signed-in user.** The user id comes only from the session, never from the body, query or path. Another user's document returns 404, and the ownership tests check this on every resource.
- **The uploaded file is never stored.** Multer keeps it in memory for one request. It is sent to Gemini and then released, and it is never written to disk, the database or a log. A test checks that extract writes nothing to any collection, and the review screen says the file was deleted.
- **The Gemini key is server-side only.** The browser never calls Gemini, and the key travels only in a request header from the server.
- **Secrets live only in `server/.env`**, which git ignores. The server refuses to start with missing or placeholder values and never prints them.
- **Input checks:** every endpoint validates its input with express-validator. Gemini's answer is treated as untrusted input and checked row by row.
- **Production `npm audit` reports 0 vulnerabilities** for both the server and the client (`npm audit --omit=dev`).
- **The AI feature is age-gated.** Prescription reading is for adults only: the server returns 403 and the client hides the page for users who answered No to the 18+ question.
- **Rate limits:** login is limited to 10 requests per 15 minutes per IP, and prescription reading to 5 per hour per user.
