# LifeTrack: API

REST over JSON, served by the single Express server under `/api`. Field names and validation come from [DATABASE.md](DATABASE.md); behaviour from [PRD.md](PRD.md); structure from [ARCHITECTURE.md](ARCHITECTURE.md).

## 1. Conventions

- **Base path:** `/api`. Same origin as the web app (Vite proxy in development, Express serving the built app in production).
- **Auth:** a JWT in an httpOnly cookie (`lt_session`). The browser sends it automatically; there is no Authorization header. "Auth: yes" below means the request is rejected with 401 without a valid cookie.
- **Ownership:** every endpoint works only on the signed-in user's data. An id that belongs to someone else returns 404.
- **Bodies:** `Content-Type: application/json`, max 100 kB. The one exception is the file upload (multipart).
- **Dates:** date-only values are `"YYYY-MM-DD"` in the user's time zone; moments are ISO 8601 in UTC (`"2026-12-17T03:00:00.000Z"`); times of day are `"HH:mm"`. Where `date` is optional it defaults to today in the user's time zone.
- **Caching:** every `/api` response carries `Cache-Control: no-store` and no `ETag`, and the server ignores `If-None-Match` and `If-Modified-Since`. An API request is therefore never answered with `304 Not Modified`; it always gets the full JSON body. The client also asks with `cache: 'no-store'`.
- **Ids:** 24-character hex strings, returned as `id`.
- **Unknown fields** in a body are ignored. `user` is never accepted from the client.

### Response format

Every JSON response has exactly these three keys.

```json
{ "success": true, "data": { "id": "665f1c2e9b1e4a0012ab34cd" }, "message": "Habit created" }
```

```json
{ "success": false, "data": null, "message": "Habit not found" }
```

On a validation error (400), `data` lists the fields:

```json
{ "success": false, "data": { "fields": { "dailyTarget": "Enter a number greater than 0" } }, "message": "Please check the highlighted fields" }
```

### Error codes

| Code | Meaning | Used when |
|---|---|---|
| 400 | Validation failed | Missing, malformed or out-of-range input; age not confirmed; no file attached |
| 401 | Not signed in | No cookie, expired or invalid cookie, wrong email or password |
| 403 | Not allowed | A signed-in user who is not an adult (`isAdult` is false) uses a medical endpoint: "Reading prescriptions is available for users aged 18 and over. You can still add medicines by hand." |
| 404 | Not found | Unknown id, or an id owned by another user; unknown route; a feature whose profile is switched off |
| 409 | Conflict | Email already registered; duplicate subject name; onboarding already completed |
| 413 | Too large | Uploaded file over 5 MB; JSON body over 100 kB |
| 422 | Cannot be processed | Well-formed but not possible: unsupported file type, nothing readable in the document, a date that is a holiday or the wrong weekday for the class, a time that is not an occurrence of the reminder |
| 429 | Too many requests | Rate limit reached (see below) |
| 500 | Server error | Anything unexpected. The message is generic; details go to the server log only |
| 502 | AI service failed | Gemini returned an error, an unusable answer, or did not answer within 20 seconds |

Every authenticated endpoint can return 401 and 500, and every endpoint with input can return 400; the tables below list only the additional codes.

### Rate limits

| Endpoint | Limit | Counted per |
|---|---|---|
| `POST /api/auth/login` | 10 requests per 15 minutes | IP address |
| `POST /api/medical/extract` | 5 requests per hour | Signed-in user |

Register has no rate limit (not built, PRD section 14). Over the limit returns 429 with a `Retry-After` header. Limits are held in server memory, which is enough for one server instance.

### Required environment variables

| Variable | Used for |
|---|---|
| `NODE_ENV` | `development`, `test` or `production` (controls the secure cookie and error detail) |
| `PORT` | Port the server listens on |
| `MONGODB_URI` | Database connection |
| `JWT_SECRET` | Signing the session token (32+ random characters) |
| `JWT_EXPIRES_IN` | Session length, `7d` |
| `GEMINI_API_KEY` | Prescription extraction. Server only |
| `GEMINI_MODEL` | Name of the vision-capable Gemini model to call, as a bare name such as `gemini-3.5-flash`. The server refuses to start if it has spaces, quotes or a `models/` prefix |
| `GEMINI_TIMEOUT_MS` | `20000` |
| `MAX_UPLOAD_MB` | `5` |

