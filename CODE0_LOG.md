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

## 5. Architecture, database and API docs with independent review
- Prompt used: Merged prompt for ARCHITECTURE.md, DATABASE.md and API.md with fixed stack decisions
- What Code0 produced: Three consistent docs, then asked a second agent (PR Reviewer) to cross-check them
- What the review caught: timetable example on the wrong weekday; new reminders showing past doses as "missed";
  schedule edits turning past marks into "missed"; no way to express bedtime doses; no server rule for
  hand-added medicine times (fixed with GET /api/medical/suggest-times); Node 20 past end of life
- What I checked myself: Read the fixes and confirmed my fixed decisions (cookie auth, date strings,
  server-only Gemini) were unchanged
- Outcome: Docs approved and committed; build can start from a consistent spec
