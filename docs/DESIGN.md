# LifeTrack: Design System

**Source of truth for visual design and UX.** Product behaviour comes from [PRD.md](PRD.md); where the two disagree, the PRD wins and this file is corrected.
**Styling:** plain CSS, CSS variables for every token, CSS modules per component. No UI framework, no icon font, no web fonts.

---

## 1. Visual Direction and Principles

**Direction: a paper planner.** A warm off-white page, near-black ink, flat cards with a hairline border. It should feel like a well-kept notebook, not a dashboard product.

1. **One tap for the daily action.** Logging water, marking a class and marking a tablet taken never open a form or a modal. The control sits on the row itself.
2. **Today first.** Whatever is due now comes before history, charts and settings.
3. **Calm.** Colour is used for category and status only. One screen never shows more than one filled primary button.
4. **Status is always written.** Every state has an icon and a word as well as a colour.
5. **Same job, same component.** If two things behave alike they look alike. No one-off styling in page files.

**Not allowed:** gradients, glass or blur effects, glow, coloured shadows, decorative illustrations, emoji as icons, centred marketing-style hero blocks, more than one elevation level, pill-shaped primary buttons.

## 2. Colour

Components use token names only, never raw values. Each token has a light and a dark value (section 3).

### Base tokens

| Token | Light | Dark | Use |
|---|---|---|---|
| `--color-bg` | #F6F4EF | #14130F | Page background |
| `--color-surface` | #FFFFFF | #1E1C18 | Cards, sheets, inputs, nav |
| `--color-sunken` | #EFECE5 | #2A2722 | Progress track, skeletons, neutral badge, pressed state |
| `--color-border` | #DAD5CA | #3A362F | Card and divider hairlines |
| `--color-border-strong` | #857E71 | #8A8376 | Input and control outlines |
| `--color-text` | #1D1B17 | #F1EEE7 | Body text, headings, icons, focus ring |
| `--color-text-muted` | #5C574E | #B0A99B | Secondary text, hints, units |
| `--color-action` | #1D1B17 | #F1EEE7 | Primary button fill |
| `--color-on-action` | #FFFFFF | #14130F | Text on the primary button |

The primary action is ink, not a brand accent, so nothing competes with the category colours.

### Category tokens

Each category has a **strong** tone (icon, label text, progress fill, left edge of a card) and a **tint** (badge and chip background). Text on a tint always uses the same category's strong tone.

| Category | Covers | Strong (light / dark) | Tint (light / dark) | Icon |
|---|---|---|---|---|
| `habits` | Daily habits | #1B6E49 / #6FCF9B | #E3F1E9 / #1D3327 | Repeat circle |
| `classes` | Timetable, attendance, exams | #2B5FB3 / #8DB4F2 | #E2EAF7 / #1E2B42 | Book |
| `medicine` | Medicine reminders, prescription upload | #7446AE / #C0A2EE | #ECE4F6 / #2E2542 | Capsule |
| `care` | Skincare and haircare reminders | #A8346A / #F09CC0 | #F7E3EC / #40202F | Droplet |
| `bookings` | Booking reminders | #0E6F7A / #6CCAD6 | #DDF0F2 / #173438 | Ticket |
| `neutral` | Gym and "other" reminders | #5C574E / #B0A99B | #EFECE5 / #2A2722 | Dumbbell / dot |

Token names follow the pattern `--color-cat-<category>` and `--color-cat-<category>-tint`. A component receives a category name and reads both tokens from it.

### Status tokens

| Status | Strong (light / dark) | Tint (light / dark) | Always paired with |
|---|---|---|---|
| `success` | #1B6E49 / #6FCF9B | #E3F1E9 / #1D3327 | Check icon + word ("Done", "Attended") |
| `warning` | #8A5A00 / #E5B55A | #F6EBD2 / #3A2E14 | Triangle icon + word ("Low stock", "Below 75%") |
| `danger` | #B3261E / #F2928A | #F9E4E2 / #42211E | Circle-cross icon + word ("Missed", "Absent", error text) |

