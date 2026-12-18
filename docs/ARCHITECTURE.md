# LifeTrack: Architecture

How the system is put together. Product rules: [PRD.md](PRD.md). Look and UX: [DESIGN.md](DESIGN.md). Collections: [DATABASE.md](DATABASE.md). Endpoints: [API.md](API.md).

**Shape in one line:** a React single-page app talks JSON to one Express server, which owns all rules, talks to MongoDB Atlas, and is the only thing that ever calls Google Gemini.

```mermaid
flowchart LR
    B["Browser: React app"] -- "/api, cookie" --> E["Express server"]
    E --> M[("MongoDB Atlas")]
    E -- "prescription file, 20 s limit" --> G["Google Gemini API"]
```

## 1. Tech Stack

| Part | Choice | Why |
|---|---|---|
| Language | JavaScript, Node.js 22 or newer (use a release still in long-term support) | One language on both sides; no build step for the server; fits 72 hours |
| Frontend | React with Vite (and its official React plugin, @vitejs/plugin-react), react-router-dom | Fast dev server, simple routing, proxy to the API in development |
| Dev tooling | ESLint, Prettier (root package, development only) | One lint and format setup for both parts |
| Build on Windows | @rollup/wasm-node, through an npm `overrides` entry in the client package | Vite bundles with Rollup, whose native file is blocked by Windows Application Control on the development machine. This is Rollup's official WebAssembly build: it loads no native file, at the cost of slower builds |
| Styling | Plain CSS: variables + CSS modules | Required by DESIGN.md; no UI framework to learn or fight |
| Charts | recharts (not installed) | Only for the should-have weekly report; added if F8 is built. F8 is not built |
| Backend | Express 5, one server | Smallest thing that does the job; async errors reach the error handler without wrappers |
| Database | MongoDB Atlas with Mongoose 9 | Schema validation and indexes in code; free tier for the demo |
| Validation | express-validator | Declarative rules per route on the server |
| Auth | jsonwebtoken, bcryptjs, cookie-parser | JWT in an httpOnly cookie; hashed passwords. bcryptjs is the bcrypt algorithm written in plain JavaScript with the same API as the `bcrypt` package. It is used because `bcrypt` ships a native `.node` file, which Windows Application Control blocks on the development machine. The hashes are standard bcrypt hashes |
| Security | helmet, express-rate-limit | Standard headers; limits on login and upload |
| Upload | multer, memory storage | The file never touches disk |
| AI | Gemini's REST API, called with Node's built-in `fetch` (no SDK) | Sends the image or PDF straight to a vision model; no OCR library. Google's Gen AI SDK was dropped: on the Windows development machine its call never settled, so every reading timed out |
| Calendar | ics | Generates the .ics file |
| Time zones | luxon (server only) | Correct "today" and local-time-to-UTC conversion, including daylight-saving changes |
| Tests | Jest, Supertest, mongodb-memory-server | Real HTTP and real queries without a network or a shared database |

