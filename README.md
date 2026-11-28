# Flashcard SRS

A local-first spaced-repetition flashcard app built with Angular. Create decks of
markdown cards, study them on a daily due queue, and let one of two scheduling
algorithms — **SM-2** or **Leitner** — decide when each card comes back.

Everything runs entirely in your browser: there is no server, no account, and no
network traffic with your data. See [Privacy](#privacy).

## Features

- **Decks** — organize cards into named decks with a pastel color, description,
  and tags.
- **Markdown cards** — card front/back are markdown (GitHub-flavored, with
  line breaks); rendered HTML is sanitized with DOMPurify and code blocks are
  syntax-highlighted with Prism.
- **Two SRS engines** — each card is bound to either SM-2 or Leitner at creation
  time (chosen by the *Default algorithm* setting; SM-2 is the default).
- **Study sessions** — a due-today queue with four grades (*Again*, *Hard*,
  *Good*, *Easy*), full-bleed focus mode, undo of the last review, keyboard
  shortcuts (press `?` in a session for the map), and a session summary on
  completion or exit. Opening a deck that has cards but nothing due starts a
  practice pass over the whole deck instead of dead-ending.
- **Dashboard** — due-today counts, daily review activity, and a streak
  calendar (current/longest streak over a rolling 365-day history).
- **Settings** — light/dark/system theme, daily review goal, new-cards-per-day
  cap, default algorithm, keyboard-shortcut toggle.
- **Backup & portability** — export/restore all decks and cards as JSON, and
  import/export CSV.
- **Seed content** — on first run four sample decks (Spanish basics, JS trivia,
  world capitals, CLI commands) are seeded so the app is usable immediately.

## Spaced repetition algorithms

Both schedulers are first-party implementations of published public algorithms
(see [License](#license)). Grading always uses the same four buttons; what
changes is how each grade moves the card's state.

### SM-2 (`sm2.scheduler.ts`)

A port of the classic SuperMemo-2 algorithm. The card tracks an **ease factor**
(clamped to **1.3–3.0**), a repetition count, and an interval in days.

| Grade | Interval | Ease |
|---|---|---|
| **Again** | reset to **1 day** (state → *relearning*, reps → 0, lapse +1) | −0.20 |
| **Good** (rep 0 → 1) | **1 day** (state → *learning*) | canonical SM-2 delta at q=4 (net 0) |
| **Good** (rep 1 → 2) | **6 days** (state → *review*) | canonical SM-2 delta at q=4 (net 0) |
| **Good** (reps ≥ 2) | `round(previous × ease)` | canonical SM-2 delta at q=4 (net 0) |
| **Hard** | `max(previous + 1, round(base × 0.8))` | −0.15 |
| **Easy** | `round(base × 1.3)` | +0.15 |

“Base” is the interval the ladder above yields before the per-grade modifier.
The ease formula is the exact SM-2 expression
`ease + 0.1 − (5 − q)(0.08 + (5 − q) × 0.02)` with the UI grades mapped to
quality scores *again = 1, hard = 3, good = 4, easy = 5*.

### Leitner (`leitner.scheduler.ts`)

A classic Leitner box system with **5 boxes**. The interval is derived purely
from the box number: `2^(box−1)` days → **1, 2, 4, 8, 16 days**.

| Grade | Box movement |
|---|---|
| **Again** | back to **box 1** (state → *relearning*, reps → 0, lapse +1) |
| **Hard** | down one box (floor: box 1) |
| **Good** | up one box (ceiling: box 5) |
| **Easy** | up two boxes (ceiling: box 5) |

There is no ease factor; the due date is always `today + interval(box)`.

#### Hand-verification of box transitions

A line-by-line hand-check of `leitner.scheduler.ts` confirms every box
transition against the table above. Full transition matrix:

| From \ Grade | Again | Hard | Good | Easy |
|---|---|---|---|---|
| **1** | 1 (lapse) | 1 (floor) | 2 | 3 |
| **2** | 1 (lapse) | 1 | 3 | 4 |
| **3** | 1 (lapse) | 2 | 4 | 5 |
| **4** | 1 (lapse) | 3 | 5 | 5 (ceiling) |
| **5** | 1 (lapse) | 4 | 5 (ceiling) | 5 (ceiling) |

Verified against the implementation: `again` sets `box = 1`, `reps = 0`,
`lapses += 1`, state → *relearning*; `hard` decrements with a floor of 1
(`box > 1 ? box - 1 : 1`); `good` adds 1 and `easy` adds 2, both clamped with
`Math.min(…, SRS_LEITNER_BOXES)` where `SRS_LEITNER_BOXES = 5`. Intervals come
from `leitnerInterval(box) = 2^(clamp(box, 1..5) − 1)` → 1/2/4/8/16 days — the
clamp also guards a stored `box` outside 1–5 — and the due date is
`toIsoDate(addDays(startOfDay(today), intervalDays))`, i.e. local start-of-day
plus whole days, so day boundaries are stable across time zones. No grade path
can move a card below box 1 or above box 5. The behavior is locked by the 10
checks in `leitner.scheduler.spec.ts` (interval ladder, out-of-range clamping,
all four grades, box-5 cap, relearning → review promotion, ease pinned at 2.5
for schema compatibility).

### Due queue and session behavior

- A card is **due** when its start-of-day due date is on or before today.
- Queue order: **new** cards first (capped by the *New per day* setting), then
  **relearning**, then **review** — each group oldest-due first, with
  more-lapses cards winning ties.
- Undo restores the previous SRS state of the last graded card.

## Data model

All state is plain JSON held in browser `localStorage` under the
`flashcard-srs.*` key prefix (`decks`, `cards`, `sessions`, `streak`,
`settings`, `seeded`).

| Entity | Key fields |
|---|---|
| **Deck** | `id`, `name`, `description`, `color`, `tags`, timestamps |
| **Card** | `id`, `deckId`, `front`/`back` (markdown), `tags`, embedded `srs` state, timestamps |
| **SrsState** | `algo` (`sm2` \| `leitner`), `state` (`new` \| `learning` \| `review` \| `relearning`), `ease`, `intervalDays`, `reps`, `lapses`, `box` (1–5 for Leitner), `due` (YYYY-MM-DD), `lastReviewed` |
| **SessionLog** | `id`, `deckId` (or `null` for mixed), start/end timestamps, per-card `reviews[]`, `cardsDue`, `cardsDone` |
| **Streak** | `current`, `longest`, `lastStudyDate`, rolling 365-day `history[]` |
| **Settings** | `theme`, `dailyGoal`, `newPerDay`, `defaultAlgo`, `keyboardShortcuts` |

JSON backups serialize every key above; CSV import/export covers decks and
cards.

## Privacy

- **100% local.** All decks, cards, and study history live in your browser's
  `localStorage`. Nothing is uploaded anywhere — the app makes no network
  requests with your data, has no analytics or telemetry, and creates no
  accounts.
- Card content is rendered with `marked` and then sanitized with **DOMPurify**
  (HTML profile only) before insertion, so stored markdown cannot inject
  scripts.
- Clearing your browser storage deletes your data; use the JSON export in
  Settings for backups.

## Development

Prerequisites: Node.js (with `pnpm`).

```bash
pnpm install        # install dependencies
pnpm start          # dev server at http://localhost:4200/
pnpm test           # unit tests (vitest)
pnpm lint           # eslint
pnpm build          # production build
pnpm format:check   # prettier check
pnpm coverage       # tests with coverage
```

## License

This project is **not open source** — see the [`LICENSE`](LICENSE) file.
**No rights are granted**; all rights reserved by the author (declared as
`"license": "UNLICENSED"` in `package.json`).

The SM-2 and Leitner scheduling algorithms are published public algorithms
(SM-2 is a well-known public algorithm; the Leitner system is public domain),
implemented here from scratch as first-party code; no third-party source is
vendored and no attribution obligations are triggered. Angular and the other
runtime dependencies are permissively licensed (MIT / Apache-2.0) by their
respective authors.