Success shares the habits green on purpose: both mean "target met". Neutral states (skipped, cancelled, pending) use `--color-text-muted` on `--color-sunken`.

## 3. Light and Dark Mode

- Both modes use the same token names; only the values change. No component contains a mode-specific rule.
- Default follows the system setting. A manual choice (System / Light / Dark) in Settings overrides it and is remembered on the device. *This control is a design addition and is not in the PRD; drop it first if time is short.*
- Dark mode is not an inversion: surfaces get lighter as they come forward (bg, then surface, then sunken), and category tones are lightened rather than saturated.
- Borders, not shadows, separate surfaces in both modes.

## 4. Typography

**Font:** the system UI font stack (system-ui, Segoe UI, Roboto, sans-serif). Nothing is downloaded.

| Token | Size / line height | Weight | Use |
|---|---|---|---|
| `--text-xl` | 28 / 34 | 600 | Page title, big numbers (attendance %, countdown days) |
| `--text-lg` | 20 / 26 | 600 | Section headings, card titles on desktop |
| `--text-base` | 16 / 24 | 400 | Body, input text, row titles (600 when a title) |
| `--text-sm` | 14 / 20 | 400 | Secondary lines, labels, button text (600) |
| `--text-xs` | 13 / 18 | 500 | Badges, nav labels, captions |

Rules:
- Sizes are set in rem so the user's browser text size is respected.
- Input text is never below 16 px (prevents zoom on phones).
- All counts, percentages, times and countdowns use tabular numerals so they do not shift as they change.
- Two weights only: 400 and 600 (500 for the smallest size). No italics, no uppercase labels, no letter-spacing changes.
- Sentence case everywhere, including buttons and headings.

## 5. Spacing and Layout

**Spacing scale (4 px base):** `--space-1` 4 · `--space-2` 8 · `--space-3` 12 · `--space-4` 16 · `--space-5` 24 · `--space-6` 32 · `--space-7` 48. No other values.

| Rule | Value |
|---|---|
| Page side padding | 16 (phone), 24 (tablet and up) |
| Content width | 100% up to 560 on phone and tablet; up to 960 on desktop |
| Gap between cards | 12 |
| Gap between sections | 24, with a section heading above each |
| Card padding | 16 |
| Minimum touch target | 44 × 44, with at least 8 between adjacent targets |
| Radius | 8 for controls, 12 for cards and sheets, full for badges and progress bars |
| Border | 1 px `--color-border`; controls use `--color-border-strong` |
| Elevation | One shadow token, used only by modal, sheet and toast |

Every page has the same frame: page title (and at most one action) at the top, sections below, navigation fixed at the bottom or side.

## 6. Components

Each component is one CSS module. Variants are listed here; anything not listed is not allowed.

### Card
- Surface background, 1 px border, 12 radius, 16 padding. No shadow.
- **Row card** (the default): icon or category edge on the left, title and one secondary line in the middle, one action on the right. The whole daily list is built from this.
- A category is shown by a 4 px left edge in the strong tone plus the category icon.
- Tapping the body opens detail or edit; the right-hand action is a separate target and never opens anything.

### One-tap actions (inside a row card)
- **Stepper:** a 44 px "+1" button (label uses the unit, e.g. "+1 glass"). A long-press or the detail view offers correction (−1, set exact count).
- **Check button:** a 44 px outlined circle that fills with a check when done. Used for reminders.
- **Status choice:** three adjacent 44 px buttons with icon and word (Attended / Absent / Cancelled). The selected one is filled with its status tint and shows its icon; tapping it again clears it.
- Every one-tap action updates the screen at once and shows an Undo toast.

### Progress bar
- 8 px high, full radius, track `--color-sunken`, fill in the category strong tone.
- Always accompanied by text: "5 of 8 glasses". The bar never appears alone.
- At target the fill stays the category colour and a check icon with "Done" replaces the count hint.
- The attendance bar adds a 2 px tick at the threshold (75% by default) with the threshold value written beside it.

