# LifeTrack: Product Requirements Document

**Version:** 1.2 (final, decisions approved) · **Stack:** MongoDB, Express.js, React.js, Node.js · **Timebox:** 72 hours, one developer
**Tagline:** Less typing, more tracking.

Labels used: **[A#]** is an assumption. Decisions that needed approval are now resolved and built into the text (see section 15).

---

## 1. Problem, Value Proposition, Target Users

**Problem.** Students and people managing their health keep their routine in too many places: a timetable photo, a prescription slip, calendar apps, and memory. Classes get missed, tablets run out, and habits lapse. Setting up a tracker by hand is tedious, so people give up.

**Value proposition.** One daily page covering classes, medicines, habits and reminders. The app builds its own setup from documents the user already has (a prescription photo, and later a timetable photo). The user reviews the result and does not type it all in.

**Target users.**

| User | Need |
|---|---|
| College student | Track attendance against the 75% rule and see how many classes they can skip |
| Person on medication | Take tablets on time and know when stock is running low |
| Self-care / fitness user | Daily habit targets, streaks, skincare and gym reminders |

A single user can hold several profiles at once, for example Student and Medicine.

LifeTrack is open to all age groups. Only the AI prescription-reading feature (F6) is restricted to users aged 18 and over, because Google's Gemini API terms require users of the AI feature to be 18 or older. Everything else, including adding medicine reminders by hand, is available to everyone.

## 2. Core User Journeys

- **Onboarding.** Register, set breakfast/lunch/dinner times, pick profiles (starter presets are added), land on Today.
- **Daily use.** Open Today, log water or a walk, mark classes attended or absent, tick off reminders, read the nudges.
- **Prescription to reminders.** Upload photo or PDF, AI extracts medicines, user edits and confirms, medicine reminders are created, and the file is discarded.
- **Attendance planning.** Enter the timetable and holidays, mark classes daily, use the what-if planner before skipping.
- **Phone alert.** Download a reminder as .ics so the phone calendar rings even when the app is closed.

## 3. User Stories (MVP)

- As a user, I can register, log in and log out, and I only ever see my own data.
- As a user, I can set my meal times and pick profiles so that I start with sensible presets.
- As a user, I can set a daily target for a habit, log progress, and see a progress bar and streak.
- As a user, I can create recurring or one-time reminders in a category, and mark each occurrence done or skipped.
- As a user, I can download a reminder as an .ics file with an alert.
- As a user, I get a warning when my tablet stock is low.
- As a student, I can enter my timetable, holidays and exam dates, and mark each class attended, absent or cancelled.
- As a student, I can see how many classes I can still skip and how many I need to reach 75%.
- As a user, I can upload a prescription, review and edit what the AI read, and only then save it.
- As a user, I see one Today page with everything due and a few helpful nudges.

## 4. Functional Requirements

### F1. Accounts and onboarding
- **FR1.1** Register with name, email and password. Login returns a session, and logout ends it.
- **FR1.2** All data is scoped to the logged-in user; every query is filtered by the user's ID.
- **FR1.3** Onboarding step 1 captures breakfast, lunch and dinner times. Changing them later is possible through the API (`PATCH /api/users/me`); a Settings screen for it is not built (future scope). Step 2 picks profiles (multi-select). The user's time zone is read from the browser and saved at signup.
- **FR1.4** Profile presets (editable and deletable after creation):
  - Student: the Attendance module is enabled.
  - Medicine: the Medicine reminders and Upload Prescription entry points are enabled.
  - Skin & Hair: habit "Face wash ×2/day" and reminders for skincare and haircare.
  - Fitness: habits "Water 8 glasses", "Walk 3 km" and a gym reminder.
- **FR1.5** Registration includes a required Yes/No question "Are you 18 or older?". Both answers are allowed. The server rejects registration with 400 if the question is not answered. Only `isAdult` (true or false) and `ageAnsweredAt` (a timestamp) are stored; no date of birth. The answer decides access to prescription reading (FR6.9) and nothing else.

### F2. Daily habits
- **FR2.1** Create, edit and delete a habit with name, unit and daily target.
- **FR2.2** Log progress for today by adding to the count (e.g. +1 glass). Progress can be corrected.
- **FR2.3** Show a progress bar per habit and a current streak. A day counts toward the streak when the target is met. The streak is calculated from the logs, not stored [A1].

### F3. Reminders
- **FR3.1** Categories: medicine, skincare, haircare, gym, booking, other.
- **FR3.2** Types: Recurring (one or more times of day, days of the week, start date, optional end date) or One-time (date and time).
- **FR3.3** Each occurrence can be marked done or skipped. Unmarked past occurrences show as "missed".
- **FR3.4** .ics export per reminder, including a recurrence rule and an alert at the event time [A2].
- **FR3.5** *(Not built: cut for time; the .ics calendar alert is used instead, see section 14.)* Browser notifications (Web Notifications API) would appear while the app is open in a tab. A client-side check would run every minute and show a notification for each reminder that is due, after the user grants permission through an explicit button.
- **FR3.6** Medicine stock. A medicine reminder stores the current tablet count and the dose per intake. Marking "done" reduces the stock. A warning shows when the stock covers 3 days or fewer (stock ÷ tablets per day).
- **FR3.7** The app only reminds. It never books or buys anything.

### F4. Timetable and attendance (Student profile)
- **FR4.1** Weekly timetable: subject, day of week, start and end time. Subjects have a name. The optional colour is not stored (future scope).
- **FR4.2** Holidays: single dates or date ranges, with no classes counted on those days.
- **FR4.3** Each day, Today lists that day's classes. Each class gets a status of attended, absent or cancelled. Cancelled classes are excluded from the percentage.
- **FR4.4** Stats per subject and overall: attendance %, classes that can still be skipped while staying at or above 75% (canSkip), and classes needed to reach 75% (mustAttend). Both use the classes held so far. The threshold defaults to 75% and can be changed through the API (`PATCH /api/users/me`); a Settings field for it is not built [A4].
- **FR4.5** What-if planner: pick a subject and a number N, and see the resulting percentage "if I skip the next N classes".
- **FR4.6** Exam dates (subject, date) with a countdown in days.

### F5. Today dashboard
- **FR5.1** Sections: habits, today's classes, today's reminders, exam and one-time countdowns, nudges.
- **FR5.2** Nudges are rule-based, with no AI. The MVP rules are:
  - Habit behind pace (e.g. "3 glasses behind"). Pace is the share of the day elapsed between a fixed 7:00 and 22:00 window [A5].
  - Subject attendance below 75% plus a 3-point buffer (i.e. below 78%).
  - Medicine stock low (days left).
  - Reminder overdue today.

### F6. Medical report reading
- **FR6.1** Upload one image (JPG/PNG) or PDF (max 5 MB [A6]).
- **FR6.2** The backend sends the file to Google Gemini (free tier, vision-capable) and receives structured JSON: medicine name, dose, frequency per day, before/after food, duration in days, and optional notes. Gemini is called only from the backend, so the API key never reaches the browser.
- **FR6.3** The frequency and food timing are converted to clock times using the user's meal times:

  | Instruction | Clock time |
  |---|---|
  | Before breakfast | 30 min before the breakfast time |
  | After breakfast | 30 min after the breakfast time |
  | Same for lunch and dinner | Same offsets |
  | Bedtime | 22:00 default |

  The offsets are defaults and editable [A7].
- **FR6.4** Mandatory review screen. The user can edit, delete or add rows. Nothing is saved until they press Confirm. Confirmed rows become recurring medicine reminders with start date today and an end date from the duration.
- **FR6.5** A visible notice: "Not medical advice. Please follow your doctor's instructions." It appears on the upload and review screens.
- **FR6.6** The uploaded file is held in memory only and deleted after the extraction request completes. It is never written to the database or to permanent storage. The UI shows an explicit "file deleted" confirmation line.
- **FR6.7** If extraction fails or returns nothing, the user sees a clear message and may add medicines manually.
- **FR6.8** Before uploading, the screen states that the document is sent to Google Gemini to be read, is not stored by LifeTrack, and should be a sample document during the demo. This notice appears together with the "Not medical advice" notice from FR6.5.

- **FR6.9** Prescription reading is for users aged 18 and over. The server answers `extract`, `suggest-times` and `confirm` with 403 and the message "Reading prescriptions is available for users aged 18 and over. You can still add medicines by hand." unless `isAdult` is true. The client hides the Upload Prescription entry for users who are not adults. Adding medicine reminders by hand stays available to everyone.

### F7. (Should have) Timetable from a photo
*(Not built: future scope, see PRD section 14.)* Reuses the F6 flow (upload, AI extraction, mandatory review, confirm) with a timetable schema. Build only if F1–F6 are finished and tested.

### F8. (Should have) Weekly report
*(Not built: future scope, see PRD section 14.)* One page with simple charts: habit completion per day, attendance per subject, reminders done vs skipped. Build only if time allows, and only after F7.

## 5. Non-Functional Requirements

| Area | Requirement |
|---|---|
| Security | Passwords hashed (bcrypt). Session via JWT in an httpOnly cookie. Input validation on every endpoint. Rate limit on login and upload. Secrets in environment variables, never committed. |
| Privacy | Prescription data is health data. The file is never persisted and the AI key stays server-side. The AI provider's data policy is listed in the README. On the Gemini free tier, Google may use submitted content and responses to improve its products, and human reviewers may read them. Therefore: (1) during development and the demo, only sample or fake prescriptions are used, never real patient documents; (2) a real deployment would use the paid tier (billing enabled), where submitted content is not used this way; (3) the upload screen tells the user the document is sent to Google Gemini for reading. |
| Performance | Today page loads in under 2 s on a normal connection. AI extraction targets under 20 s, with a visible progress state. |
| Reliability | Streaks, attendance and stock are computed from stored events and logs, so edits cannot make them inconsistent. |
| Usability | Responsive (mobile-first, since this is a phone-centred daily tool). Keyboard-accessible forms. Labels on all inputs. |
| Time handling | The user's time zone is saved at signup from the browser. Date-only values (habit log date, attendance date, holidays, exams) are stored as "YYYY-MM-DD" strings in the user's time zone. Exact moments (one-time reminders, reminder events) are stored in UTC. |
| Quality | Basic automated tests on the logic that is easy to get wrong: attendance maths, meal-time conversion, streaks, recurrence and .ics generation. A short manual test checklist for the UI. |
| Documentation | README with setup and env vars, API list, architecture note and an AI-usage log. |

## 6. Pages and Screens

| Page | Purpose |
|---|---|
| Register / Login | Account access |
| Onboarding | Meal times, profile selection |
| Today | Home dashboard (F5) |
| Habits | List, create, edit, log, streaks |
| Reminders | List and filter by category, create/edit, mark done/skipped, download .ics |
| Attendance | Timetable editor, holidays, per-subject stats, what-if planner, exams |
| Upload Prescription | Upload, review and edit, confirm |
| Settings | Built: Account card (name, email, Log out). Not built (future scope): editing meal times, profiles and threshold, notification permission, theme switch, delete account [A9] |
| (Should have) Weekly Report | Charts. Not built (future scope) |

Navigation is a bottom or side bar with Today, Habits, Reminders, Attendance (only for the Student profile) and Settings.

## 7. Roles and Permissions

There is a single role, User. A user can create, read, update and delete only their own records. There is no admin or caregiver role in the MVP. Every API route except register and login requires authentication, and requests for another user's record return "not found".

## 8. Data Requirements

Entities and their key fields (names are indicative; the coding agent defines the final schema):

- **User:** name, email (unique), password hash, time zone, meal times, profiles, attendance threshold, isAdult, ageAnsweredAt.
- **Habit:** user, name, unit, daily target, active flag.
- **HabitLog:** user, habit, date, count.
- **Reminder:** user, title, category, type (recurring or one-time), times of day, days of week, start date, end date or one-time datetime, notes. For medicine: dose, tablets per intake, stock, stock-warning threshold.
- **ReminderEvent:** user, reminder, scheduled datetime, status (done, skipped or pending). Created when the user marks an occurrence.
- **Subject:** user, name.
- **TimetableSlot:** user, subject, day of week, start and end time.
- **Holiday:** user, start date, end date, label.
- **AttendanceRecord:** user, subject, date, slot, status (attended, absent or cancelled). Unique per slot per date.
- **Exam:** user, subject, date.

**Rules.** Every document carries the user ID. Indexes are on user plus date for log, event and attendance queries. The uploaded prescription is not stored. Account deletion is not built (future scope); when it is, it must remove all of the user's data.

## 9. Integrations

| Integration | Use | Notes |
|---|---|---|
| Google Gemini API (free tier) | Prescription (and later timetable) extraction | Called from the backend only, with a structured-JSON response |
| Web Notifications API | Not built (FR3.5, future scope). The .ics calendar alert is used instead | Browser feature, no external service |
| iCalendar (.ics) | Phone calendar alerts | Generated by the backend or client, using a small library |
| MongoDB (Atlas or local) | Data | |

**Privacy note for the AI integration.** On the Gemini free tier, Google may use submitted content and responses to improve its products, and human reviewers may read them. Therefore:

- During development and the demo, only sample or fake prescriptions are used, never real patient documents.
- A real deployment would use the paid tier (billing enabled), where submitted content is not used this way.
- The upload screen tells the user the document is sent to Google Gemini for reading.
- The app only extracts what the document says for the user to review. It never gives medical advice, in line with the provider's terms.

No third-party login, email, SMS or WhatsApp in the MVP.

## 10. Loading, Empty and Error States

| Area | Loading | Empty | Error |
|---|---|---|---|
| Today | Skeleton cards | "Nothing planned today. Add a habit or reminder." | "Couldn't load today. Retry" |
| Habits / Reminders | Skeleton list | Prompt to add the first item, or to enable a profile | Inline retry. Form errors shown per field. |
| Attendance | Skeleton | "Add your timetable to see attendance." Shows "no classes yet" for a subject with no records. | Retry. Stats show "—" if there is no data (never divide by zero). |
| Prescription upload | Spinner with "Reading your document…" | n/a | Unsupported type or oversize file: message. Unreadable or empty extraction: "We couldn't read this clearly. Add manually." AI service down: "Try again later." |
| Auth | Button spinner | n/a | Wrong credentials, duplicate email, age question not answered, expired session (redirect to login) |
| Notifications | n/a | n/a | Not built (FR3.5); no states needed |
| Network | n/a | n/a | A global banner for offline or server errors. Failed saves keep the user's input. |

## 11. MVP Scope

- **In scope:** F1–F6 as described above. **Built:** F1–F6, except browser notifications (FR3.5) and the Settings editing screens.
- **Should have, only if time allows:** F7, then F8 (in that order). **Not built (future scope).**
- **Lowest priority (build last, drop first):** account deletion in Settings [A9]. **Not built (future scope).**

Section 14 is the single list of what is not built and of every other known limitation.

Suggested sequence (about 72 h): auth and onboarding → habits → reminders and .ics → timetable and attendance → Today dashboard → prescription AI flow → tests, polish and docs → F7/F8 → account deletion.

## 12. Out of Scope (Future Scope, document only)

WhatsApp group import · push notifications when the app is closed · gym calorie/protein database · skin/hair routine checklists · doctor PDF report · caregiver/family view · offline mode · mobile app · booking or purchasing tickets · medicine interaction or dosing advice.

## 13. Success Criteria

1. A new user can register, complete onboarding and reach a populated Today page in under 2 minutes.
2. Two test accounts cannot see each other's data (verified by tests).
3. Attendance figures match hand-calculated examples for at least 5 test cases, including holidays and cancelled classes.
4. A sample typed prescription produces a correct reviewed list. Confirmed items create reminders with correct clock times from the user's meal times, and the uploaded file is verifiably not stored.
5. A downloaded .ics opens in a phone or desktop calendar with the correct time, recurrence and alert.
6. Medicine stock decreases on "done" and triggers the low-stock warning and nudge.
7. Every MVP page has working loading, empty and error states.
8. The README, API list and AI-usage log are complete, and the developer can explain each part.
9. Registration works with the answer Yes and with the answer No, and is rejected when the age question is not answered (covered by tests).
10. The medical endpoints return 403 for a user who is not an adult (covered by a test of the age middleware).

## 14. Known Limitations

This is the single list of known limitations; the other documents and the README point here.

**Not built (future scope):**

- **Browser notifications (FR3.5).** Cut for time. Alerts come only from the .ics calendar file: the user adds a reminder to their calendar from its detail view, and the calendar app gives the alert.
- **F7 timetable from a photo** and **F8 weekly report.**
- **Account deletion** [A9]. There is no delete endpoint or button.
- **Settings editing.** The Settings page shows only the Account card (name, email, Log out). Meal times, profiles, threshold and time zone can be changed only through the API (`PATCH /api/users/me`), although the onboarding screens say they can be changed in Settings. There is no theme switch: dark mode follows the system setting automatically.
- **Rate limit on register.** Only login and prescription reading are rate-limited.
- **Desktop two-column layout**, except on Today. Every other page, Attendance included, stays a single column on desktop.
- **Subject colour.** Subjects have a name only.

**Other limitations:**

- Handwritten or low-quality prescriptions may be misread. That is why review and edit is mandatory. The app does not guarantee accuracy.
- One-time reminders use the browser's time zone: the form turns the picked date and time into an exact moment with the browser's zone, not the zone saved on the account. Recurring reminders use the saved zone.
- Passwords are limited to 72 characters, but bcrypt reads only the first 72 bytes. A password with non-English characters (which take more than one byte each) can pass 72 bytes, and anything after the 72nd byte is ignored.
- The format of `JWT_EXPIRES_IN` is not checked at startup, only that it is set. A wrong value shows up as an error when a user registers or logs in.
- Not medical advice. The app does not check doses, interactions or allergies.
- Timetable and attendance assume a fixed weekly pattern. One-off schedule changes are handled manually by marking classes cancelled.
- "Can skip" and "must attend" figures are based on the classes held so far, not on the whole semester.
- AI extraction needs an internet connection and a third-party API (Gemini free tier, which has usage limits), and may be slower or unavailable at times.
- Single time zone per user. No offline use.
- On the Gemini free tier, Google may use submitted content and responses to improve its products, and human reviewers may read them. During development and the demo, only sample or fake prescriptions are used, never real patient documents.
- The age answer is self-declared and not verified. Verified parental consent for users under 18 is not implemented; a real launch would need it under data-protection law for children's data.

## 15. Decisions and Assumptions: Resolved

**Decisions (approved and built into the text above):**

- **D1** Google Gemini (free tier), called only from the backend: FR6.2, section 9.
- **D2** Low-stock warning at 3 days or fewer: FR3.6.
- **D3** Prescription file in memory only, with a "file deleted" line in the UI: FR6.6.
- **D4** JWT in an httpOnly cookie: section 5, Security.
- **D5** F7 before F8, both only after the MVP is tested: F7, F8, section 11. Neither was built.
- **Time handling** Date-only values as "YYYY-MM-DD" strings in the user's time zone, exact moments in UTC, time zone saved at signup: section 5.
- **Semester dates removed** Former A3 and FR4.4. canSkip and mustAttend use the classes held so far: FR4.4.
- **A9** Account deletion stays, at the lowest priority: sections 6 and 11. Not built.
- **FR3.5** Cut for time: the .ics calendar alert is used instead (section 14).
- **AI privacy note** Free-tier data use, sample documents only, paid tier for real deployment, upload-screen notice: sections 5, 9 and 14, FR6.8.
- **All ages, AI feature 18+** Open to all ages. Registration asks a required Yes/No question "Are you 18 or older?"; only prescription reading is limited to adults, because the Gemini API terms require it: section 1, FR1.5, FR6.9, sections 8, 10, 13 and 14.

**Assumptions still standing:**

- [A1] Streaks are computed from logs, not stored.
- [A2] One .ics file per reminder, with a recurrence rule and an alarm at the event time.
- [A4] The 75% threshold is the default and can be edited (through the API; no Settings field yet).
- [A5] "Behind pace" uses a fixed 7:00–22:00 day window.
- [A6] Upload limit is 5 MB, one file at a time.
- [A7] Meal-time offsets are 30 minutes before or after, and bedtime defaults to 22:00.
- [A9] Account deletion is planned for Settings, because the app holds health data (lowest priority; not built).
- [A10] English-only interface and prescriptions.
