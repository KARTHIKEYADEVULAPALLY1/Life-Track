# Code0 Development Log

## 1. PRD creation
- Prompt used: PRD prompt with full LifeTrack scope and 72-hour constraint
- What Code0 produced: Complete PRD with user stories, requirements, states, success criteria, and 5 decisions for my approval
- What I checked myself: Read every section; found that it stored all dates in UTC, which would put a 1 AM IST habit log on the previous day and break streaks and attendance
- What I changed: Date-only values stored as "YYYY-MM-DD" in the user's time zone; exact moments in UTC. Also removed semester dates to cut scope
- Outcome: PRD v1.2 approved and saved as docs/PRD.md

## 2. AI provider privacy check
- Prompt used: Asked Code0 to apply my decision to use Google Gemini
- What Code0 produced: Flagged that the Gemini free tier may use submitted content to improve Google's products
- What I checked myself: Read Google's Gemini API terms: free-tier content may be used to improve Google products and seen by human reviewers; paid tier is excluded; the API must not be used to give medical advice; users must be 18+
- What I changed: Sample prescriptions only during the demo, upload-screen disclosure (FR6.8), paid tier for real deployment, 18+ checkbox at signup (FR1.5)
- Outcome: Privacy and age requirements added to the PRD

## 3. Tool setup issue
- Problem: Code0 couldn't write files ("no project folder open, no repository indexed"), and a test request hung for 36 minutes in an old session
- What I did: Opened the project folder, pushed it to GitHub, added the repo with "Code Zero: Add a Repository to Your Team's Graph", started a fresh chat
- Outcome: Code0 read docs/PRD.md and created a test file successfully

## 4. Design system with verified accessibility
- Prompt used: DESIGN.md prompt (colours per category, light/dark mode, components, page layouts)
- What Code0 produced: docs/DESIGN.md plus a script computing WCAG contrast ratios for every colour pair
- What I checked myself: Reviewed the results: 53/53 pairs pass (lowest text pair 4.99 vs 4.5 minimum); all 9 PRD pages and all 9 components covered
- Issue found: CodeZero's automatic verification ran the PowerShell script in cmd and failed with "ForEach-Object not recognized". This was a tooling issue, not a design failure, so I committed manually
- Outcome: Accessible colour system ready for implementation

## 5. Architecture, database and API docs with independent review
- Prompt used: Merged prompt for ARCHITECTURE.md, DATABASE.md and API.md with fixed stack decisions
- What Code0 produced: Three consistent docs, then asked a second agent (PR Reviewer) to cross-check them
- What the review caught: timetable example on the wrong weekday; new reminders showing past doses as "missed";
  schedule edits turning past marks into "missed"; no way to express bedtime doses; no server rule for
  hand-added medicine times (fixed with GET /api/medical/suggest-times); Node 20 past end of life
- What I checked myself: Read the fixes and confirmed my fixed decisions (cookie auth, date strings,
  server-only Gemini) were unchanged
- Outcome: Docs approved and committed; build can start from a consistent spec

## 6. Project skeleton, security review and a Windows block
- What Code0 produced: Express 5 server, React + Vite client, design tokens, navigation shell, 14 tests
- Issue: Windows Smart App Control blocked Rollup's native file, so Vite couldn't build
- My decision: Code0 refused to bypass the security control; I chose Rollup's official WebAssembly build over disabling Smart App Control (which can't be re-enabled without resetting Windows)
- Security review caught: DB password could appear in start-up logs; .env.example placeholders were accepted as real secrets; some request errors could log user input. All fixed with tests
- Outcome: Working, tested skeleton; AGENTS.md added so later tasks follow the same rules

## 7. Local environment setup
- Problem: Server wouldn't start. .env was in the project root instead of server/, then only had 2 of 9 variables, then port 5000 was held by an old server process
- What helped: Code0's start-up check listed exactly which variables were missing, by name only (never values)
- What I did: Moved .env into server/, added the missing variables, found and stopped the old process holding port 5000 (Get-NetTCPConnection, then Stop-Process)
- Outcome: Server listening on 5000, MongoDB Atlas connected

## 8. Debugging: health check showed "Not reachable" while the server was up
- Symptom: server logged 200 then 304 for /api/health, but the page said "Not reachable"
- How I narrowed it down: server running, direct URL worked, so the problem was between client and server
- Code0's root cause and fix: Express adds an ETag to every response and answers a repeat request that sends
  If-None-Match with "304 Not Modified" and an empty body. The fetch wrapper expects a successful status with
  a JSON body, so it treated the 304 as a failure. Fix: a noStore middleware on /api removes If-None-Match and
  If-Modified-Since and sends Cache-Control: no-store; ETags are switched off; the fetch wrapper asks with
  cache: 'no-store'. Switching off ETags alone was not enough: the new test showed Express still answers
  "If-None-Match: *" with a 304. Code0 confirmed the 304 over HTTP through the Vite proxy but could not run a
  browser on this machine, so the on-screen check was mine
- What I verified: hard refresh shows "Connected", server logs 200, new test passes