### Button
| Variant | Look | Use |
|---|---|---|
| Primary | `--color-action` fill, `--color-on-action` text | The one main action of a screen or sheet |
| Secondary | Surface fill, strong border, ink text | Other actions |
| Quiet | No border, ink text, underlined on hover | Low-emphasis actions (Skip, Cancel, Retry inline) |
| Danger | Surface fill, danger border and text | Delete, log out of all, delete account |

- Height 44 (36 allowed only for inline actions inside a dense desktop table), radius 8, text `--text-sm` 600.
- Full width on phones inside forms and sheets; natural width elsewhere.
- States: hover (sunken overlay), pressed (darker), focus (ring), disabled (50% opacity, not focusable), loading (spinner replaces the icon, label stays, width does not change).
- Icon-only buttons need an accessible name and a tooltip on desktop.

### Form field
- Order top to bottom: label, optional hint, control, error message.
- Label is always visible, `--text-sm` 600. Placeholders are never used as labels.
- Control: 44 high, surface fill, 1 px strong border, 8 radius, 16 px text.
- Error: border turns danger, and a line with the danger icon and a specific message appears below. The message says what to do ("Enter a time between 00:00 and 23:59").
- Required fields are the default; optional ones say "(optional)" in the label.
- Use native controls for time, date, number, select and checkbox; style only their frame.
- Checkbox and radio rows are 44 high and the whole row is the target.

### Modal
- Phone: a bottom sheet, full width, 12 top radius, drag handle, scrolls inside, primary action pinned at the bottom.
- Tablet and desktop: a centred dialog, max width 480.
- Used only for create/edit forms and confirmations. Never for one-tap daily actions and never stacked.
- Has a title, a close button, closes on Escape and on backdrop tap (confirmations with unsaved input ask first). Focus is trapped inside and returns to the opener on close.
- Destructive confirmation names the thing and the consequence ("Delete Water? Its logs and streak are removed.") and its button repeats the verb ("Delete habit").

### Toast
- One at a time, above the bottom nav on phones, bottom-left on desktop. Surface in the opposite mode (ink background, light text) so it stands out without colour.
- Short text plus at most one action (Undo, Retry). Stays 5 seconds; stays until dismissed when it carries an error.
- Announced to screen readers (polite for success, assertive for errors).
- Never the only place an error is shown for a form; field errors stay on the field.

### Notice
- An inline, full-width block with an icon, text, and an optional action. Tint background, strong-tone icon, ink text.
- Variants: info (neutral), warning, danger. Used for the "Not medical advice" and Gemini notices, the low-stock warning and form errors. (The offline banner and notification-permission note were planned but are not built.)
- Legal and privacy notices are never dismissible and never collapsed.

### Nudge
- A row card with a status icon, one sentence, and one action that goes straight to the fix ("3 glasses behind" → "+1 glass"; "Maths at 72%" → "Open planner").
- At most three shown on Today, ordered: overdue reminder, low stock, attendance below buffer, habit behind pace.

### Empty state
- Left-aligned inside the section it replaces: one sentence saying what is missing, one primary or secondary button to fix it. A single 24 px category icon is allowed; no illustration.

### Badge
- 24 high, full radius, `--text-xs`, tint background with strong-tone text, optional 14 px icon.
- Category badges show the category name. Status badges show the status word (Done, Skipped, Missed, Attended, Absent, Cancelled, Low stock).
- Not interactive. A filter that looks like a badge is a **chip**: 36 high with a 44 hit area, with a check icon and a strong border when selected.

### Countdown card
- A compact card: big number in `--text-xl` tabular numerals, unit below ("days"), then the title and the date.
- "Today" and "Tomorrow" replace 0 and 1. Past dates are removed, not shown as negative.
- Category edge as on any card (classes for exams). Three days or fewer adds a warning badge "Soon".
- Shown in a horizontally scrolling row on phones and a grid on desktop.

### Skeleton
- Grey blocks in `--color-sunken` matching the shape of the real card (same height, same count where known, otherwise three). No shimmer under reduced motion.

## 7. Navigation and Forms