Deliberately not used: TypeScript, a state-management library, an HTTP client library (the browser's `fetch` is enough), a job queue, a cache, containers, a separate OCR step. Node's built-in `--env-file` and `--watch` replace dotenv and nodemon.

## 2. Backend Architecture

One Express app, layered as routes → controllers → services and utils → models. A request only moves downward.

| Layer | Does | Must not |
|---|---|---|
| **Routes** | Map a method and path to middleware (auth, rate limit, upload, validation) and a controller | Contain logic |
| **Controllers** | Read validated input and the signed-in user, call one service, send the response | Touch models or contain rules |
| **Services** | All business rules and all database access for one area; call utils | Know about `req` or `res` |
| **Utils** | Pure functions: dates, recurrence, attendance maths, streaks, meal-time conversion, .ics building, file-type check | Touch the database or the network |
| **Models** | Mongoose schemas, validation, indexes | Contain business rules |

The rules that are easy to get wrong live in utils as pure functions so they can be unit-tested without a database.

**Middleware order:** helmet → JSON body parser (100 kB limit) → cookie parser → request log → no-store (on `/api` only) → routes → not-found handler → error handler.

**No caching of API responses.** ETags are switched off for the app, and the no-store middleware removes `If-None-Match` and `If-Modified-Since` from the request and sets `Cache-Control: no-store`. Without this Express answers a repeat request with an empty `304 Not Modified`, which the client cannot read as `{ success, data, message }`; it also keeps health data out of browser and proxy caches.

**Derived values are computed on read, never stored:** streaks, attendance figures, reminder occurrences and their "missed" state, current medicine stock. This is what keeps edits and Undo from leaving inconsistent numbers (PRD section 5, Reliability).

**Time handling.** The server works out "today" from the user's saved time zone, never from the server clock's zone or from the browser. Date-only values are `"YYYY-MM-DD"` strings; exact moments are UTC dates. A recurring occurrence's moment is its local date and time of day converted to UTC.

## 3. Frontend Architecture

- **Pages** match DESIGN.md section 12, one route each: Register, Login, Onboarding, Today, Habits, Reminders, Attendance, Upload Prescription, Settings. Weekly Report is not built (future scope).
- **Route guards:** not signed in → Login; signed in but onboarding not completed → Onboarding; Attendance only with the Student profile; Upload Prescription only with the Medicine profile.
- **Components** are the DESIGN.md section 6 set, each a folder with one component file and one CSS module. Pages compose them and hold no styling of their own beyond layout.
- **State:** server data is fetched per page and kept in that page's state. Only two things are global, each in a React context: the signed-in user and the toast. No state library.
- **API client:** one small wrapper around `fetch` that sends the cookie, unwraps `{ success, data, message }`, throws a typed error on failure, and sends the user to Login on 401. One file per resource on top of it.
- **One-tap actions** update the screen first, then call the API; on failure they revert and show an error toast (DESIGN.md section 9).
- **Notifications:** not built (FR3.5, future scope). Reminder alerts come from the .ics calendar file, built on the server with the `ics` package.
- **Theme:** dark mode follows the system setting through `@media (prefers-color-scheme: dark)` in the token file. A theme switch in Settings is not built (future scope). Nothing is stored in the browser.

## 4. Folder Structure

```text
Life-Track/
├─ docs/                     PRD, DESIGN, ARCHITECTURE, DATABASE, API
├─ package.json              scripts for both parts, plus the shared ESLint and Prettier dev tools
├─ server/
│  ├─ package.json
│  ├─ .env.example
│  ├─ src/
│  │  ├─ server.js           connect to the database, start listening
│  │  ├─ app.js              build the Express app (imported by tests)
│  │  ├─ config/             env.js (read and check variables), db.js, presets.js
│  │  ├─ routes/             index.js + one file per area (auth, users, habits, reminders,
│  │  │                      subjects, timetable, holidays, attendance, exams, dashboard, medical)
│  │  ├─ validators/         express-validator rules, one file per area
│  │  ├─ controllers/        one file per area
│  │  ├─ services/           one file per area, plus geminiClient.js
│  │  ├─ utils/              AppError.js, respond.js, hideCredentials.js, sessionCookie.js,
│  │  │                      publicUser.js, dates.js, recurrence.js, attendanceMath.js, streak.js,
│  │  │                      mealTimes.js, stock.js, ics.js, fileType.js, nudges.js
│  │  ├─ middleware/         requestLog.js, noStore.js, auth.js, requireAdult.js, validate.js, rateLimit.js, upload.js,
│  │  │                      notFound.js, errorHandler.js
│  │  ├─ models/             User, Habit, HabitLog, Reminder, ReminderEvent, Subject,
│  │  │                      TimetableSlot, Holiday, AttendanceRecord, Exam
│  │  └─ scripts/            seed.js
│  └─ tests/
│     ├─ unit/               utils
│     ├─ integration/        endpoints through Supertest
│     └─ helpers/            in-memory database, test users, Gemini stub
└─ client/
   ├─ package.json
   ├─ vite.config.js         proxies /api to the Express server in development
   ├─ index.html
   └─ src/
      ├─ main.jsx, App.jsx   providers, routes, guards
      ├─ api/                client.js + one file per resource
      ├─ context/            AuthContext, ToastContext
      ├─ hooks/              data loading, optimistic action
      ├─ components/         Card, Button, FormField, Modal, Toast, Notice, Nudge, EmptyState,
      │                      Badge, ProgressBar, CountdownCard, Skeleton, navigation,
      │                      AuthLayout (frame for Register, Login, Onboarding), RouteGuards,
      │                      PagePlaceholder (temporary: deleted with the last placeholder page)
      ├─ pages/              one folder per page
      ├─ styles/             tokens.css (variables, light and dark), base.css
      └─ utils/              date and number formatting, form helpers
```

## 5. Data Flows

### (a) Logging a habit

1. The user taps "+1 glass". The client raises the count on screen and shows an Undo toast.
2. `POST /api/habits/:id/logs` with `{ "delta": 1 }`; the browser attaches the cookie.
3. Auth middleware verifies the token and loads the user. The validator checks the id and `delta`.
4. The controller calls the habit service, which:
   - loads the habit filtered by id **and** user (not found → 404);
   - works out today's date in the user's time zone;
   - adds `delta` to the HabitLog for that habit and date in one atomic upsert (the unique index makes a double tap safe; the count never goes below 0);
   - reads recent logs and computes the streak.
5. The response carries the new count and streak; the client replaces its optimistic values with them.
6. On failure the client puts the old count back and shows an error toast with Retry. Undo sends `{ "delta": -1 }`.

### (b) Marking attendance

1. The user taps Attended on a class row. The client shows it selected with an Undo toast.
2. `PUT /api/attendance/mark` with `{ slotId, date, status }`.
3. Auth and validation as above.
4. The attendance service:
   - loads the slot filtered by id **and** user (404 otherwise);
   - rejects a date whose weekday does not match the slot, or a date inside one of the user's holidays (422); a future date has already been stopped by validation (400);
   - upserts the AttendanceRecord for that slot and date, copying the subject from the slot; a `null` status deletes it.
5. The response confirms the status. Percentages are not stored: the next read of the statistics recomputes them from the records.
6. On failure the client reverts and shows an error toast.

### (c) Prescription upload → review → reminders

**Extract (saves nothing)**

1. On the Upload screen the user sees both notices (document goes to Google Gemini and is not stored; not medical advice), picks a file and presses "Read document".
2. `POST /api/medical/extract` as multipart. In order: auth → per-user rate limit (5 per hour) → multer with memory storage, one file, 5 MB limit (413 if larger).
3. The medical service checks the file's first bytes to confirm it really is a JPG, PNG or PDF (422 otherwise).
4. The Gemini client sends the bytes with a fixed instruction and a required JSON shape, with a 20-second limit and a single attempt.
5. The answer is validated row by row (section 8). The server converts each row's frequency and food timing into clock times from the user's meal times.
6. The response returns the draft with `fileDeleted: true`. The file buffer goes out of scope when the request ends, on success and on every failure path. Nothing has been written to the database.

**Review (in the browser)**

7. The Review screen shows one editable card per medicine. The user can edit, remove or add rows. The draft lives only in the page's state; leaving the page discards it. When a row is added by hand, or its frequency or food timing changes, the client asks `GET /api/medical/suggest-times` for the clock times, so the meal-time conversion exists only on the server.

**Confirm (the only step that saves)**

8. "Confirm and create reminders" sends `POST /api/medical/confirm` with the reviewed rows.
9. The server validates every row again as ordinary untrusted input, then creates one recurring medicine reminder per row, starting today and ending after the stated number of days. One invalid row fails the whole request and creates nothing.
10. The Done screen shows how many reminders were created and the "file deleted" line.

**Failure path.** Timeout or Gemini error → 502 → "Try again later." Nothing readable → 422 → "We couldn't read this clearly. Add manually." In every case the user can continue with manual entry, which uses the same Review screen and the same confirm endpoint with an empty starting list.

## 6. Authentication and Authorisation

- **Register:** validate input, require an answer to the age question (Yes or No), hash the password with bcryptjs (cost 12), save `isAdult` and `ageAnsweredAt`, sign a token, set the cookie.
- **Login:** look up by email, compare with bcryptjs, same error for an unknown email and a wrong password, rate-limited per IP.
- **Token:** a JWT signed with `JWT_SECRET` (HS256) holding only the user id, valid 7 days. No refresh tokens in the MVP.
- **Cookie:** name `lt_session`, `httpOnly`, `sameSite=lax`, `secure` in production, path `/`, 7-day lifetime. JavaScript in the page cannot read it.
- **One origin:** in development the Vite dev server proxies `/api` to Express; in production Express serves the built app. The app and the API always share an origin, so there is no CORS configuration at all.
- **Auth middleware:** on every route except register, login, logout and health it verifies the token, loads the user and attaches it to the request. Missing, invalid or expired → 401. Logout and health are two small exceptions to the PRD's "every route except register and login": logout only clears the cookie (so an expired session can still log out) and health returns a fixed "ok"; neither reads nor changes any user data.
- **Logout:** clears the cookie.
- **Every query is scoped to the signed-in user.** Services receive the user id as an argument and include it in every filter; they never look a document up by id alone, and never take a user id from the request. Someone else's document is indistinguishable from a missing one (404). The full rules are in DATABASE.md section 5.
- **There is one role.** No admin routes exist.

## 7. Response Format and Error Handling

**Every JSON response is `{ success, data, message }`** and is produced by one helper, so no controller builds the shape by hand. The only non-JSON response is the .ics download. Details and examples are in API.md section 1.

**`AppError`** is the one error class thrown on purpose. It carries a status code, a message that is safe to show the user, and optionally a map of field errors. Services throw it (`404 Habit not found`, `422 That date is a holiday`); nothing below the controller writes a response.

**One central error handler** is the last middleware and turns every error into the standard shape:

| Error | Becomes |
|---|---|
| `AppError` | Its own status and message |
| express-validator failures | 400 with `data.fields` |
| Mongoose validation or cast error | 400 |
| Duplicate key from a unique index | 409 (the one-tap upserts for habit logs, reminder events and attendance retry once instead, so a double tap never returns 409) |
| Token missing, invalid or expired | 401 |
| multer file too large; JSON body too large | 413 |
| Other upload errors (no file, more than one file); malformed JSON | 400 |
| Any other request problem Express itself reports with a 4xx status | That status, with a fixed message; not logged, because the error text can quote what was sent |
| Rate limit reached | 429 |
| Gemini failure or timeout | 502 |
| Unknown `/api` route | 404 |
| Anything else | 500 with a generic message; the error's name, message and stack are logged on the server only, never request values or Gemini responses |

Stack traces and internal messages never reach the client in production. The client shows `message` as is, so every message is written for the user.

## 8. AI Extraction (Gemini)

| Rule | Detail |
|---|---|
| Server only | The key is read from the environment by one module, `geminiClient`. The browser never sees the key or calls Google |
| Input | The image or PDF bytes go directly to a vision-capable model with a fixed instruction. No OCR library, no user-written prompt, no account details |
| Model | Named by `GEMINI_MODEL`. Model names change: confirm the current free-tier vision model in Google's documentation before setting it |
| Output shape | The request asks for JSON matching a fixed schema: a list of medicines with name, dose, frequency per day, food timing, duration in days, notes |
| Time limit | 20 seconds (`GEMINI_TIMEOUT_MS`), enforced by aborting the call. One attempt, no retry, so the user never waits longer |
| Failure | Error, timeout, or an answer that is not valid JSON → 502. Valid but empty → 422. Both lead to manual entry |
| Free tier | Google may use submitted content to improve its products. Only sample or fake prescriptions are used in development and the demo; a real deployment uses the paid tier (PRD section 9) |

**AI output is untrusted input.** Before it is returned as a draft:

1. Parse it as JSON; reject anything that is not the expected shape.
2. Check each row against the draft limits in API.md section 12: name required and 1–80 characters, dose at most 40, frequency 1–4, duration 1–365 or unknown, food timing one of `before`, `after`, `bedtime`, `none`, notes at most 500 characters.
3. Drop rows that fail; keep at most 20. No rows left counts as "nothing readable".
4. Return plain text fields only. The client renders them as text, never as HTML.

Text inside a document cannot make the system do anything: the model has no tools, its answer is only ever treated as data, and the worst outcome is a wrong row, which the review step exists to catch.

**Human review is mandatory and enforced by structure, not by convention.** The extract endpoint has no code path that writes to the database. Reminders can only be created by the confirm endpoint, which takes what the user sends after reviewing and validates it again. The app extracts what the document says; it never suggests doses, checks interactions or gives advice.

## 9. Environment Variables

Contents of `server/.env.example` (the real `.env` is git-ignored):

```text
# Server
NODE_ENV=development
PORT=5000

# Database (MongoDB Atlas connection string, or a local MongoDB)
MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>/lifetrack

# Auth
JWT_SECRET=replace-with-at-least-32-random-characters
JWT_EXPIRES_IN=7d

# Google Gemini (server only; never expose to the client)
GEMINI_API_KEY=replace-with-your-key
GEMINI_MODEL=replace-with-current-vision-model-name
GEMINI_TIMEOUT_MS=20000

# Uploads
MAX_UPLOAD_MB=5

# Seed script only
SEED_DEMO_PASSWORD=replace-before-seeding
```

The server checks these at start-up and refuses to start if a required one is missing, if a number is not a whole number above 0, if `NODE_ENV` is not `development`, `test` or `production`, or if `JWT_SECRET` or `MONGODB_URI` still holds the example placeholder (`JWT_SECRET` must also be at least 32 characters). The error names variables only, never values. The client has no environment variables: it calls `/api` on its own origin.

## 10. Security Boundaries

| Boundary | What crosses it | Protection |
|---|---|---|
| Browser → Express | Everything the user sends. Untrusted | Validation on every endpoint, size limits, auth cookie, rate limits, strict schemas that drop unknown fields |
| Express → MongoDB | Queries built by services | Every filter includes the user id; inputs are type-checked so an object can never stand in for a string in a query; a database user limited to one database; the connection string only in the environment |
| Express → Gemini | The prescription file and a fixed instruction | Server-side key; 20-second limit; no user identity sent; answer treated as untrusted data |
| Express → Browser | JSON, the .ics file, the built app | helmet headers including a content security policy; generic 500 messages; password hash never selected |
| Secrets | Database URI, JWT secret, Gemini key | Environment variables only; `.env` git-ignored; `.env.example` holds placeholders |

Other points:

- **Cross-site requests:** the cookie is `sameSite=lax`, every change needs POST, PUT, PATCH or DELETE, and no GET changes anything, so another site cannot make a signed-in browser change data.
- **Uploads:** memory only, one file, 5 MB, type confirmed from the file's bytes, never served back, never stored.
- **Logs:** requests as method, path, status and duration; errors as name, message and stack. No bodies, cookies, medicine names, file contents or Gemini responses.
- **Passwords:** 8–72 characters (bcrypt ignores anything beyond 72 bytes), bcrypt cost 12.
- **Not covered in the MVP:** email verification, password reset, account lockout beyond the login rate limit, audit logs.

## 11. Testing

Jest runs everything; Supertest calls the Express app directly; mongodb-memory-server gives each run a real, private MongoDB. The Gemini client is replaced by a stub, so tests need no network and no key.

| Kind | Covers |
|---|---|
| **Unit** (utils, no database) | Attendance maths against at least five hand-worked cases including holidays and cancelled classes; `canSkip`, `mustAttend`, simulate; meal-time conversion for every frequency and food timing; streaks across gaps and around midnight in a non-UTC zone; recurrence (days of week, start and end dates, daylight-saving change); stock and days left; .ics content |
| **Integration** (HTTP to database) | Register, login, logout; registration without age confirmation is rejected; two users cannot read or change each other's data on every resource; habit log upsert and double tap; marking an occurrence lowers stock and Undo restores it; attendance mark rules (holiday, wrong weekday); extract with the stub (success, timeout → 502, empty → 422, oversize → 413, wrong type → 422) and proof that extract writes nothing to any collection; confirm creates reminders with the right times and end date; rate limits return 429 |
| **Manual checklist** (UI) | Each page's loading, empty and error states; one-tap actions with Undo; keyboard-only use; light and dark mode (system setting); a downloaded .ics opened in a real calendar |

The success criteria in PRD section 13 map to these tests. The client has no automated tests in the MVP.

Windows notes: the first test run downloads the MongoDB binary for mongodb-memory-server, so it needs a connection once; scripts set the test environment in Jest's configuration, not with inline shell variables, so they behave the same in PowerShell.

## 12. Deployment

**Development (Windows, PowerShell):** two terminals. The server runs with Node's watch mode on port 5000; the Vite dev server serves the client and proxies `/api` to it. The browser only ever talks to the Vite origin, so the cookie behaves as in production.

**Production: one web service.**

1. Build: install both packages and build the client to static files.
2. Start: run the Express server. It serves the API under `/api`, serves the built client files, and returns the app's `index.html` for any other path so client-side routes work on refresh.
3. Configuration: the variables from section 9 are set in the host's dashboard with `NODE_ENV=production`. The app trusts one proxy hop so secure cookies and per-IP limits work behind the host's HTTPS proxy.
4. Database: MongoDB Atlas free tier, a database user with read and write access to the one database, network access limited as far as the host allows (hosts without fixed outbound addresses need Atlas open to all addresses, which leaves the credentials as the only protection).
5. Health: the host polls `/api/health`.

Any host that runs a Node process over HTTPS works (Render's free web service is one example). A free tier that sleeps when idle makes the first request slow; say so in the demo.

Before a demo: run the seed script against the demo database, and use only sample prescriptions.

## 13. MVP Now, Later If It Grows

| Area | MVP | Later, only when there is a reason |
|---|---|---|
| Server | One instance, one process | Several instances behind a load balancer; the app is already stateless apart from the rate-limit counters |
| Rate limits | In server memory | A shared store (for example Redis) once there is more than one instance |
| Sessions | 7-day JWT, no revocation | Short tokens with refresh, or a token version on the user, to allow "log out everywhere" |
| Reminders | .ics calendar alerts only (in-tab notifications not built) | Web push with a service worker and a scheduled job |
| Derived values | Computed on each read | Cached or stored summaries if a user's history makes reads slow; pagination on long lists |
| AI | Gemini free tier, sample documents | Paid tier for real documents; a queue if extraction volume grows |
| Files | Never stored | Still never stored; no storage service is planned |
| Client and API | Same service | Static files on a CDN, API on its own host, with CORS and cookie settings revisited |
| Accounts | Email and password | Email verification, password reset, third-party login |
| Operations | Host logs | Error tracking, uptime alerts, automated backups |
| Tests | Server unit and integration, manual UI checklist | Component and end-to-end tests |