## 9. Authentication and onboarding (tests written first)
- What Code0 produced: register/login/logout, httpOnly cookie sessions, onboarding with presets, route guards, 108 tests
- How it was verified: a Test Writer agent drafted tests from API.md before the code existed; PR and Security Reviewers then read the result
- Bugs caught: the Reminder model rejected all non-medicine reminders (caught by tests); partial settings save reset meal times; presets could be created twice on a retry; onboarding got stuck after a 409
- Decision: bcryptjs instead of bcrypt to avoid Windows blocking native files
- Note: CodeZero committed all 7 auth tasks as one commit (1e0dbf3, 55 files)
- Open: npm audit shows 2 critical advisories in the MongoDB driver used by Mongoose 8; upgrading to Mongoose 9 next
- What I verified: registered, onboarded, logged out and in, checked the 18+ and duplicate-email errors in the browser

## 10. Security upgrade: Mongoose 8 to 9
- Why: npm audit showed 2 critical advisories in the MongoDB driver used by Mongoose 8, in code that ships
- What Code0 did: upgraded to Mongoose 9.13.6; confirmed models and services needed no changes
- Problem found: 84 of 108 tests failed; the new driver loads Node's os module with a dynamic import() that
  Jest rejects. Fixed with the driver's official runtimeAdapters option in the test helper only
- Git issue: the work was done in a separate CodeZero workspace branch; I had it pushed, merged it into
  main myself, re-ran all 108 tests locally and deleted the extra branch
- What I verified: 108/108 tests pass, production audit 0 vulnerabilities, login works against Atlas

## 11. Opening the app to all ages
- Decision: I wanted LifeTrack useful for all age groups, not only adults
- Constraint I checked: Gemini API terms require users of the AI feature to be 18+
- What Code0 built: a required Yes/No age question at signup (both answers allowed), a requireAdult
  middleware returning 403 for the AI prescription feature, a client guard hiding the upload page from
  under-18s, and updated docs and tests (113 passing)
- Known limitation added: verified parental consent for under-18s is not implemented
- What I verified: build passes; registered with Yes and with No and checked the upload page is only reachable for adults

## 12. Habits
- Built: 6 endpoints, pure streak function (14 unit tests), Habits page with one-tap +1, Undo and corrections; 206 tests passing
- Caught: Mongoose 9 rejected the atomic "add and keep between 0 and max" update until updatePipeline was enabled; 6 simultaneous taps all counted (tested)
- I verified: added, logged, undid, corrected and deleted a habit in the browser

## 13. Reminders
- Built: 8 endpoints, recurrence/stock/.ics utils with unit tests (incl. a daylight-saving case), Reminders page with Done/Skip/Undo, stock and calendar export; 303 tests passing
- Caught: the real ics package writes the alert as TRIGGER:-PT0S, so Code0 corrected its own new test; simultaneous taps record one mark, never a 409 (tested)
- Decision: browser notifications cut for time; the .ics calendar alert covers closed-app reminders (PRD section 14)
- I verified: medicine reminder, Done/Undo stock change, low-stock badge and .ics import in the browser

## 14. Attendance
- Built: 5 models, pure attendance maths (canSkip, mustAttend, simulate) with hand-worked tests, every endpoint in API.md 6–10, Attendance page with timetable, holidays, exams and what-if planner; 429 tests passing
- Caught: Code0 had hand-worked one expected value wrongly (mustAttend 5, correct 10) and fixed the test; I re-checked it with the formula n ≥ (T×held − attended) ÷ (1 − T)
- Decision: desktop two-column layout skipped for time (single column)
- I verified: subjects, timetable, marking with Undo, percentage change and what-if planner in the browser

## 15. Prescription reading (Gemini)
- Built: file type checked from bytes, memory-only upload, Gemini client with 20 s timeout and one attempt, AI output validated row by row as untrusted input, meal-time conversion, review-before-save flow; 503 tests passing
- Safety: extract never writes to the database (a test counts every collection before and after); adults with the Medicine profile only; 5 readings per hour
- I verified: uploaded a fake typed prescription, checked the suggested times against my meal times, edited a row, confirmed, and saw the reminders created

## 16. Today dashboard (built with Claude)
- Built: GET /api/dashboard/today reusing the existing services, pure nudge rules with unit tests, new Today page with one-tap actions and Undo; 526 tests passing
- Issue: Claude's working copy was 18 commits behind main; I pushed my local work and had it update before building. Merged into main via pull request #1
- I verified: habit +1 and Undo, class marking, reminder Done and the low-stock nudge on the Today page

## 17. Debugging Gemini: "Try again later" on every upload
- Symptom: every prescription upload returned 502 "Try again later", with no reason shown
- How I narrowed it down: a plain fetch to the Gemini REST API returned STATUS 200, so key, model and network worked;
  the app's SDK-based script printed nothing, so I had the SDK replaced with a direct fetch (one dependency fewer)
- Still failing, so I added a development-only log line (never the key or file). It showed: 404 model not found
- Root cause: a trailing space in GEMINI_MODEL in server/.env
- Prevention: the server now refuses to start if GEMINI_MODEL has spaces, quotes or a models/ prefix (555 tests)
- I verified: uploaded a fake prescription, reviewed the times, confirmed, and saw the reminders created

## 18. README, docs cleanup and screenshots (built with Claude)
- Built: README with setup, run, screenshots, API overview, testing, known limitations, AI usage and security sections; docs updated so nothing unbuilt is described as built (browser notifications, timetable photo, weekly report, account deletion)
- Screenshots: 7 pages captured from the seeded demo account and added to docs/screenshots
- Issue: screenshot names didn't match the README (capital letters and a typo), so the images didn't show on GitHub; I renamed them to lowercase
- I verified: read the README myself and checked the screenshots display on GitHub