### Navigation
- **Phone and tablet:** fixed bottom bar, 56 high plus the device safe-area inset. Items: Today, Habits, Reminders, Attendance, Settings. Attendance appears only when the Student profile is on; the remaining items spread evenly.
- **Desktop (1024 and up):** fixed left sidebar, 240 wide, same items in the same order, app name at the top, Log out at the bottom.
- Every item has an icon and a visible label. The current item is shown by ink colour, 600 weight and a 3 px indicator bar (top edge on the bottom bar, left edge on the sidebar), not by colour alone.
- Upload Prescription is not a nav item. It is reached from the Reminders page header and from the medicine section on Today, and only when the Medicine profile is on. Weekly Report is not built (future scope).
- Sub-pages (edit, review, planner) show a back button and the page title at the top; the bottom bar stays visible except inside a sheet.
- Register, Login and Onboarding have no navigation.

### Forms
- One column, always. Fields in the order the user thinks of them; related fields grouped under a small heading.
- Validate on blur and on submit, never on every keystroke. On a failed submit, focus moves to the first invalid field.
- The primary button stays enabled; pressing it with errors shows them. While saving, it shows the loading state and the form is not cleared.
- A failed save keeps everything the user typed and shows a danger notice above the button with Retry.
- Create and edit use the same form. Delete lives at the bottom of the edit form as a danger button.
- Times use the native time control; days of the week are seven chips (M T W T F S S, with full names as accessible labels).

## 8. Loading, Empty and Error States

Every data section has all four states designed: loading, empty, error, ready. Rules:

- **Loading:** skeletons for lists and cards; a spinner only inside buttons and for the prescription read. Nothing shows for the first 200 ms, to avoid a flash.
- **Empty:** the empty-state component in place of the list.
- **Error:** a danger notice in place of the section, with Retry. Other sections on the page keep working.
- **No data for a number:** show "—", never 0%, NaN or a blank.
- **Offline or server error:** one notice pinned under the page title on every page until the connection returns.

| Area | Loading | Empty | Error |
|---|---|---|---|
| Today | Skeleton cards per section | "Nothing planned today. Add a habit or reminder." | "Couldn't load today." + Retry |
| Habits, Reminders | Skeleton list | Prompt to add the first item, or to turn on a profile | Section notice + Retry; form errors per field |
| Attendance | Skeleton | "Add your timetable to see attendance."; a subject without records shows "no classes yet" | Retry; stats show "—" |
| Prescription upload | Spinner with "Reading your document…" and a note that it can take up to 20 seconds | Not applicable | Wrong type or over 5 MB: message on the file field. Unreadable: "We couldn't read this clearly. Add manually." Service down: "Try again later." |
| Auth | Button loading state | Not applicable | Wrong credentials and duplicate email as a notice above the button; missing age confirmation on the checkbox; expired session returns to Login with a notice |
| Notifications | Not built (PRD FR3.5) | — | — |

## 9. Interactions and Motion

- **Durations:** 120 ms for colour and press feedback, 200 ms for sheets, toasts and progress-bar fill. One easing curve (ease-out). Nothing longer, nothing looping except the spinner.
- **Allowed motion:** press feedback, progress fill growing, sheet sliding up, toast fading in, check mark appearing. Nothing else moves: no page transitions, no celebration effects, no bouncing counters.
- **Optimistic updates:** a one-tap action changes the screen at once. If the save fails, the change is reverted and an error toast with Retry is shown.
- **Undo instead of confirm:** reversible actions (log, mark done, mark attended, skip) show an Undo toast. Only deletion asks for confirmation.
- **Reduced motion:** when the system setting is on, all transitions are removed and the spinner is replaced by static "Loading…" text.
- **Hover** is an enhancement only; nothing is revealed on hover that is not reachable by tap and keyboard.

## 10. Responsive Behaviour

Mobile-first: base styles are for phones; larger layouts are added at two breakpoints.

| Range | Layout |
|---|---|
| Below 720 (phone) | One column, bottom nav, modals as bottom sheets, countdowns scroll sideways, buttons full width in forms |
| 720 to 1023 (tablet) | One column at 560 centred, bottom nav, modals as centred dialogs, countdowns in a grid |
| 1024 and up (desktop) | Sidebar, content up to 960. Today uses two columns; every other page stays one column (a two-column Attendance layout was planned and is not built); forms stay one column at 560 |

