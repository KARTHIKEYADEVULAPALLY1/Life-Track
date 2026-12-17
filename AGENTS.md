# AGENTS.md: Rules for Coding Agents

LifeTrack is a MERN app built by one developer who must be able to explain every line in an interview. Write the simplest code that works.

## Source of truth

Read before coding: `docs/PRD.md` (behaviour), `docs/DESIGN.md` (UI), `docs/ARCHITECTURE.md` (structure), `docs/DATABASE.md` (models), `docs/API.md` (endpoints). If the docs and a request disagree, or a doc is unclear, stop and ask. Do not guess.

## Before you change anything

1. Inspect the existing code for the area you are touching.
2. Reuse existing components, utils and services before creating new ones.
3. Change only what the task needs. No unrelated refactors, renames or formatting.

## Code

- JavaScript only, no TypeScript. Node.js 22 or newer.
- `camelCase` for variables, functions and files; `PascalCase` for React components and Mongoose models.
- Small functions that do one thing, with names that say what they do. Prefer plain, readable code to clever code.
- Comment only where the reason is not obvious from the code.
- Folder structure exactly as in ARCHITECTURE.md section 4.
- Layers: routes → controllers → services/utils → models. Controllers hold no rules and never touch models. Services never see `req` or `res`. Utils are pure functions.
- Every JSON response is `{ success, data, message }`, sent through the shared response helper.
- Styling: plain CSS with the tokens in DESIGN.md (variables + CSS modules). No raw colour values in components.

## Dependencies

Use only the packages listed in ARCHITECTURE.md section 1. For anything else, ask first and say why it is needed.

## Validation and errors

- Validate every input at the API boundary with express-validator, using the rules in API.md.
- Throw `AppError` with a status code and a message the user can read. One central error handler turns errors into responses.
- No silent catches: never an empty `catch`, never swallow an error to make something appear to work.

## Security

- Secrets only in `.env`. Never commit `.env`; keep `.env.example` up to date with placeholders.
- The user id comes only from the session, never from the body, query or path.
- Every database query is filtered by the signed-in user. Another user's document is a 404.
- Gemini is called only from the server. The uploaded file stays in memory and is never written to disk, the database or a log.
- Never log request bodies, cookies, medicine names or file contents.

## Testing

- Pure logic lives in utils and has unit tests (Jest).
- Endpoints are tested with Supertest and mongodb-memory-server; Gemini is stubbed.
- Never weaken, skip or delete a test to make it pass. If a test looks wrong, say so and ask.
- Report results as they are, including failures.

## Docs and Git

- When behaviour changes, update the relevant doc in the same task.
- Keep changes small and focused: one task, one purpose.
- Do not commit. After each task, suggest a commit message (`feat: …`, `fix: …`, `test: …`, `docs: …`).

## Commands

The development machine is Windows. Every command you give must work in PowerShell: no `&&`, no inline `VAR=value command`, no Unix-only tools. Inside a PowerShell command, wrap inline scripts in single quotes.

## After every task

Explain in simple words:

1. **What was built**: the files added or changed.
2. **How it works**: the flow, step by step, in plain language.
3. **How to test it manually**: the exact steps and PowerShell commands, and what the developer should see.
4. **Suggested commit message.**