The full `.env.example` is in ARCHITECTURE.md. The client needs no environment variables.

---

## 2. Auth

| Method | Path | Auth | Success | Extra errors |
|---|---|---|---|---|
| POST | `/api/auth/register` | No | 201, sets cookie | 409 |
| POST | `/api/auth/login` | No | 200, sets cookie | 429 |
| POST | `/api/auth/logout` | No | 200, clears cookie | — |
| GET | `/api/auth/me` | Yes | 200 | — |

**Validation.** `name` 1–80. `email` valid, max 254. `password` 8–72 characters. `timeZone` a valid IANA zone. `isAdult` is the answer to "Are you 18 or older?" and must be exactly `true` or `false` (both allowed); missing or any other value is 400. It decides access to the medical endpoints (section 12). Login gives the same 401 message for an unknown email and a wrong password.

**POST /api/auth/register**

```json
{ "name": "Asha", "email": "asha@example.com", "password": "correct-horse-42", "timeZone": "Asia/Kolkata", "isAdult": true }
```

```json
{
  "success": true,
  "data": {
    "user": {
      "id": "665f1c2e9b1e4a0012ab34cd", "name": "Asha", "email": "asha@example.com",
      "timeZone": "Asia/Kolkata",
      "mealTimes": { "breakfast": "08:00", "lunch": "13:00", "dinner": "20:00" },
      "profiles": [], "attendanceThreshold": 75, "onboardingCompleted": false, "isAdult": true
    }
  },
  "message": "Account created"
}
```

**POST /api/auth/login** — request `{ "email": "asha@example.com", "password": "correct-horse-42" }`; response `data.user` as above, message `"Logged in"`.

**POST /api/auth/logout** — no body; response `{ "success": true, "data": null, "message": "Logged out" }`.

**GET /api/auth/me** — response `data.user` as above. The client calls it on load to learn whether a session exists.

## 3. Onboarding and Settings

| Method | Path | Auth | Success | Extra errors |
|---|---|---|---|---|
| PUT | `/api/users/me/onboarding` | Yes | 200 | 409 |
| PATCH | `/api/users/me` | Yes | 200 | — |
| DELETE | `/api/users/me` | Yes | Not built (future scope) | — |

**Validation.** `mealTimes.breakfast`, `.lunch`, `.dinner` are `"HH:mm"` and in that order. `profiles` is an array of `student`, `medicine`, `skinHair`, `fitness` without duplicates (may be empty). `attendanceThreshold` integer 1–100. `name` 1–80. `timeZone` valid IANA zone. PATCH accepts any subset of `name`, `mealTimes`, `profiles`, `attendanceThreshold`, `timeZone`; email and password cannot be changed in the MVP.

**PUT /api/users/me/onboarding** — saves meal times and profiles, creates the presets for the chosen profiles, sets `onboardingCompleted`. 409 if already completed.

```json
{ "mealTimes": { "breakfast": "08:00", "lunch": "13:00", "dinner": "20:00" }, "profiles": ["student", "fitness"] }
```

```json
{ "success": true, "data": { "user": { "id": "665f1c2e9b1e4a0012ab34cd", "profiles": ["student", "fitness"], "onboardingCompleted": true }, "created": { "habits": 2, "reminders": 1 } }, "message": "You're all set" }
```

(`data.user` is the full user object; shortened here.)

**PATCH /api/users/me** — request `{ "attendanceThreshold": 80 }`; response `data.user`, message `"Settings saved"`. Turning a profile on for the first time creates its presets; turning one off deletes nothing.

**DELETE /api/users/me** *(not built: future scope, PRD section 14)* — planned request `{ "confirmEmail": "asha@example.com" }`, which must equal the account's email (otherwise 400), matching the typed confirmation in DESIGN.md. Deletes the user and every document they own. Response `{ "success": true, "data": null, "message": "Account deleted" }`.

## 4. Habits and Logs