- Supported from 320 px wide. No horizontal page scroll at any width; only the countdown row and wide tables scroll inside themselves.
- Tables (timetable, review rows) become stacked cards below 720.
- Layout responds to width only; nothing is hidden on phones that exists on desktop.

## 11. Accessibility

Target: WCAG 2.1 AA.

- **Contrast:** text at least 4.5:1; large text, icons, control borders and progress fills at least 3:1. Section 13 lists every approved pair; a pair not in that table is not used.
- **Focus:** a 2 px ring in `--color-text` with a 2 px offset on every interactive element, shown for keyboard focus. Never removed.
- **Keyboard:** everything works with Tab, Shift+Tab, Enter, Space and Escape, in visual order. A "Skip to content" link is the first focusable item.
- **Labels:** every input has a visible label tied to it; every icon-only button has an accessible name; errors are tied to their field and announced.
- **Not colour alone:** category = colour + icon + name. Status = colour + icon + word. Selected = fill + icon or border. Progress = bar + text.
- **Targets:** 44 × 44 minimum.
- **Structure:** one page title per page, headings in order, lists marked up as lists, nav landmarks for the bottom bar and sidebar.
- **Zoom:** usable at 200% text size and at 320 px width without loss of content.
- **Time limits:** toasts with an action stay long enough to reach by keyboard, and the same action is available on the row afterwards.

## 12. Page Layouts

All pages use the frame from section 5. Listed top to bottom.

### Register / Login
- Centred single column, max 400, no navigation. App name and tagline ("Less typing, more tracking."), then the form, then a link to the other page.
- Register: name, email, password (with show/hide), required Yes/No question "Are you 18 or older?" (two radio options, both allowed), primary "Create account".
- Login: email, password, primary "Log in".
- Errors as in section 8.

### Onboarding
- Two steps with a "Step 1 of 2" text indicator and a back button on step 2. No navigation.
- Step 1: three time fields (Breakfast, Lunch, Dinner) with sensible defaults filled in, and a hint that they can be changed in Settings.
- Step 2: four profile cards (Student, Medicine, Skin & Hair, Fitness) as multi-select check cards, each with one line saying what it adds. Primary "Finish" lands on Today.

### Today
- Title: "Today" with the date below it. No header action (the planned Weekly Report link is not built).
- Sections in order, each hidden when the user has nothing in it:
  1. **Nudges** (max three).
  2. **Habits:** row cards with progress bar, count text, streak, and the stepper.
  3. **Classes** (Student profile): row cards with time, subject and the status choice.
  4. **Reminders:** today's occurrences in time order with category edge, check button, and "Skip" as a quiet action. Past unmarked ones carry a "Missed" badge; medicine rows show stock when low.
  5. **Coming up:** countdown cards for exams and one-time reminders.
- If every section is empty: the Today empty state.
- Desktop: habits and reminders in the left column; classes, nudges and countdowns in the right.

### Habits
- Title "Habits", header action "Add habit".
- List of habit row cards as on Today, plus the current streak ("6-day streak") and a quiet "Edit" target on the card body.
- Add and edit in a modal: name, unit, daily target. Delete at the bottom of edit.
- Correcting a count is done in the edit view of today's log, not on the list.

### Reminders
- Title "Reminders", header actions "Add reminder" and, with the Medicine profile, "Upload prescription".
- A scrolling row of filter chips: All, Medicine, Care, Gym, Bookings, Other.
- Two groups: "Today" (occurrences with check button and Skip) and "All reminders" (each reminder once, with its schedule in words, e.g. "Every day at 08:30 and 20:30").
- Reminder detail: schedule, notes, recent occurrences with status badges, medicine stock with days left, and actions "Download .ics", "Edit", "Delete".
- Add and edit form: title, category, type (Recurring / One-time as two radio cards), then the matching fields (times of day, day chips, start, optional end; or date and time), notes. Medicine adds dose, tablets per intake, current stock.
- A low-stock warning notice sits on the reminder row and its detail when stock covers three days or fewer.

