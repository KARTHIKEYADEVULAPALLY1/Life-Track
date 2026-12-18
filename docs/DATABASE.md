# LifeTrack: Database

MongoDB Atlas, accessed through Mongoose. Product rules come from [PRD.md](PRD.md) section 8; structure from [ARCHITECTURE.md](ARCHITECTURE.md); how the fields travel over HTTP from [API.md](API.md).

## 1. Conventions

| Topic | Rule |
|---|---|
| Ownership | Every collection except User has a required `user` field (ObjectId, ref User). Every query filters by it. |
| Date-only values | String `"YYYY-MM-DD"` in the user's time zone (habit log date, attendance date, holidays, exams, reminder start and end). Validated as a real calendar date. They sort correctly as strings. |
| Exact moments | `Date`, stored in UTC (one-time reminder time, reminder event time, timestamps). |
| Time of day | String `"HH:mm"`, 24-hour, in the user's time zone. |
| Day of week | Number 0–6, 0 = Sunday. |
| Timestamps | Every schema has `createdAt` and `updatedAt` (Mongoose `timestamps`). |
| Strings | Trimmed; lengths limited as listed. Schemas are strict: unknown fields are dropped. |
| Derived values | Streaks, attendance figures, current stock, days left, and "missed" are calculated on read and never stored. |
| JSON output | `_id` is returned as `id`; `__v`, `passwordHash` and `user` are never returned. |

## 2. ER Diagram

```mermaid
erDiagram
    USER ||--o{ HABIT : owns
    USER ||--o{ REMINDER : owns
    USER ||--o{ SUBJECT : owns
    USER ||--o{ HOLIDAY : owns
    HABIT ||--o{ HABIT_LOG : "logged per day"
    REMINDER ||--o{ REMINDER_EVENT : "marked occurrences"
    SUBJECT ||--o{ TIMETABLE_SLOT : "taught in"
    SUBJECT ||--o{ ATTENDANCE_RECORD : "counted for"
    SUBJECT ||--o{ EXAM : "examined in"
    TIMETABLE_SLOT ||--o{ ATTENDANCE_RECORD : "marked per date"

    USER {
        ObjectId _id
        string email UK
        string passwordHash
        string timeZone
        object mealTimes
        array profiles
        number attendanceThreshold
        boolean isAdult
        date ageAnsweredAt
    }
    HABIT {
        ObjectId user FK
        string name
        string unit
        number dailyTarget
        boolean active
    }
    HABIT_LOG {
        ObjectId user FK
        ObjectId habit FK
        string date
        number count
    }
    REMINDER {
        ObjectId user FK
        string title
        string category
        string type
        array timesOfDay
        array daysOfWeek
        string startDate
        string endDate
        date oneTimeAt
        object medicine
    }
    REMINDER_EVENT {
        ObjectId user FK
        ObjectId reminder FK
        date scheduledAt
        string status
        number tabletsTaken
    }
    SUBJECT {
        ObjectId user FK
        string name
    }
    TIMETABLE_SLOT {
        ObjectId user FK
        ObjectId subject FK
        number dayOfWeek
        string startTime
        string endTime
    }
    HOLIDAY {
        ObjectId user FK
        string startDate
        string endDate
        string label
    }
    ATTENDANCE_RECORD {
        ObjectId user FK
        ObjectId subject FK
        ObjectId slot FK
        string date
        string status
    }
    EXAM {
        ObjectId user FK
        ObjectId subject FK
        string date
    }
```

Every collection also belongs to USER through its `user` field; only the main lines are drawn.

## 3. Collections

### User