| Method | Path | Auth | Success | Extra errors |
|---|---|---|---|---|
| GET | `/api/habits` | Yes | 200 | — |
| POST | `/api/habits` | Yes | 201 | — |
| PATCH | `/api/habits/:id` | Yes | 200 | 404 |
| DELETE | `/api/habits/:id` | Yes | 200 | 404 |
| POST | `/api/habits/:id/logs` | Yes | 200 | 404 |
| PUT | `/api/habits/:id/logs/:date` | Yes | 200 | 404 |

**Validation.** `name` 1–60. `unit` 1–20. `dailyTarget` number greater than 0, max 10000. `active` boolean. `delta` a non-zero number between −1000 and 1000. `count` 0–100000. `date` a real date, not in the future. `:id` a valid id (otherwise 400).

**GET /api/habits** — active habits with today's count and the current streak. Optional `?date=YYYY-MM-DD`; `?includeInactive=true` also returns habits switched off.

```json
{
  "success": true,
  "data": { "date": "2026-12-17", "habits": [
    { "id": "66a1000000000000000000a1", "name": "Water", "unit": "glasses", "dailyTarget": 8, "active": true, "count": 5, "targetMet": false, "streak": 6 }
  ] },
  "message": "OK"
}
```

**POST /api/habits** — request `{ "name": "Water", "unit": "glasses", "dailyTarget": 8 }`; response `data.habit` (same shape, `count` 0, `streak` 0), message `"Habit created"`.

**PATCH /api/habits/:id** — request `{ "dailyTarget": 10 }`; response `data.habit`, message `"Habit updated"`.

**DELETE /api/habits/:id** — deletes the habit and its logs. Response `{ "success": true, "data": null, "message": "Habit deleted" }`.

**POST /api/habits/:id/logs** — the one-tap action. Adds `delta` to the day's count (creating the log if needed); the count never goes below 0. Undo sends the opposite `delta`.

```json
{ "delta": 1 }
```

```json
{ "success": true, "data": { "habitId": "66a1000000000000000000a1", "date": "2026-12-17", "count": 6, "dailyTarget": 8, "targetMet": false, "streak": 6 }, "message": "Logged" }
```

**PUT /api/habits/:id/logs/:date** — correction: sets the exact count for a day. Request `{ "count": 4 }`; response as above, message `"Log updated"`.

Streak: the number of consecutive days, ending today if today's target is met and otherwise yesterday, on which `count` reached the habit's current `dailyTarget`.

## 5. Reminders

| Method | Path | Auth | Success | Extra errors |
|---|---|---|---|---|
| GET | `/api/reminders` | Yes | 200 | — |
| POST | `/api/reminders` | Yes | 201 | — |
| GET | `/api/reminders/occurrences` | Yes | 200 | — |
| GET | `/api/reminders/:id` | Yes | 200 | 404 |
| PATCH | `/api/reminders/:id` | Yes | 200 | 404 |
| DELETE | `/api/reminders/:id` | Yes | 200 | 404 |
| PUT | `/api/reminders/:id/events` | Yes | 200 | 404, 422 |
| GET | `/api/reminders/:id/ics` | Yes | 200 (file) | 404 |

**Validation.** `title` 1–80. `category` one of `medicine`, `skincare`, `haircare`, `gym`, `booking`, `other`. `type` `recurring` or `oneTime`. Recurring needs `timesOfDay` (1–6 unique `"HH:mm"`), `daysOfWeek` (1–7 unique numbers 0–6, 0 = Sunday), `startDate`, and optionally `endDate` not before `startDate`. One-time needs `oneTimeAt` (ISO moment). `notes` max 500. `medicine` is required when `category` is `medicine` and rejected otherwise: `dose` max 40, `tabletsPerIntake` 0.25–20, `stockCount` 0–10000 or null, `stockWarningDays` integer 1–30. `type` cannot be changed after creation. Event `status` is `done`, `skipped` or `pending`.

**GET /api/reminders** — all reminders. Optional `?category=` takes one category or a comma-separated list (`?category=skincare,haircare` for the Care filter chip); an unknown value is 400. Medicine reminders include the calculated `stock`.