### Attendance
- Shown only with the Student profile. Title "Attendance".
- Top: overall attendance card with the percentage in `--text-xl`, the attendance bar with threshold tick, and two plain sentences: "You can skip N more classes" and "Attend N more to reach 75%".
- Then four tabs (a scrolling row on phones): **Subjects**, **Timetable**, **Holidays**, **Exams**.
  - Subjects: one card per subject with the same percentage, bar and two sentences; "—" and "no classes yet" when empty; a warning badge below the buffer (78% by default). Each card has "What if I skip…".
  - What-if planner: a sheet with subject, a number stepper for N, and the result written as a sentence with the resulting percentage and a status badge. It changes nothing; it has no save button.
  - Timetable: classes grouped by weekday as row cards (time, subject); "Add class" form with subject, day, start, end.
  - Holidays: list of dates or ranges with labels; add form with start, optional end, label.
  - Exams: countdown cards; add form with subject and date.
- Desktop: overall card and subjects on the left, the selected tab's editor on the right.

### Upload Prescription
- A three-step page with a text step indicator: Upload, Review, Done. Back button; bottom nav visible.
- **Upload:** two notices first and always visible: the info notice that the document is sent to Google Gemini to be read, is not stored by LifeTrack, and should be a sample document during the demo; and "Not medical advice. Please follow your doctor's instructions." Then one file field (JPG, PNG or PDF, up to 5 MB) and primary "Read document". A quiet "Add medicines manually" link sits below.
- **Reading:** the page content is replaced by the spinner and "Reading your document…".
- **Review:** the "Not medical advice" notice, then one editable card per medicine: name, dose, times per day, before/after food per meal, duration in days, notes, and the calculated clock times shown as editable time chips. Each card has "Remove"; "Add medicine" below the list. Primary "Confirm and create reminders" is pinned at the bottom; nothing is saved before it is pressed, and the page says so.
- **Done:** a success notice with the number of reminders created, the line "Your file has been deleted. LifeTrack did not store it.", and a button to Reminders.
- Failure states as in section 8; each leads to the manual-add path.

### Settings
**Built:** only the Account card (name, email, "Log out"). Everything else below is the planned design and is not built (future scope, PRD section 14).
- Title "Settings". Sections as cards, in order: **Meal times** (three time fields), **Profiles** (four toggles; turning one off hides its features but says that data is kept), **Attendance threshold** (number field, Student only), **Notifications** (current permission state in words and an "Allow notifications" button; the denied note from section 8), **Appearance** (System / Light / Dark), **Account** (name, email, "Log out").
- **Delete account** sits last, alone, as a danger button with a confirmation modal that requires typing the email. Lowest build priority, as in the PRD.
- Each section saves on its own with its own button and its own success toast.

### Weekly Report (should have)
*Not built: future scope.*
- Title "This week" with previous/next week controls.
- Three cards, each with a one-line summary sentence above the chart: habit completion per day (bars), attendance per subject (horizontal bars with the threshold tick), reminders done vs skipped (two labelled bars).
- Charts use category strong tones, have axis labels and values written on or beside each bar, and each has a "Show as table" toggle.
- Empty: "Not enough data for this week yet."

## 13. Contrast Pairs

Every foreground/background pair the tokens may be used in. The contrast check reads this table; when a token value changes, change it here too.