| Field | Type | Validation |
|---|---|---|
| `name` | String | Required, 1–80 |
| `email` | String | Required, valid email, lower-cased, max 254, **unique** |
| `passwordHash` | String | Required, bcrypt hash, excluded from queries by default (`select: false`) |
| `timeZone` | String | Required, a valid IANA zone (e.g. `Asia/Kolkata`), read from the browser at signup |
| `mealTimes` | Object | `breakfast`, `lunch`, `dinner`, each `"HH:mm"`. Defaults 08:00, 13:00, 20:00. Must be in that order |
| `profiles` | [String] | Each one of `student`, `medicine`, `skinHair`, `fitness`; no duplicates; default empty |
| `presetsApplied` | [String] | Profiles whose presets have already been created, so they are added only once |
| `attendanceThreshold` | Number | Integer 1–100, default 75 |
| `onboardingCompleted` | Boolean | Default false |
| `isAdult` | Boolean | Required. The answer to "Are you 18 or older?" at registration (`true` or `false`, both allowed). Decides access to prescription reading only |
| `ageAnsweredAt` | Date | Required. Set by the server at registration. No date of birth is stored |

### Habit

| Field | Type | Validation |
|---|---|---|
| `user` | ObjectId → User | Required |
| `name` | String | Required, 1–60 |
| `unit` | String | Required, 1–20 (e.g. `glasses`, `km`, `times`) |
| `dailyTarget` | Number | Required, greater than 0, max 10000 |
| `active` | Boolean | Default true |

### HabitLog

One document per habit per day.

| Field | Type | Validation |
|---|---|---|
| `user` | ObjectId → User | Required |
| `habit` | ObjectId → Habit | Required; must belong to the same user |
| `date` | String | Required, `YYYY-MM-DD`, not in the future |
| `count` | Number | Required, 0 or more, max 100000 |

### Reminder

| Field | Type | Validation |
|---|---|---|
| `user` | ObjectId → User | Required |
| `title` | String | Required, 1–80 |
| `category` | String | Required, one of `medicine`, `skincare`, `haircare`, `gym`, `booking`, `other` |
| `type` | String | Required, `recurring` or `oneTime` |
| `timesOfDay` | [String] | Recurring only: 1–6 unique `"HH:mm"` values, stored sorted |
| `daysOfWeek` | [Number] | Recurring only: 1–7 unique values 0–6 (all seven = every day) |
| `startDate` | String | Recurring only: required, `YYYY-MM-DD` |
| `endDate` | String or null | Recurring only: optional, not before `startDate` |
| `oneTimeAt` | Date (UTC) | One-time only: required |
| `notes` | String | Optional, max 500 |
| `medicine` | Object or null | Required when `category` is `medicine`, otherwise null. Fields below |
| `medicine.dose` | String | Optional, max 40 (e.g. `500 mg`) |
| `medicine.tabletsPerIntake` | Number | 0.25–20, default 1 |
| `medicine.stockCount` | Number or null | 0–10000. The count the user last entered; null = stock not tracked |
| `medicine.stockSetAt` | Date or null | Set by the server whenever `stockCount` is entered |
| `medicine.stockWarningDays` | Number | Integer 1–30, default 3 |

The fields of the type not in use are stored as null or empty. Skincare and haircare map to the `care` colour, `booking` to `bookings`, `gym` and `other` to `neutral` (DESIGN.md section 2).

**Current stock** = `stockCount` − sum of `tabletsTaken` over this reminder's `done` events with `markedAt` on or after `stockSetAt`. **Days left** = current stock ÷ tablets per day, rounded down, where tablets per day = `tabletsPerIntake` × number of `timesOfDay` × (number of `daysOfWeek` ÷ 7). Low stock when days left ≤ `stockWarningDays`. A one-time medicine reminder has no tablets per day: its days left is null and it is never low.

### ReminderEvent

Created only when the user marks an occurrence. An occurrence with no event is shown as pending if it is in the future and missed if it is in the past; neither is stored. Undo deletes the event.

| Field | Type | Validation |
|---|---|---|
| `user` | ObjectId → User | Required |
| `reminder` | ObjectId → Reminder | Required; must belong to the same user |
| `scheduledAt` | Date (UTC) | Required; must be a real occurrence of the reminder at the time of marking |
| `status` | String | Required, `done` or `skipped` |
| `markedAt` | Date (UTC) | Set by the server each time the status is written |
| `tabletsTaken` | Number | `medicine.tabletsPerIntake` at the moment of marking when status is `done` on a medicine reminder; otherwise 0 |

The PRD lists a third status, "pending". It is a derived state here, not a stored value.