```json
{
  "success": true,
  "data": { "reminders": [
    {
      "id": "66b2000000000000000000b1", "title": "Paracetamol", "category": "medicine", "type": "recurring",
      "timesOfDay": ["08:30", "20:30"], "daysOfWeek": [0, 1, 2, 3, 4, 5, 6],
      "startDate": "2026-12-15", "endDate": "2026-12-19", "oneTimeAt": null, "notes": "After food",
      "medicine": { "dose": "500 mg", "tabletsPerIntake": 1, "stockCount": 5, "stockWarningDays": 3 },
      "stock": { "current": 5, "daysLeft": 2, "low": true }
    }
  ] },
  "message": "OK"
}
```

**POST /api/reminders**

```json
{ "title": "Gym", "category": "gym", "type": "recurring", "timesOfDay": ["18:00"], "daysOfWeek": [1, 2, 3, 4, 5, 6], "startDate": "2026-12-17" }
```

Response: `data.reminder` in the shape above (`medicine` and `stock` null), message `"Reminder created"`.

**GET /api/reminders/occurrences** — every occurrence on one day, in time order, with its state. Optional `?date=YYYY-MM-DD`. `status` is `pending` (not yet due), `done`, `skipped` or `missed` (past and unmarked). Browser notifications are not built (PRD FR3.5); alerts come from the .ics file instead.

```json
{
  "success": true,
  "data": { "date": "2026-12-17", "occurrences": [
    { "reminderId": "66b2000000000000000000b1", "title": "Paracetamol", "category": "medicine", "scheduledAt": "2026-12-17T03:00:00.000Z", "localTime": "08:30", "status": "done", "stock": { "current": 4, "daysLeft": 2, "low": true } },
    { "reminderId": "66b2000000000000000000b1", "title": "Paracetamol", "category": "medicine", "scheduledAt": "2026-12-17T15:00:00.000Z", "localTime": "20:30", "status": "pending", "stock": { "current": 4, "daysLeft": 2, "low": true } }
  ] },
  "message": "OK"
}
```

**GET /api/reminders/:id** — `data.reminder` as above plus `data.recentEvents`: the last 14 days of occurrences, newest first, each `{ "scheduledAt": "2026-12-16T15:00:00.000Z", "localTime": "20:30", "status": "done" }`.

**Occurrence rules** (the same everywhere occurrences appear):

- An occurrence exists for each time of day on each matching weekday from `startDate` to `endDate`, and once for a one-time reminder.
- Nothing is generated for a moment earlier than the reminder was created, so a reminder added at 14:00 does not show its 08:30 dose as missed.
- A marked occurrence is always listed at its own stored time. If the schedule or the user's time zone is edited later, earlier marks stay as they were, and unmarked occurrences from before the edit are not shown as missed.
- `stock` is `null` unless the reminder is a medicine reminder with a stock count. For a one-time medicine reminder `daysLeft` is `null` and `low` is false.

**PATCH /api/reminders/:id** — request `{ "medicine": { "stockCount": 30 } }` (the server sets the stock date); response `data.reminder`, message `"Reminder updated"`.

**DELETE /api/reminders/:id** — deletes the reminder and its events. Response `{ "success": true, "data": null, "message": "Reminder deleted" }`.

**PUT /api/reminders/:id/events** — the one-tap action. Marks one occurrence. `done` on a medicine reminder lowers the stock; `pending` is Undo and removes the mark. Sending the same request twice, even at the same moment, gives the same result and never a 409. 422 if `scheduledAt` is not an occurrence of this reminder.

```json
{ "scheduledAt": "2026-12-17T03:00:00.000Z", "status": "done" }
```

```json
{ "success": true, "data": { "reminderId": "66b2000000000000000000b1", "scheduledAt": "2026-12-17T03:00:00.000Z", "status": "done", "stock": { "current": 4, "daysLeft": 2, "low": true } }, "message": "Marked as done" }
```

**GET /api/reminders/:id/ics** — returns a calendar file, not JSON: `Content-Type: text/calendar`, `Content-Disposition: attachment; filename="paracetamol.ics"`. One file per reminder with one event per time of day, the recurrence rule (days of week, end date) and an alert at the event time. Errors are returned as JSON in the usual format.