| Pair | Foreground | Background | Minimum |
|---|---|---|---|
| Light: text on bg | #1D1B17 | #F6F4EF | 4.5:1 |
| Light: text on surface | #1D1B17 | #FFFFFF | 4.5:1 |
| Light: text on sunken | #1D1B17 | #EFECE5 | 4.5:1 |
| Light: muted on bg | #5C574E | #F6F4EF | 4.5:1 |
| Light: muted on surface | #5C574E | #FFFFFF | 4.5:1 |
| Light: muted on sunken | #5C574E | #EFECE5 | 4.5:1 |
| Light: on-action on action | #FFFFFF | #1D1B17 | 4.5:1 |
| Light: control border on surface | #857E71 | #FFFFFF | 3:1 |
| Light: control border on bg | #857E71 | #F6F4EF | 3:1 |
| Light: habits on surface | #1B6E49 | #FFFFFF | 4.5:1 |
| Light: habits on tint | #1B6E49 | #E3F1E9 | 4.5:1 |
| Light: habits fill on track | #1B6E49 | #EFECE5 | 3:1 |
| Light: classes on surface | #2B5FB3 | #FFFFFF | 4.5:1 |
| Light: classes on tint | #2B5FB3 | #E2EAF7 | 4.5:1 |
| Light: classes fill on track | #2B5FB3 | #EFECE5 | 3:1 |
| Light: medicine on surface | #7446AE | #FFFFFF | 4.5:1 |
| Light: medicine on tint | #7446AE | #ECE4F6 | 4.5:1 |
| Light: care on surface | #A8346A | #FFFFFF | 4.5:1 |
| Light: care on tint | #A8346A | #F7E3EC | 4.5:1 |
| Light: bookings on surface | #0E6F7A | #FFFFFF | 4.5:1 |
| Light: bookings on tint | #0E6F7A | #DDF0F2 | 4.5:1 |
| Light: warning on surface | #8A5A00 | #FFFFFF | 4.5:1 |
| Light: warning on tint | #8A5A00 | #F6EBD2 | 4.5:1 |
| Light: danger on surface | #B3261E | #FFFFFF | 4.5:1 |
| Light: danger on tint | #B3261E | #F9E4E2 | 4.5:1 |
| Light: text on warning tint | #1D1B17 | #F6EBD2 | 4.5:1 |
| Light: text on danger tint | #1D1B17 | #F9E4E2 | 4.5:1 |
| Dark: text on bg | #F1EEE7 | #14130F | 4.5:1 |
| Dark: text on surface | #F1EEE7 | #1E1C18 | 4.5:1 |
| Dark: text on sunken | #F1EEE7 | #2A2722 | 4.5:1 |
| Dark: muted on bg | #B0A99B | #14130F | 4.5:1 |
| Dark: muted on surface | #B0A99B | #1E1C18 | 4.5:1 |
| Dark: muted on sunken | #B0A99B | #2A2722 | 4.5:1 |
| Dark: on-action on action | #14130F | #F1EEE7 | 4.5:1 |
| Dark: control border on surface | #8A8376 | #1E1C18 | 3:1 |
| Dark: control border on bg | #8A8376 | #14130F | 3:1 |
| Dark: habits on surface | #6FCF9B | #1E1C18 | 4.5:1 |
| Dark: habits on tint | #6FCF9B | #1D3327 | 4.5:1 |
| Dark: habits fill on track | #6FCF9B | #2A2722 | 3:1 |
| Dark: classes on surface | #8DB4F2 | #1E1C18 | 4.5:1 |
| Dark: classes on tint | #8DB4F2 | #1E2B42 | 4.5:1 |
| Dark: medicine on surface | #C0A2EE | #1E1C18 | 4.5:1 |
| Dark: medicine on tint | #C0A2EE | #2E2542 | 4.5:1 |
| Dark: care on surface | #F09CC0 | #1E1C18 | 4.5:1 |
| Dark: care on tint | #F09CC0 | #40202F | 4.5:1 |
| Dark: bookings on surface | #6CCAD6 | #1E1C18 | 4.5:1 |
| Dark: bookings on tint | #6CCAD6 | #173438 | 4.5:1 |
| Dark: warning on surface | #E5B55A | #1E1C18 | 4.5:1 |
| Dark: warning on tint | #E5B55A | #3A2E14 | 4.5:1 |
| Dark: danger on surface | #F2928A | #1E1C18 | 4.5:1 |
| Dark: danger on tint | #F2928A | #42211E | 4.5:1 |
| Dark: text on warning tint | #F1EEE7 | #3A2E14 | 4.5:1 |
| Dark: text on danger tint | #F1EEE7 | #42211E | 4.5:1 |