Two rules keep history stable:

- No occurrence is generated for a moment earlier than the reminder's `createdAt`, so a new reminder never starts with missed doses.
- An event keeps its own `scheduledAt` for good. When a reminder's schedule or the user's time zone is edited, existing events are still listed and still count for stock, and unmarked occurrences earlier than the reminder's `updatedAt` are not shown as missed.

### Subject

| Field | Type | Validation |
|---|---|---|
| `user` | ObjectId → User | Required |
| `name` | String | Required, 1–60, unique per user (case-insensitive) |

The optional subject colour in FR4.1 is not stored in the MVP: all classes use the `classes` colour from DESIGN.md.

### TimetableSlot

| Field | Type | Validation |
|---|---|---|
| `user` | ObjectId → User | Required |
| `subject` | ObjectId → Subject | Required; must belong to the same user |
| `dayOfWeek` | Number | Required, 0–6 |
| `startTime` | String | Required, `"HH:mm"` |
| `endTime` | String | Required, `"HH:mm"`, later than `startTime` |

### Holiday

| Field | Type | Validation |
|---|---|---|
| `user` | ObjectId → User | Required |
| `startDate` | String | Required, `YYYY-MM-DD` |
| `endDate` | String | Required, not before `startDate` (equal for a single day) |
| `label` | String | Optional, max 60 |

### AttendanceRecord

One document per timetable slot per date.

| Field | Type | Validation |
|---|---|---|
| `user` | ObjectId → User | Required |
| `subject` | ObjectId → Subject | Required; copied from the slot so statistics survive timetable edits |
| `slot` | ObjectId → TimetableSlot | Required; must belong to the same user |
| `date` | String | Required, `YYYY-MM-DD`, not in the future, weekday must match the slot, must not fall in a holiday |
| `status` | String | Required, `attended`, `absent` or `cancelled` |

Classes held = attended + absent. Cancelled records, unmarked classes, and records on a date that was later made a holiday are not counted.

### Exam

| Field | Type | Validation |
|---|---|---|
| `user` | ObjectId → User | Required |
| `subject` | ObjectId → Subject | Required; must belong to the same user |
| `date` | String | Required, `YYYY-MM-DD` |

## 4. Indexes

Each index exists for a query the app actually runs.

| Collection | Index | Unique | Query it serves |
|---|---|---|---|
| User | `{ email: 1 }` | Yes | Login; duplicate check at registration |
| Habit | `{ user: 1, active: 1 }` | No | List a user's habits (Habits page, Today) |
| HabitLog | `{ habit: 1, date: 1 }` | Yes | Add to today's count (upsert); read recent days for a streak |
| HabitLog | `{ user: 1, date: 1 }` | No | All of a user's logs for one day (Today) or a week (report) |
| Reminder | `{ user: 1, category: 1 }` | No | List reminders, filter by category |
| ReminderEvent | `{ reminder: 1, scheduledAt: 1 }` | Yes | Mark an occurrence once (upsert); stock calculation |
| ReminderEvent | `{ user: 1, scheduledAt: 1 }` | No | All of a user's events for one day (Today, occurrences) |
| Subject | `{ user: 1, name: 1 }` | Yes (case-insensitive collation) | List subjects; stop duplicates |
| TimetableSlot | `{ user: 1, dayOfWeek: 1, startTime: 1 }` | No | Classes for a weekday in time order |
| Holiday | `{ user: 1, startDate: 1 }` | No | Is this date a holiday; list holidays |
| AttendanceRecord | `{ slot: 1, date: 1 }` | Yes | Mark a class once (upsert) |
| AttendanceRecord | `{ user: 1, date: 1 }` | No | Records for one day (Today) |
| AttendanceRecord | `{ user: 1, subject: 1 }` | No | Per-subject statistics |
| Exam | `{ user: 1, date: 1 }` | No | Upcoming exams in date order |

The unique indexes also make double taps safe: two identical requests cannot create two rows. Mongoose creates the indexes when the server starts; at this data size that is fast enough for production too.

## 5. Ownership Rules