## 6. Subjects

| Method | Path | Auth | Success | Extra errors |
|---|---|---|---|---|
| GET | `/api/subjects` | Yes | 200 | — |
| POST | `/api/subjects` | Yes | 201 | 409 |
| PATCH | `/api/subjects/:id` | Yes | 200 | 404, 409 |
| DELETE | `/api/subjects/:id` | Yes | 200 | 404 |

**Validation.** `name` 1–60, unique per user ignoring case (409 on a duplicate).

- **GET** — response `{ "success": true, "data": { "subjects": [ { "id": "66c3000000000000000000c1", "name": "Maths" } ] }, "message": "OK" }`
- **POST** — request `{ "name": "Maths" }`; response `data.subject`, message `"Subject added"`.
- **PATCH** — request `{ "name": "Mathematics" }`; response `data.subject`, message `"Subject updated"`.
- **DELETE** — deletes the subject with its timetable slots, attendance records and exams. Response `{ "success": true, "data": null, "message": "Subject deleted" }`.

## 7. Timetable

| Method | Path | Auth | Success | Extra errors |
|---|---|---|---|---|
| GET | `/api/timetable` | Yes | 200 | — |
| POST | `/api/timetable` | Yes | 201 | 404 |
| PATCH | `/api/timetable/:id` | Yes | 200 | 404 |
| DELETE | `/api/timetable/:id` | Yes | 200 | 404 |

**Validation.** `subjectId` a valid id of the user's own subject (404 otherwise). `dayOfWeek` integer 0–6. `startTime`, `endTime` `"HH:mm"`, end later than start.

- **GET** — all slots ordered by day and start time: `{ "success": true, "data": { "slots": [ { "id": "66d4000000000000000000d1", "subjectId": "66c3000000000000000000c1", "subjectName": "Maths", "dayOfWeek": 4, "startTime": "09:00", "endTime": "10:00" } ] }, "message": "OK" }`
- **POST** — request `{ "subjectId": "66c3000000000000000000c1", "dayOfWeek": 4, "startTime": "09:00", "endTime": "10:00" }`; response `data.slot`, message `"Class added"`.
- **PATCH** — request `{ "startTime": "09:30", "endTime": "10:30" }`; response `data.slot`, message `"Class updated"`.
- **DELETE** — removes the slot; its past attendance records stay. Response `{ "success": true, "data": null, "message": "Class removed" }`.

## 8. Holidays

| Method | Path | Auth | Success | Extra errors |
|---|---|---|---|---|
| GET | `/api/holidays` | Yes | 200 | — |
| POST | `/api/holidays` | Yes | 201 | — |
| PATCH | `/api/holidays/:id` | Yes | 200 | 404 |
| DELETE | `/api/holidays/:id` | Yes | 200 | 404 |

**Validation.** `startDate` a real date. `endDate` optional, defaults to `startDate`, not before it. `label` max 60.

- **GET** — `{ "success": true, "data": { "holidays": [ { "id": "66e5000000000000000000e1", "startDate": "2026-12-24", "endDate": "2026-12-26", "label": "Winter break" } ] }, "message": "OK" }`
- **POST** — request `{ "startDate": "2026-12-24", "endDate": "2026-12-26", "label": "Winter break" }`; response `data.holiday`, message `"Holiday added"`.
- **PATCH** — request `{ "label": "Christmas break" }`; response `data.holiday`, message `"Holiday updated"`.
- **DELETE** — response `{ "success": true, "data": null, "message": "Holiday removed" }`.

Attendance records already marked on a date later made a holiday are kept but not counted.

## 9. Attendance

| Method | Path | Auth | Success | Extra errors |
|---|---|---|---|---|
| GET | `/api/attendance/today` | Yes | 200 | — |
| PUT | `/api/attendance/mark` | Yes | 200 | 404, 422 |
| GET | `/api/attendance/stats` | Yes | 200 | — |
| GET | `/api/attendance/simulate` | Yes | 200 | 404 |

**Validation.** `slotId` a valid id of the user's own slot (404 otherwise). `date` a real date, not in the future. `status` one of `attended`, `absent`, `cancelled`, or `null` to clear. 422 if `date` is a holiday or its weekday does not match the slot. `subjectId` a valid id of the user's own subject. `skip` integer 0–200.

**GET /api/attendance/today** — the classes for one day with their status. Optional `?date=YYYY-MM-DD`. `holiday` is `null` on an ordinary day; on a holiday it is an object, `{ "label": "Winter break" }` (the label may be an empty string), and `classes` is empty.

```json
{
  "success": true,
  "data": { "date": "2026-12-17", "holiday": null, "classes": [
    { "slotId": "66d4000000000000000000d1", "subjectId": "66c3000000000000000000c1", "subjectName": "Maths", "startTime": "09:00", "endTime": "10:00", "status": null }
  ] },
  "message": "OK"
}
```

**PUT /api/attendance/mark** — the one-tap action. Creates or changes the record for that slot and date; `null` removes it (Undo). Sending the same request twice, even at the same moment, gives the same result and never a 409.

```json
{ "slotId": "66d4000000000000000000d1", "date": "2026-12-17", "status": "attended" }
```

```json
{ "success": true, "data": { "slotId": "66d4000000000000000000d1", "subjectId": "66c3000000000000000000c1", "date": "2026-12-17", "status": "attended" }, "message": "Marked attended" }
```

**GET /api/attendance/stats** — overall and per subject. `percentage`, `canSkip` and `mustAttend` are `null` when no classes have been held (the client shows "—").

```json
{
  "success": true,
  "data": {
    "threshold": 75,
    "overall": { "held": 40, "attended": 30, "absent": 10, "cancelled": 1, "percentage": 75, "canSkip": 0, "mustAttend": 0, "belowBuffer": true },
    "subjects": [
      { "subjectId": "66c3000000000000000000c1", "subjectName": "Maths", "held": 20, "attended": 16, "absent": 4, "cancelled": 1, "percentage": 80, "canSkip": 1, "mustAttend": 0, "belowBuffer": false },
      { "subjectId": "66c3000000000000000000c2", "subjectName": "Physics", "held": 20, "attended": 14, "absent": 6, "cancelled": 0, "percentage": 70, "canSkip": 0, "mustAttend": 4, "belowBuffer": true }
    ]
  },
  "message": "OK"
}
```

Rules (threshold `t` as a fraction, e.g. 0.75):

- `held` = attended + absent. Cancelled, holiday and unmarked classes are not counted.
- `percentage` = attended ÷ held × 100, to one decimal place.
- `canSkip` = the largest whole number n with attended ÷ (held + n) ≥ t, never below 0.
- `mustAttend` = the smallest whole number n with (attended + n) ÷ (held + n) ≥ t; `null` when it cannot be reached (threshold 100 with any absence).
- `belowBuffer` = percentage below threshold + 3 points (drives the nudge and warning badge).

**GET /api/attendance/simulate** — the what-if planner: `?subjectId=…&skip=2`. Changes nothing. `resultPercentage` = attended ÷ (held + skip) × 100. When no classes have been held, `currentPercentage` is `null`; when held + skip is 0, `resultPercentage` and `staysAtOrAboveThreshold` are `null` too.

```json
{ "success": true, "data": { "subjectId": "66c3000000000000000000c1", "skip": 2, "currentPercentage": 80, "resultPercentage": 72.7, "threshold": 75, "staysAtOrAboveThreshold": false }, "message": "OK" }
```

## 10. Exams

| Method | Path | Auth | Success | Extra errors |
|---|---|---|---|---|
| GET | `/api/exams` | Yes | 200 | — |
| POST | `/api/exams` | Yes | 201 | 404 |
| PATCH | `/api/exams/:id` | Yes | 200 | 404 |
| DELETE | `/api/exams/:id` | Yes | 200 | 404 |

**Validation.** `subjectId` a valid id of the user's own subject (404 otherwise). `date` a real date.