1. Every read, update and delete includes `user: <id from the session>` in its filter. Looking a document up by `_id` alone is not allowed anywhere.
2. A document that exists but belongs to someone else gives the same "not found" answer as one that does not exist.
3. `user` is always taken from the session. It is never accepted from the request body, query or path.
4. When a document refers to another (a log to a habit, a slot to a subject, an event to a reminder), the server first loads the referred document with the same user filter. A reference to another user's document is rejected as not found.
5. Deletes clean up their children in the same service call:

| Deleting | Also deletes |
|---|---|
| Habit | Its HabitLogs |
| Reminder | Its ReminderEvents |
| Subject | Its TimetableSlots, AttendanceRecords and Exams |
| TimetableSlot | Nothing: past AttendanceRecords stay and still count for the subject |
| User (account deletion, not built: future scope) | Every document in every collection with that `user` |

## 6. Sensitive Data

| Data | Handling |
|---|---|
| Password | Only a bcrypt hash is stored. The hash is excluded from queries by default and never appears in a response or a log |
| Prescription file | Held in server memory for one request, sent to Gemini, then released. Never written to disk, to the database or to a log |
| Raw AI output | Not stored. Only rows the user confirmed are saved, as ordinary reminders |
| Medicine reminders | Health data. Stored as normal reminders, readable only by their owner. Would be removed on account deletion, which is not built yet |
| Age | Only `isAdult` and `ageAnsweredAt`. No date of birth |
| Email | Used for login only. Never shown to other users; there are no other-user views |
| Session token | Lives only in the httpOnly cookie. Not stored in the database |
| Secrets | Database URI, JWT secret and Gemini key come from environment variables and are never committed |
| Logs | Request log: method, path, status and duration only. Error log: the error's name, message and stack, never request values, document contents or Gemini responses. No bodies, no cookies, no medicine names |
| Backups | Atlas free tier has no managed backups. Acceptable for a demo; a real deployment needs a paid tier with backups |

## 7. Seed Data

Run with the server's seed script. It refuses to run when `NODE_ENV` is `production`, and it deletes and recreates only the demo user's data.

### Profile presets

Kept as constants in the server (not a collection). Created the first time a profile is turned on, then recorded in `presetsApplied`. All are ordinary documents the user can edit or delete.

| Profile | Created |
|---|---|
| `student` | Nothing. Turns on the Attendance module |
| `medicine` | Nothing. Turns on medicine reminders and Upload Prescription |
| `skinHair` | Habit: Face wash, unit `times`, target 2. Reminder: Skincare routine (`skincare`, every day, 21:30). Reminder: Hair care (`haircare`, Wednesday and Sunday, 09:00) |
| `fitness` | Habit: Water, unit `glasses`, target 8. Habit: Walk, unit `km`, target 3. Reminder: Gym (`gym`, Monday to Saturday, 18:00) |

### Demo user (for screenshots)

All data is invented. No real person or prescription is used.

| Item | Value |
|---|---|
| Account | Name "Demo Student", email `demo@lifetrack.test`, password read from `SEED_DEMO_PASSWORD` (never committed), time zone `Asia/Kolkata`, age confirmed, onboarding completed |
| Meal times | 08:00, 13:00, 20:00 |
| Profiles | All four, with their presets |
| Habit logs | Water met for the last 6 days and partly done today (a visible streak and a part-filled bar); Walk mixed |
| Subjects | Maths, Physics, Programming |
| Timetable | Two or three classes on each weekday, Monday to Friday |
| Attendance | Three weeks of records: Maths around 90%, Programming around 80%, Physics around 70% (below threshold), with one cancelled class |
| Holidays | One single day and one three-day range inside those weeks |
| Exams | Physics in 5 days, Maths in 12 days |
| Medicine reminder | "Paracetamol 500 mg", twice a day after breakfast and after dinner, 1 tablet per intake, stock 5 (low-stock warning) |
| Other reminders | One one-time booking reminder three days ahead; some of today's occurrences marked done, one skipped, one left to show as missed |

Dates are generated relative to the day the script runs, so the screens always look current. Reminders are seeded with a `createdAt` three weeks back, so earlier occurrences exist and one can show as missed.