- **GET** — exams from today onward in date order, with the countdown: `{ "success": true, "data": { "exams": [ { "id": "66f6000000000000000000f1", "subjectId": "66c3000000000000000000c2", "subjectName": "Physics", "date": "2026-12-22", "daysLeft": 5 } ] }, "message": "OK" }`. `?all=true` includes past exams.
- **POST** — request `{ "subjectId": "66c3000000000000000000c2", "date": "2026-12-22" }`; response `data.exam`, message `"Exam added"`.
- **PATCH** — request `{ "date": "2026-12-23" }`; response `data.exam`, message `"Exam updated"`.
- **DELETE** — response `{ "success": true, "data": null, "message": "Exam removed" }`.

## 11. Dashboard

| Method | Path | Auth | Success | Extra errors |
|---|---|---|---|---|
| GET | `/api/dashboard/today` | Yes | 200 | — |

One call for the whole Today page, so it loads in a single round trip. No input. Sections the user's profiles do not include come back as empty arrays. Each section has the same shape as its own endpoint (`habits` as in section 4, `classes` as in section 9, `reminders` as occurrences in section 5).

```json
{
  "success": true,
  "data": {
    "date": "2026-12-17",
    "habits": [ { "id": "66a1000000000000000000a1", "name": "Water", "unit": "glasses", "dailyTarget": 8, "active": true, "count": 5, "targetMet": false, "streak": 6 } ],
    "holiday": null,
    "classes": [ { "slotId": "66d4000000000000000000d1", "subjectId": "66c3000000000000000000c1", "subjectName": "Maths", "startTime": "09:00", "endTime": "10:00", "status": null } ],
    "reminders": [ { "reminderId": "66b2000000000000000000b1", "title": "Paracetamol", "category": "medicine", "scheduledAt": "2026-12-17T03:00:00.000Z", "localTime": "08:30", "status": "missed", "stock": { "current": 5, "daysLeft": 2, "low": true } } ],
    "countdowns": [ { "kind": "exam", "id": "66f6000000000000000000f1", "title": "Physics exam", "date": "2026-12-22", "daysLeft": 5 } ],
    "nudges": [
      { "type": "reminderOverdue", "message": "Paracetamol was due at 08:30", "targetId": "66b2000000000000000000b1" },
      { "type": "stockLow", "message": "Paracetamol: 2 days of tablets left", "targetId": "66b2000000000000000000b1" },
      { "type": "attendanceLow", "message": "Physics is at 70%", "targetId": "66c3000000000000000000c2" },
      { "type": "habitBehind", "message": "Water: 2 glasses behind", "targetId": "66a1000000000000000000a1" }
    ]
  },
  "message": "OK"
}
```

**Nudges** are rule-based (no AI) and returned in priority order; the client shows the first three.

| `type` | Rule |
|---|---|
| `reminderOverdue` | An occurrence earlier today with no mark |
| `stockLow` | A medicine reminder whose days left ≤ its warning days |
| `attendanceLow` | A subject whose percentage is below threshold + 3 |
| `habitBehind` | Count is at least one whole unit below target × the share of the 07:00–22:00 window that has passed |

`countdowns` holds upcoming exams and one-time reminders (`kind` is `exam` or `reminder`), nearest first.

## 12. Medical Report Reading

| Method | Path | Auth | Success | Extra errors |
|---|---|---|---|---|
| POST | `/api/medical/extract` | Yes | 200 (draft only) | 403, 404, 413, 422, 429, 502 |
| GET | `/api/medical/suggest-times` | Yes | 200 | 403, 404 |
| POST | `/api/medical/confirm` | Yes | 201 | 403, 404 |

All three are for adults only: a user whose `isAdult` is false gets 403 with the message "Reading prescriptions is available for users aged 18 and over. You can still add medicines by hand." This is checked after sign-in (401) and before the profile check. Adding a medicine reminder by hand through the reminders endpoints is open to everyone. All three also require the `medicine` profile to be on (otherwise 404). Extract **saves nothing**: it returns a draft for the review screen. Only confirm creates reminders, and it treats what it receives as untrusted user input, whatever the AI said.

**POST /api/medical/extract**

Request: `multipart/form-data` with one field `file` (JPG, PNG or PDF, up to 5 MB). No JSON body.

**Validation.** File missing: 400. More than one file: 400. Over 5 MB: 413. Not a JPG, PNG or PDF, checked from the file's first bytes and not from its name: 422. Gemini error or no answer in 20 seconds: 502 ("Try again later."). Answer received but no medicine could be read: 422 ("We couldn't read this clearly. Add manually."). Over the rate limit: 429.

```json
{
  "success": true,
  "data": {
    "fileDeleted": true,
    "medicines": [
      { "name": "Paracetamol", "dose": "500 mg", "frequencyPerDay": 2, "foodTiming": "after", "durationDays": 5, "notes": "", "suggestedTimes": ["08:30", "20:30"] }
    ]
  },
  "message": "Please review before saving"
}
```

- `foodTiming` is `before`, `after`, `bedtime` or `none`, one value per medicine. `frequencyPerDay` is 1–4; `durationDays` is 1–365 or `null` when the document does not say.
- `suggestedTimes` are worked out by the server from the user's meal times (FR6.3): 30 minutes before or after the meal (`none` is treated as after), bedtime 22:00. Once a day uses breakfast; twice breakfast and dinner; three times all three meals; four times adds bedtime. With `bedtime`, the last dose of the day is at 22:00 and any earlier ones are after meals (once a day: 22:00 only).
- A medicine whose doses differ per meal (before one meal, after another) is corrected by editing its times on the review screen.
- Rows that fail validation are dropped; at most 20 rows are returned.
- `fileDeleted` is true on every successful response. Error responses carry `data: null` as usual; the file is released in exactly the same way when the request fails, so the client shows the "file deleted" line in both cases.

**GET /api/medical/suggest-times**

Saves nothing. Returns the clock times for a frequency and food timing from the user's meal times, using the same rule as extract. The review screen calls it when the user adds a medicine by hand or changes a row's frequency or food timing, so the conversion lives only on the server.

**Validation.** `frequencyPerDay` integer 1–4. `foodTiming` one of `before`, `after`, `bedtime`, `none`.

Request: `GET /api/medical/suggest-times?frequencyPerDay=3&foodTiming=before`

```json
{ "success": true, "data": { "frequencyPerDay": 3, "foodTiming": "before", "suggestedTimes": ["07:30", "12:30", "19:30"] }, "message": "OK" }
```

**POST /api/medical/confirm**

**Validation.** `medicines` an array of 1–20 rows. Each row: `name` 1–80; `dose` max 40; `times` 1–6 unique `"HH:mm"`; `durationDays` integer 1–365; `tabletsPerIntake` 0.25–20 (default 1); `stockCount` 0–10000 or null; `notes` max 500. Any invalid row fails the whole request with 400 and nothing is created.

```json
{ "medicines": [ { "name": "Paracetamol", "dose": "500 mg", "times": ["08:30", "20:30"], "durationDays": 5, "tabletsPerIntake": 1, "stockCount": 10, "notes": "After food" } ] }
```

```json
{
  "success": true,
  "data": { "reminders": [ { "id": "66b2000000000000000000b9", "title": "Paracetamol", "category": "medicine", "type": "recurring", "timesOfDay": ["08:30", "20:30"], "daysOfWeek": [0, 1, 2, 3, 4, 5, 6], "startDate": "2026-12-17", "endDate": "2026-12-21" } ] },
  "message": "1 reminder created"
}
```

Each row becomes a recurring medicine reminder, every day, starting today and ending on today + `durationDays` − 1.

## 13. Other

| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET | `/api/health` | No | Returns `{ "success": true, "data": { "status": "ok" }, "message": "OK" }`. Used by the host to check the server is up |

### Should have (not MVP)

Not built (future scope, PRD section 14). Planned for after F1–F6, in this order; shapes are fixed when they are built.

| Method | Path | Purpose |
|---|---|---|
| POST | `/api/timetable/extract` | F7: timetable photo → draft slots only, same rules and limits as medical extract |
| POST | `/api/timetable/confirm` | F7: reviewed rows → subjects and slots |
| GET | `/api/reports/weekly` | F8: habit completion per day, attendance per subject, reminders done vs skipped for one week (`?start=YYYY-MM-DD`) |
