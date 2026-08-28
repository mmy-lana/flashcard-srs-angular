# PLAN.md — Flashcard SRS (Spaced Repetition Learning App)

A 100% frontend-only, offline-first spaced repetition flashcard app built with **Angular 22 (Standalone Components + Signals)** and **Tailwind CSS v4**. Clean, flat educational UI with modern borders, flat pastel accents, and full dark/light mode. No backend, no server, no telemetry.

> This document is decision-complete. A builder agent executing on DeepSeek V4 Flash can implement the project by following it top-to-bottom without making additional architectural choices.

---

## 0. Key Decisions Summary

| Area            | Decision                                                                                                                 | Rationale                                                                               |
| --------------- | ------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------- |
| Framework       | Angular 22.1.x standalone + Signals                                                                                      | Latest stable; signals-first reactive state; standalone components only.                |
| Styling         | Tailwind CSS v4.3.3 via `@tailwindcss/postcss`                                                                           | `@import "tailwindcss"` single-line setup; CSS-first theme tokens.                      |
| TypeScript      | ~6.0.x (pinned by `ng new`)                                                                                              | `@angular/compiler-cli@22` peer range is `>=6.0 <6.1`. **Never override to 7.x.**       |
| Package manager | pnpm 11.x exclusively                                                                                                    | Repo convention.                                                                        |
| State           | Signals-based stores (no NgRx)                                                                                           | Lightweight, matches Angular 22 idioms.                                                 |
| Storage         | `localStorage` + JSON behind a `StorageService` abstraction                                                              | Card data is tiny (<5MB); sync + simple. Interface allows future IndexedDB swap.        |
| SRS algorithm   | SM-2 (primary) + Leitner (alternative), pluggable `Scheduler`                                                            | SM-2 = industry standard; Leitner = simpler box model.                                  |
| Markdown        | `marked@18` + `DOMPurify@3` + `prismjs@1.30`                                                                             | Render + sanitize + syntax highlight.                                                   |
| Test runner     | Vitest 4 via `@analogjs/vitest-angular`                                                                                  | Karma is deprecated; Vitest covers pure-TS engine and Angular components in one runner. |
| Theme           | Tailwind class strategy (`.dark`) + persisted pref + `color-scheme`                                                      | Required for dark mode + OS scrollbar fix.                                              |
| Deploy          | Vercel (primary) / Netlify (alt), SPA rewrite                                                                            | Static `dist/flashcard-srs/browser`.                                                    |
| Design language | Slate neutrals + single teal accent + pastel category chips, 1px borders, no gradients, no glow, no generic icon circles | Avoids generic AI aesthetic; flat + educational.                                        |

---

## 1. Exact pnpm CLI Init Commands & Full Dependency List

### 1.1 Environment requirements

- Node `^20.19 || ^22.12 || ^24` (current: 24.16.0 — OK).
- pnpm `>=10` (current: 11.22.0 — OK).
- Verified available: `pnpm dlx @angular/cli@22.1.6 version` -> Angular CLI **22.1.6**. We pin `@angular/cli@22.1.6` explicitly rather than assuming a default.

### 1.2 Scaffold command (Angular standalone app, CSS, no SSR, no Karma)

```bash
NG_CLI_ANALYTICS=false pnpm dlx @angular/cli@22.1.6 new flashcard-srs \
  --package-manager=pnpm \
  --style=css \
  --ssr=false \
  --skip-tests \
  --skip-git \
  --defaults
```

- `--style=css` — Tailwind v4 lives in plain CSS; no preprocessor needed.
- `--ssr=false` — offline-first SPA; no server rendering.
- `--skip-tests` — skip Karma/Jasmine generation; we add Vitest instead (see 1.4).
- `--defaults` — accept defaults for any remaining prompt (zone strategy defaults to `zone.js`, which we keep for max compatibility; signals work fine alongside zone.js).
- If a prompt still appears, accept the default. Do **not** choose zoneless (keeps the Vitest Angular setup predictable).

### 1.3 Add runtime dependencies

```bash
pnpm add marked@18.0.11 dompurify@3.4.14 prismjs@1.30.0
```

> Note: `dompurify@3.x` ships its own TypeScript types. **Do NOT** install `@types/dompurify` (it is a deprecated stub).

### 1.4 Add dev dependencies (Tailwind v4, Vitest, tooling)

```bash
# Tailwind v4 (PostCSS plugin path for Angular's esbuild pipeline)
pnpm add -D tailwindcss@4.3.3 @tailwindcss/postcss@4.3.3 postcss@8.5.26

# Testing: Vitest + Angular integration
pnpm add -D vitest@4.1.11 @analogjs/vitest-angular@2.7.1 @vitest/coverage-v8@4.1.11 jsdom@30.0.1 @testing-library/angular@19.4.2

# Code highlight types + node types
pnpm add -D @types/prismjs@1.26.6 @types/node@26.4.0

# Lint + format (angular-eslint via schematics; see scaffold script)
pnpm add -D prettier@3.9.6 prettier-plugin-tailwindcss@0.8.1
```

### 1.5 Full pinned dependency list (final `package.json` expectations)

**dependencies** (from `ng new` + 1.3):

```
@angular/animations          22.1.4
@angular/common              22.1.4
@angular/compiler            22.1.4
@angular/core                22.1.4
@angular/forms               22.1.4
@angular/platform-browser    22.1.4
@angular/platform-browser-dynamic 22.1.4
@angular/router              22.1.4
rxjs                         7.8.2
tslib                        2.8.1
zone.js                      0.16.2
marked                       18.0.11
dompurify                    3.4.14
prismjs                      1.30.0
```

**devDependencies** (from `ng new` + 1.4):

```
@angular-devkit/build-angular 22.1.6
@angular/cli                   22.1.6
@angular/compiler-cli          22.1.4
typescript                     ~6.0.x   # pinned by ng new; DO NOT override
@types/node                    26.4.0
tailwindcss                    4.3.3
@tailwindcss/postcss           4.3.3
postcss                        8.5.26
vitest                         4.1.11
@analogjs/vitest-angular       2.7.1
@vitest/coverage-v8            4.1.11
jsdom                          30.0.1
@testing-library/angular       19.4.2
@types/prismjs                 1.26.6
prettier                       3.9.6
prettier-plugin-tailwindcss    0.8.1
angular-eslint                 22.1.0   # added via ng add @angular-eslint/schematics
eslint                         10.9.1   # pulled by angular-eslint schematics
```

---

## 2. One-Shot Scaffolding Script

Save as `scripts/scaffold.sh` and run once in the empty project root. It uses `ng new` to produce a **valid `package.json`** (we never hand-write or `touch` JSON), then layers every extra config via `cat << 'EOF' >` heredocs, and creates the atomic folder tree.

> Principle: never create an empty `.json`/`.yaml`. `ng new` writes valid JSON; every config heredoc below writes complete, parseable content.

```bash
#!/usr/bin/env bash
set -euo pipefail

APP=flashcard-srs

# 1) Base Angular app (writes valid package.json, tsconfig*.json, angular.json)
NG_CLI_ANALYTICS=false pnpm dlx @angular/cli@22.1.6 new "$APP" \
  --package-manager=pnpm --style=css --ssr=false --skip-tests --skip-git --defaults

cd "$APP"

# 2) Runtime + dev deps
pnpm add marked@18.0.11 dompurify@3.4.14 prismjs@1.30.0
pnpm add -D tailwindcss@4.3.3 @tailwindcss/postcss@4.3.3 postcss@8.5.26
pnpm add -D vitest@4.1.11 @analogjs/vitest-angular@2.7.1 @vitest/coverage-v8@4.1.11 jsdom@30.0.1 @testing-library/angular@19.4.2
pnpm add -D @types/prismjs@1.26.6 @types/node@26.4.0 prettier@3.9.6 prettier-plugin-tailwindcss@0.8.1

# 3) ESLint via Angular schematics (non-interactive)
NG_CLI_ANALYTICS=false pnpm dlx @angular/cli@22.1.6 add @angular-eslint/schematics --skip-confirmation || true

# 4) Package scripts (safe: pnpm pkg set never empties the file)
pnpm pkg set scripts.dev="ng serve"
pnpm pkg set scripts.build="ng build"
pnpm pkg set scripts.test="vitest run"
pnpm pkg set scripts.test:watch="vitest"
pnpm pkg set scripts.coverage="vitest run --coverage"
pnpm pkg set scripts.lint="ng lint"
pnpm pkg set scripts.format="prettier --write ."
pnpm pkg set scripts.format:check="prettier --check ."

# 5) Tailwind v4 PostCSS config
cat << 'EOF' > .postcssrc.json
{
  "plugins": {
    "@tailwindcss/postcss": {}
  }
}
EOF

# 6) Global stylesheet: Tailwind import + theme tokens + dark variant + reduced-motion
cat << 'EOF' > src/styles.css
@import "tailwindcss";

@custom-variant dark (&:where(.dark, .dark *));

@theme {
  --breakpoint-xs: 375px;

  --color-surface: #ffffff;
  --color-surface-muted: #f7f8fa;
  --color-border: #e2e6ec;
  --color-fg: #0f172a;
  --color-fg-muted: #5b6472;

  --color-accent: #0d9488;
  --color-accent-fg: #ffffff;
  --color-accent-muted: #ccfbf1;

  --color-pastel-rose: #fde2e4;
  --color-pastel-amber: #fcefc7;
  --color-pastel-sky: #dbeafe;
  --color-pastel-mint: #d1fae5;
  --color-pastel-lavender: #ede9fe;

  --color-rate-again: #e11d48;
  --color-rate-hard: #d97706;
  --color-rate-good: #0d9488;
  --color-rate-easy: #2563eb;
}

.dark {
  --color-surface: #0f172a;
  --color-surface-muted: #1a2333;
  --color-border: #283449;
  --color-fg: #e6edf5;
  --color-fg-muted: #94a3b8;
  --color-accent-muted: #134e4a;
}

:root { color-scheme: light; }
.dark { color-scheme: dark; }

html, body { height: 100%; }
body {
  background-color: var(--color-surface);
  color: var(--color-fg);
  font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
  -webkit-tap-highlight-color: transparent;
}

/* Honor prefers-reduced-motion: collapse 3D flip to an instant swap */
@media (prefers-reduced-motion: reduce) {
  .flip-card,
  .flip-card.is-flipped { transition: none !important; transform: none !important; }
  .flip-back { transform: none !important; }
  .flip-scene:not(.is-flipped) .flip-back { display: none; }
  .flip-scene.is-flipped .flip-front { display: none; }
}
EOF

# 7) Remove Karma artifacts if generated (we use Vitest)
rm -f karma.conf.js src/test.ts

# 8) Vitest config (single runner for pure-TS engine + Angular components)
cat << 'EOF' > vitest.config.ts
import { defineConfig } from '@analogjs/vitest-angular/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['src/test-setup.ts'],
    include: ['src/**/*.{spec,test}.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      include: ['src/app/core/**/*.ts'],
      exclude: ['src/app/core/**/*.spec.ts'],
    },
  },
});
EOF

cat << 'EOF' > src/test-setup.ts
import 'zone.js';
import { getTestBed } from '@angular/core/testing';
import { platformBrowserDynamicTesting } from '@angular/platform-browser-dynamic/testing';

getTestBed().initTestEnvironment(
  platformBrowserDynamicTesting(),
  { teardown: { destroyAfterEach: true } },
);
EOF

# 9) Prettier
cat << 'EOF' > .prettierrc.json
{
  "singleQuote": true,
  "printWidth": 100,
  "trailingComma": "all",
  "plugins": ["prettier-plugin-tailwindcss"]
}
EOF
cat << 'EOF' > .prettierignore
dist
node_modules
.angular
EOF

# 10) Deployment configs (both provided; pick one at deploy time)
cat << 'EOF' > vercel.json
{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "buildCommand": "pnpm build",
  "outputDirectory": "dist/flashcard-srs/browser",
  "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }]
}
EOF

cat << 'EOF' > netlify.toml
[build]
  command = "pnpm build"
  publish = "dist/flashcard-srs/browser"

[[redirects]]
  from = "/*"
  to = "/index.html"
  status = 200
EOF

# 11) Atomic + domain-driven folder tree
mkdir -p src/app/core/models
mkdir -p src/app/core/srs
mkdir -p src/app/core/storage
mkdir -p src/app/core/markdown
mkdir -p src/app/core/export-import
mkdir -p src/app/core/util
mkdir -p src/app/core/store
mkdir -p src/app/shared/atoms/{button,icon-button,badge,tag,input,textarea,progress-bar,surface,modal,drawer,tooltip,divider,spinner,icon}
mkdir -p src/app/shared/molecules/{deck-card,card-row,rating-controls,stat-tile,empty-state,search-bar,tag-input,confirm-dialog,shortcut-help}
mkdir -p src/app/shared/organisms/{app-shell,sidebar-nav,top-bar,study-flashcard,streak-calendar,card-list,deck-grid,card-form,deck-form,session-summary}
mkdir -p src/app/templates
mkdir -p src/app/features/dashboard
mkdir -p src/app/features/decks
mkdir -p src/app/features/cards
mkdir -p src/app/features/study
mkdir -p src/app/features/settings
mkdir -p src/assets/seed

# 12) Seed deck assets (loaded on first run when storage is empty)
cat << 'EOF' > src/assets/seed/spanish-basics.json
{ "deck": { "name": "Spanish Basics", "description": "Starter Spanish vocabulary.", "color": "pastel-rose" }, "cards": [ { "front": "hola", "back": "hello", "tags": ["greeting"] }, { "front": "gracias", "back": "thank you", "tags": ["politeness"] }, { "front": "por favor", "back": "please", "tags": ["politeness"] } ] }
EOF
cat << 'EOF' > src/assets/seed/js-trivia.json
{ "deck": { "name": "JS & TS Trivia", "description": "Core JavaScript and TypeScript concepts.", "color": "pastel-sky" }, "cards": [ { "front": "What is a `closure`?", "back": "A function bundled with references to its surrounding lexical scope.", "tags": ["functions"] }, { "front": "What does `===` check that `==` does not?", "back": "Strict equality also compares **type**, with no coercion.", "tags": ["operators"] } ] }
EOF
cat << 'EOF' > src/assets/seed/world-capitals.json
{ "deck": { "name": "World Capitals", "description": "Country to capital mapping.", "color": "pastel-mint" }, "cards": [ { "front": "Japan", "back": "Tokyo", "tags": ["asia"] }, { "front": "Canada", "back": "Ottawa", "tags": ["americas"] } ] }
EOF
cat << 'EOF' > src/assets/seed/cli-commands.json
{ "deck": { "name": "CLI Commands", "description": "Common shell commands.", "color": "pastel-amber" }, "cards": [ { "front": "How to find files by name recursively?", "back": "`find . -name 'needle.txt'`", "tags": ["find"] } ] }
EOF

echo "Scaffold complete. Run: pnpm install && pnpm build"
```

---

## 3. ATOMIC Folder Tree (Domain-Driven)

```
src/
  app/
    app.component.ts            # root <router-outlet> + theme class binding
    app.config.ts               # provideRouter(routes), providers
    app.routes.ts               # all routes (lazy, standalone)
    core/                       # app-wide singletons + pure logic (NO UI)
      models/                   # domain types (single source of truth)
        deck.model.ts
        card.model.ts
        srs.model.ts
        session.model.ts
        settings.model.ts
        streak.model.ts
      srs/
        scheduler.ts            # Scheduler interface
        sm2.scheduler.ts        # SM-2 implementation
        leitner.scheduler.ts    # Leitner box implementation
        scheduler.factory.ts    # select algo by settings
        due-queue.ts            # "due today" filter + ordering
      storage/
        storage.service.ts      # StorageService abstraction (localStorage)
        storage.keys.ts         # central key constants
        seed.loader.ts          # first-run seed injection
      markdown/
        markdown.service.ts     # marked -> DOMPurify -> Prism
      export-import/
        json.exporter.ts
        csv.exporter.ts
        json.importer.ts
        csv.importer.ts
        schema.validator.ts     # validate imported payloads
      store/                    # signals-based stores
        deck.store.ts
        card.store.ts
        session.store.ts
        streak.store.ts
        settings.store.ts
      util/
        date.util.ts            # startOfDay, addDays, isSameDay (Intl where relevant)
        id.util.ts              # crypto.randomUUID wrapper
        clamp.util.ts
    shared/                     # GLOBALLY reusable, feature-agnostic UI
      atoms/                    # single-purpose primitives
        button/ icon-button/ badge/ tag/ input/ textarea/
        progress-bar/ surface/ modal/ drawer/ tooltip/ divider/ spinner/ icon/
      molecules/                # 2+ atoms, small composites
        deck-card/ card-row/ rating-controls/ stat-tile/ empty-state/
        search-bar/ tag-input/ confirm-dialog/ shortcut-help/
      organisms/                # complex composed sections
        app-shell/ sidebar-nav/ top-bar/ study-flashcard/
        streak-calendar/ card-list/ deck-grid/ card-form/ deck-form/ session-summary/
    templates/                  # page layout templates (compose organisms + <router-outlet>)
      default-layout.template.ts
    features/                   # domain feature pages (top of atomic tree = pages)
      dashboard/dashboard.page.ts
      decks/decks-list.page.ts
      decks/deck-detail.page.ts
      cards/card-form.page.ts
      study/study-session.page.ts
      settings/settings.page.ts
  assets/seed/*.json            # starter decks
  styles.css                    # Tailwind v4 + tokens (written by scaffold)
  index.html
```

**Separation rule:** `shared/atoms` and `shared/molecules` contain zero feature/domain imports. `shared/organisms` may import `core/store` and `core/models` but never a `features/*` page. `features/*` pages compose organisms + stores. `templates/` wire the shell.

---

## 4. Responsive Design Plan (Non-Negotiable)

### 4.1 Breakpoint strategy (mobile-first)

Tailwind v4 defaults are reused; one custom breakpoint added:

- `base` = mobile, target viewport **375px** (iPhone SE width).
- `sm` = 640px (large phone / small tablet portrait)
- `md` = 768px (tablet)
- `lg` = 1024px (small laptop) — **sidebar becomes persistent**
- `xl` = 1280px+ (desktop) — **multi-column grids unlocked**
- `xs` = 375px (custom, added via `--breakpoint-xs` in `@theme`) — used only for rare fine-tuning.

CSS is written mobile-first: base styles target 375px; `sm:`/`md:`/`lg:`/`xl:` utilities layer up. No desktop-only components "fixed later."

### 4.2 Global rules applied everywhere

- Tap targets: every `<button>`, nav item, rating key, and icon-only button has `min-h-[44px] min-w-[44px]` (or explicit padding yielding >=44px square hit area).
- Text: card/answer content uses `break-words overflow-wrap-anywhere`; deck titles use `truncate` with a `title` attribute for the full text.
- Flex children that hold text get `min-w-0` so truncation works.
- `touch-action: manipulation` on interactive controls (no double-tap zoom delay).
- `overscroll-behavior: contain` on modals/drawers.
- Images: explicit `width`/`height`; decorative SVGs `aria-hidden="true"`.
- Focus: `focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none` on all interactive elements; never bare `outline-none`.
- Tables: never horizontal-scroll on mobile — they convert to stacked cards (see 4.3).

### 4.3 Per-component responsive checkpoints (what must be true at 375px)

| Component                 | Mobile (375px) behavior                                                                                                                                                         | Desktop (1280px+) behavior                                                           | 375px checkpoint                                                             |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------- |
| `AppShell` + `SidebarNav` | Hamburger button in `TopBar` opens a slide-in **drawer** (focus trap, Esc closes, backdrop, `overscroll-behavior: contain`). Nav links stack vertically, full-width, 44px tall. | Persistent left sidebar (fixed width 248px), content area max-width 1280px centered. | Drawer opens/closes; focus trapped; Esc + backdrop close; no layout shift.   |
| `TopBar`                  | Streak badge + "Due today" badge compact (icon + number); app title truncated. Page actions collapse into an overflow menu.                                                     | Full labels; streak + due badges inline with app title and global search.            | Badges wrap, no overflow; tap targets 44px.                                  |
| `DeckGrid`                | `grid-cols-1`.                                                                                                                                                                  | `sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4`.                                      | Single column; cards full width; deck name truncates; menu button reachable. |
| `DeckCard`                | Stacked rows: name, due count, last-studied; actions in a row.                                                                                                                  | Same card, more breathing room; hover state (not required on touch).                 | Long deck names truncate with tooltip; progress bar visible.                 |
| `CardList` (deck detail)  | **Table -> cards**: each card becomes a stacked card with front preview (line-clamp-2), tags, due date, ease, and an actions row. Sort/filter bar becomes a wrapping flex.      | Real `<table>` with columns: Front                                                   | Tags                                                                         | Due                                                                             | Ease | State | Actions; `overflow-x-auto` only as safety. | No horizontal scroll; every action is a 44px button; empty state renders for 0 cards. |
| `StudyFlashcard`          | Full-width card, height ~60vh; rating buttons in a **2x2 grid**, each 44px min, full-width. Progress bar pinned to top.                                                         | Card centered, max-width 640px, ~50vh; rating buttons in a single row of 4.          | Card flips; buttons reachable with thumb; text wraps; no clipping.           |
| `RatingControls`          | 2x2 grid, labels visible, color-coded.                                                                                                                                          | Single row, labels + shortcuts (1/2/3/4) shown.                                      | Each button 44px; color contrast sufficient in both themes.                  |
| `StreakCalendar`          | Horizontal scroll strip of last 30 days with lock direction; current day highlighted.                                                                                           | Full 7-column month grid + 30-day strip.                                             | Scrolls horizontally without page scroll; tap a day for its count.           |
| `StatTile` (dashboard)    | `grid-cols-2` (2 per row).                                                                                                                                                      | `lg:grid-cols-4`.                                                                    | Numbers use `tabular-nums`; labels wrap; tiles equal height.                 |
| `CardForm` / `DeckForm`   | Single column; full-width inputs; Markdown preview below editor (stacked).                                                                                                      | Two-column editor                                                                    | preview side-by-side at `lg:`.                                               | Labels associated; inputs 44px tall; tag input wraps; submit button full-width. |
| `Modal` / `ConfirmDialog` | Full-screen sheet (bottom or full), `overscroll-behavior: contain`, single primary action.                                                                                      | Centered dialog, max-width 480px, backdrop.                                          | Focus trapped; Esc closes; body scroll locked; first focusable focused.      |
| `SearchBar`               | Full-width, sticky below `TopBar`.                                                                                                                                              | Inline in `TopBar` (max-width 320px).                                                | Input has label/aria-label; `autocomplete="off"`; 44px tall.                 |
| `SessionSummary`          | Single column, stat tiles 2-wide, "Study again" + "Back to deck" full-width.                                                                                                    | Centered card, tiles 4-wide, actions inline.                                         | All numbers `tabular-nums`; buttons 44px.                                    |
| `SettingsPage`            | Single column sections; import/export buttons full-width.                                                                                                                       | Two-column: settings left, data/tools right.                                         | Theme toggle 44px; file input reachable; export download works.              |

### 4.4 Responsive verification gate (per phase)

Before a phase commit is allowed, the builder must (mentally or via dev tools at 375px and 1280px) confirm: nav collapses, grids stack, tables become cards, tap targets >=44px, text wraps (no overflow), modals become sheets, focus rings visible. Any failure blocks the commit.

---

## 5. SRS Engine Design

### 5.1 Types (`core/models/srs.model.ts`)

```ts
export type Grade = 'again' | 'hard' | 'good' | 'easy';
export type SrsAlgo = 'sm2' | 'leitner';
export type CardState = 'new' | 'learning' | 'review' | 'relearning';

export interface SrsState {
  algo: SrsAlgo;
  state: CardState;
  ease: number; // SM-2 ease factor (>=1.3)
  intervalDays: number; // current scheduled interval
  reps: number; // successful repetitions
  lapses: number; // times forgotten
  box: number; // Leitner box 1..5 (0 when using sm2)
  due: string; // ISO date (start-of-day)
  lastReviewed: string | null;
}

export interface Scheduler {
  readonly algo: SrsAlgo;
  schedule(state: SrsState, grade: Grade, today: Date): SrsState;
}
```

### 5.2 SM-2 algorithm (`core/srs/sm2.scheduler.ts`)

UI grade -> SM-2 quality `q`: `again -> 1`, `hard -> 3`, `good -> 4`, `easy -> 5`.

Rules:

1. **Again (q=1, fail):** `reps = 0`, `lapses += 1`, `state = 'relearning'`, `intervalDays = 1` (see again tomorrow; re-queued within the current session as a learning step but next calendar due = today + 1). `ease = clamp(ease - 0.2, 1.3, 3.0)`.
2. **Passing grades (hard/good/easy):**
   - `reps === 0`: `intervalDays = 1`, `state = 'learning'`.
   - `reps === 1`: `intervalDays = 6`, `state = 'review'`.
   - `reps >= 2`: `intervalDays = round(prevInterval * ease)`, `state = 'review'`.
   - `reps += 1`.
3. **Hard modifier:** `intervalDays = max(prevInterval + 1, round(intervalDays * 0.8))`; `ease = clamp(ease - 0.15, 1.3, 3.0)`.
4. **Easy modifier:** `intervalDays = round(intervalDays * 1.3)`; `ease = clamp(ease + 0.15, 1.3, 3.0)`.
5. **Good:** standard SM-2 update (no extra modifier); ease adjusted by base formula: `ease = clamp(ease + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)), 1.3, 3.0)` with q=4.
6. `due = startOfDay(today) + intervalDays days` (ISO). `lastReviewed = ISO now`.
7. `ease` is always clamped to `[1.3, 3.0]`.

All math uses integer days; `due` is stored as a start-of-day ISO so "due today" comparisons are day-granular and timezone-stable.

### 5.3 Leitner algorithm (`core/srs/leitner.scheduler.ts`) — alternative

- 5 boxes. Box `n` interval = `2^(n-1)` days -> box1=1, box2=2, box3=4, box4=8, box5=16.
- `again`: `box = 1`, `state = 'relearning'`, `intervalDays = 1`.
- `hard`: stay in same box (or drop one if box>1), `intervalDays = current box interval`.
- `good`: `box = min(box + 1, 5)`, `intervalDays = 2^(box-1)`.
- `easy`: `box = min(box + 2, 5)`, `intervalDays = 2^(box-1)`.
- `due` computed same way as SM-2.
- `ease` unused (kept at 2.5 for schema compatibility).

### 5.4 Auto-queue / "due today" (`core/srs/due-queue.ts`)

- A card is **due** when `startOfDay(parse(due)) <= startOfDay(today)`.
- Queue order: `state === 'new'` first (up to a configurable daily new-card limit, default 20), then `relearning`, then `review` ordered by `due` ascending (oldest first), tie-broken by `lapses` descending.
- `buildDueQueue(cards: Card[], today: Date, opts: { newPerDay: number }): Card[]`.
- The study session pops from this queue; "Again" cards are pushed to the back of the in-session queue (not re-scheduled until the session rates them good/easy/hard).

### 5.5 Storage schema types (`core/models/`)

```ts
export type DeckColor =
  'pastel-rose' | 'pastel-amber' | 'pastel-sky' | 'pastel-mint' | 'pastel-lavender';

export interface Deck {
  id: string;
  name: string;
  description: string;
  color: DeckColor;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export interface Card {
  id: string;
  deckId: string;
  front: string; // markdown
  back: string; // markdown
  tags: string[];
  srs: SrsState;
  createdAt: string;
  updatedAt: string;
}

export interface SessionReview {
  cardId: string;
  grade: Grade;
  ts: string;
}
export interface SessionLog {
  id: string;
  deckId: string | null;
  startedAt: string;
  endedAt: string | null;
  reviews: SessionReview[];
  cardsDue: number;
  cardsDone: number;
}

export interface Settings {
  theme: 'light' | 'dark' | 'system';
  dailyGoal: number; // target reviews/day
  newPerDay: number;
  defaultAlgo: SrsAlgo;
  keyboardShortcuts: boolean;
}

export interface StreakHistory {
  date: string;
  reviewed: number;
} // date = start-of-day ISO
export interface Streak {
  current: number; // consecutive days
  longest: number;
  lastStudyDate: string | null;
  history: StreakHistory[]; // rolling 365
}
```

---

## 6. State Management (Signals-Based Stores)

Each store is an `@Injectable({ providedIn: 'root' })` service using Angular Signals. No NgRx. State is the single source of truth for the UI; persistence is wired via `effect()` in each store calling `StorageService` (browser-only guard).

### 6.1 `deckStore`

```ts
@Injectable({ providedIn: 'root' })
export class DeckStore {
  private readonly _decks = signal<Deck[]>([]);
  readonly decks = this._decks.asReadonly();
  readonly deckCount = computed(() => this._decks().length);
  readonly deckById = (id: string) => computed(() => this._decks().find((d) => d.id === id));

  add(input: DeckInput): Deck; // generates id + timestamps
  update(id: string, patch: Partial<DeckInput>): void;
  remove(id: string): void; // also cascades via cardStore
  hydrate(decks: Deck[]): void; // from storage/seed
}
```

### 6.2 `cardStore`

```ts
@Injectable({ providedIn: 'root' })
export class CardStore {
  private readonly _cards = signal<Card[]>([]);
  readonly cards = this._cards.asReadonly();
  readonly byDeck = (deckId: string) =>
    computed(() => this._cards().filter((c) => c.deckId === deckId));
  readonly dueCount = (today: Date) =>
    computed(() => this._cards().filter((c) => isDue(c.srs.due, today)).length);
  readonly dueByDeck = (deckId: string, today: Date) => computed(/* ... */);
  readonly allTags = computed(() => [...new Set(this._cards().flatMap((c) => c.tags))].sort());

  add(input: CardInput): Card;
  update(id: string, patch: Partial<CardInput>): void;
  remove(id: string): void;
  removeByDeck(deckId: string): void; // cascade on deck delete
  applyReview(card: Card, grade: Grade, today: Date): Card; // returns updated, writes back
  hydrate(cards: Card[]): void;
}
```

### 6.3 `sessionStore`

```ts
export interface SessionState {
  status: 'idle' | 'active' | 'done';
  deckId: string | null;
  queue: string[];            // card ids remaining
  currentId: string | null;
  revealed: boolean;          // answer shown
  reviews: SessionReview[];
  startedAt: string | null;
}

@Injectable({ providedIn: 'root' })
export class SessionStore {
  private readonly _state = signal<SessionState>(initialSessionState);
  readonly state = this._state.asReadonly();
  readonly current = computed(() => /* card by currentId */);
  readonly progress = computed(() => /* done / total */);
  readonly isFlipped = computed(() => this._state().revealed);

  start(deckId: string | null, today: Date): void;   // builds queue via dueQueue + cardStore
  reveal(): void;                                     // Space / Enter
  rate(grade: Grade, today: Date): void;              // applies SM-2/Leitner, advances, maybe finishes
  next(): void;                                       // skip (N)
  finish(): SessionLog;                               // writes sessionLog + updates streakStore
  abort(): void;
}
```

### 6.4 `streakStore`

```ts
@Injectable({ providedIn: 'root' })
export class StreakStore {
  private readonly _streak = signal<Streak>(emptyStreak);
  readonly streak = this._streak.asReadonly();
  readonly dueTodayBadge = computed(() => /* count from history[today] */);
  recordReviewDay(today: Date): void;   // called by sessionStore.finish; updates current/longest/history
  hydrate(s: Streak): void;
}
```

### 6.5 `settingsStore`

```ts
@Injectable({ providedIn: 'root' })
export class SettingsStore {
  private readonly _settings = signal<Settings>(defaultSettings);
  readonly settings = this._settings.asReadonly();
  readonly resolvedTheme = computed<'light' | 'dark'>(() => {
    const s = this._settings().theme;
    if (s !== 'system') return s;
    return typeof window !== 'undefined' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light';
  });
  setTheme(t: Settings['theme']): void;
  update(patch: Partial<Settings>): void;
  hydrate(s: Settings): void;
}
```

The root `AppComponent` binds `.dark` to `<html>` via an `effect()` reading `settingsStore.resolvedTheme()`, sets `<meta name="theme-color">`, and sets `color-scheme`. Theme preference is persisted by `settingsStore`'s own `effect()`.

---

## 7. Storage Layer

### 7.1 localStorage vs IndexedDB — decision: **localStorage + JSON behind `StorageService`**

- **Why localStorage:** A personal flashcard set is small (cards are ~1–2KB each; 10k cards ~15MB worst case, typical use <1MB). localStorage's ~5MB ceiling covers realistic usage; the API is synchronous so stores read/write without async plumbing; no schema migration framework needed; trivially inspectable in DevTools.
- **Why not IndexedDB now:** Async lifecycle complicates signal hydration and seed-on-first-run; overkill for the data shape. The `StorageService` interface below is the only seam — swapping to IndexedDB later means one implementation change, zero store edits.
- **Mitigations:** JSON.stringify lazily; wrap all access in try/catch (quota / private mode) and surface a user-visible error via an `aria-live` toast; never block the study session on a failed write (queue a retry).

### 7.2 `StorageService` abstraction (`core/storage/storage.service.ts`)

```ts
export interface StorageService {
  get<T>(key: string, fallback: T): T;
  set<T>(key: string, value: T): void; // throws on quota; caller catches
  remove(key: string): void;
  has(key: string): boolean;
  exportAll(): Record<string, unknown>; // snapshot for backup
}
@Injectable({ providedIn: 'root' })
export class LocalStorageService implements StorageService {
  /* ... */
}
```

Keys centralized in `storage.keys.ts`: `decks`, `cards`, `sessions`, `streak`, `settings`, `seeded` (boolean flag).

### 7.3 Persistence wiring

Each store runs `effect(() => this.storage.set(KEY, this._x()))` inside its constructor (Angular injection context). A `bootstrapApp` factory calls `StorageService.has('seeded')`; if false, `SeedLoader` injects the four seed JSON files (via `import` or `fetch('assets/seed/...')`), maps them to `Deck`/`Card` with fresh ids and default `SrsState` (new card: `state:'new'`, `ease:2.5`, `intervalDays:0`, `box:1`, `due: today`), hydrates stores, and sets `seeded=true`.

### 7.4 Default new-card `SrsState`

`{ algo: settings.defaultAlgo, state:'new', ease:2.5, intervalDays:0, reps:0, lapses:0, box:1, due: todayISO, lastReviewed:null }`.

### 7.5 Import / export utilities (`core/export-import/`)

- **JSON export:** `{ version: 1, exportedAt, decks: Deck[], cards: Card[] }` -> `Blob` -> download `flashcard-srs-export-YYYY-MM-DD.json`.
- **CSV export:** one row per card — columns `deckId,deckName,front,back,tags(pipe-joined),state,ease,intervalDays,reps,lapses,due,lastReviewed`. Quote/escape per RFC 4180.
- **JSON import:** parse -> `schemaValidator` (structural + types) -> merge strategy prompt (replace / merge by id / add as new) -> hydrate stores -> persist.
- **CSV import:** parse (handle quoted fields) -> require a deck target (or `deckName` column) -> minimal required columns `front,back` -> default `SrsState` for new cards.
- **Validation:** reject payloads missing required fields or with wrong types; never inject unvalidated data; show inline errors next to the file input and focus the first error.

---

## 8. Routing & Pages (`app.routes.ts`)

All routes are lazy-loaded standalone pages. The router uses `provideRouter(routes, withComponentInputBinding())` so `:id` route params bind to component `@Input()`s.

| Path                       | Page                       | Composes                                                                                                 | URL state to sync                       |
| -------------------------- | -------------------------- | -------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| ``                         | redirect -> `/dashboard`   | —                                                                                                        | —                                       |
| `/dashboard`               | `DashboardPage`            | `TopBar`, `StatTile`(x4), `StreakCalendar`, "Due today" `DeckCard` list, CTA to study                    | —                                       |
| `/decks`                   | `DecksListPage`            | `SearchBar`, `DeckGrid`/`DeckCard`, new-deck `Modal`/`DeckForm`                                          | `?q=` search, `?sort=name\|recent\|due` |
| `/decks/:id`               | `DeckDetailPage`           | `DeckCard` header, `SearchBar` + tag filter, `CardList` (table/cards), "Study" button, "Add card" button | `?q=`, `?tag=`, `?sort=`                |
| `/decks/:id/study`         | `StudySessionPage`         | `StudyFlashcard`, `RatingControls`, `ProgressBar`, `SessionSummary` (on done)                            | transient (not deep-linked)             |
| `/decks/:id/cards/new`     | `CardFormPage`             | `CardForm` (front/back markdown editor + preview, tag input)                                             | —                                       |
| `/decks/:id/cards/:cardId` | `CardFormPage` (edit mode) | same `CardForm` prefilled                                                                                | —                                       |
| `/settings`                | `SettingsPage`             | theme toggle, daily goal + new-per-day inputs, algo select, shortcuts help, import/export buttons        | `?tab=appearance\|data\|shortcuts`      |
| `**`                       | `NotFoundPage` (inline)    | empty-state + link to `/dashboard`                                                                       | —                                       |

`DefaultLayoutTemplate` wraps `AppShell` (sidebar/drawer + topbar) with `<router-outlet>`. The study route renders **outside** the shell (full-bleed) via a layout-less route + `:host { display:block }` full-height — recommended for focus.

---

## 9. Dark / Light Mode Theming

- **Strategy:** Tailwind v4 class strategy via `@custom-variant dark (&:where(.dark, .dark *));` (set in `styles.css`). The `.dark` class is toggled on `<html>` by `AppComponent` via an `effect()` over `settingsStore.resolvedTheme()`.
- **Token approach:** Core surfaces (`surface`, `surface-muted`, `border`, `fg`, `fg-muted`, `accent`, `accent-muted`) are CSS variables re-declared under `.dark`. Components use semantic utilities (`bg-surface`, `text-fg`, `border-border`, `text-fg-muted`, `bg-accent text-accent-fg`) so they auto-adapt without sprinkling `dark:` everywhere. Pastel category colors and rating colors are theme-stable (slightly darker in dark mode if contrast requires).
- **Persisted preference:** `settingsStore.settings.theme` in `light | dark | system`. Default `system`. Persisted via `StorageService`.
- **OS integration:** In dark mode set `color-scheme: dark` on `<html>` (fixes native scrollbars, form controls, `<select>`). Update `<meta name="theme-color">` to match page background via a DOM write in `AppComponent` effect. Native `<select>` gets explicit `background-color` + `color` (Windows dark mode fix).
- **No gradients, no glow:** flat fills only; borders are 1px solid `border`; shadows are optional and very subtle (`shadow-sm`) or none.

---

## 10. Markdown Rendering & Sanitization

- **Library:** `marked@18` (parse) + `DOMPurify@3` (sanitize) + `prismjs@1.30` (code highlight).
- **Service** `MarkdownService.toHtml(markdown: string): string`:
  1. `marked.parse(md, { gfm: true, breaks: true })` -> HTML string.
  2. `DOMPurify.sanitize(html, { USE_PROFILES: { html: true } })` -> safe HTML. (DOMPurify 3 ships types; no `@types/dompurify` needed.)
  3. Return sanitized HTML.
- **Highlighting:** Render sanitized HTML into the DOM via `[innerHTML]` (Angular sanitizes again, but our pre-sanitized string is already safe), then in `ngAfterViewInit` run `Prism.highlightAllUnder(el)` on the rendered container. Prism only adds `<span class="...">` wrappers — no scripts — so this is safe. (Do not run Prism before sanitize on a raw string.)
- **Angular `[innerHTML]` caveat:** Angular's built-in sanitizer may strip Prism's class attributes if they look suspicious; to keep code block classes, render through a custom `DomSanitizer.bypassSecurityTrustHtml` **only** because the content was already DOMPurify-sanitized. Justify with a code comment.
- **Pipe:** Expose `| appMarkdown` (pure pipe) for simple cases; prefer the `MarkdownRenderer` directive/component for Prism highlighting.
- **Empty handling:** empty/whitespace input -> render an empty-state placeholder, never a broken block.

---

## 11. 3D Card Flip

CSS-only transform approach (no JS animation libs):

```css
.flip-scene {
  perspective: 1200px;
}
.flip-card {
  position: relative;
  width: 100%;
  height: 100%;
  transform-style: preserve-3d;
  transition: transform 600ms cubic-bezier(0.4, 0, 0.2, 1); /* explicit property */
}
.flip-card.is-flipped {
  transform: rotateY(180deg);
}
.flip-face {
  position: absolute;
  inset: 0;
  backface-visibility: hidden;
  -webkit-backface-visibility: hidden;
  display: flex;
  flex-direction: column;
}
.flip-back {
  transform: rotateY(180deg);
}
```

- Only `transform` is animated (compositor-friendly). No `transition: all`.
- `transform-origin: center`.
- **Accessibility:**
  - The card is a `<button>`/region with `role="button"`, `tabindex="0"`, `aria-label="Flashcard — press Space to reveal the answer"`. When flipped, `aria-label` updates to "Answer revealed — use 1/2/3/4 to rate".
  - The back face carries `aria-hidden="true"` until flipped; once flipped the front becomes `aria-hidden="true"` so screen readers announce the answer.
  - An `aria-live="polite"` region announces the current side ("Question" / "Answer").
  - **Reduced motion:** the `@media (prefers-reduced-motion: reduce)` block in `styles.css` collapses the 3D rotation to an instant content swap (no transform, no transition) — required by guidelines.
  - The flip is **interruptible**: pressing Space again (or a rating key) responds immediately; the transition does not block input.

---

## 12. Keyboard Shortcuts & Focus Management

| Shortcut          | Context                    | Action                                      |
| ----------------- | -------------------------- | ------------------------------------------- |
| `Space` / `Enter` | Study session              | Flip card (reveal answer)                   |
| `1`               | Study (after flip)         | Again                                       |
| `2`               | Study (after flip)         | Hard                                        |
| `3`               | Study (after flip)         | Good                                        |
| `4`               | Study (after flip)         | Easy                                        |
| `N`               | Study                      | Skip / next card (without rating)           |
| `Esc`             | Study / modal / drawer     | Exit session (with confirm) / close overlay |
| `/`               | Decks list / deck detail   | Focus search input                          |
| `D`               | Global (when not in input) | Toggle dark/light                           |
| `?`               | Global                     | Open shortcuts help modal                   |
| `B`               | Study (done)               | Back to deck                                |

- Shortcuts are disabled while focus is in a `<input>`/`<textarea>`/`[contenteditable]` (except `Esc`).
- **Focus management:** on study start, focus the flashcard. On flip, move focus to the `RatingControls` group (focus "Good" by default — the most common rating). On session done, focus the summary's primary action. On opening a modal/drawer, focus first interactive; trap focus; restore focus to trigger on close.
- A `ShortcutHelp` modal lists all bindings; togglable with `?` and from Settings.
- `settingsStore.keyboardShortcuts` toggles the whole system (a11y consideration for users who rely on keys for other purposes).

---

## 13. Build & Verify, Commit Discipline

- **Install:** `pnpm install`
- **Build (production):** `pnpm build` (`ng build`) — must exit 0 with no TODO/placeholder markers.
- **Test:** `pnpm test` (`vitest run`) — SRS engine + stores + import/export validators must pass. Coverage target: `core/srs/**` and `core/export-import/**` >= 90%.
- **Lint:** `pnpm lint` (`ng lint`) — zero errors.
- **Format check:** `pnpm format:check` — zero diffs (run `pnpm format` to fix).
- **Zero-placeholder rule:** no `// TODO`, no `// ... rest of code`, no `console.log` in committed code. SOLID, fully typed, no `any` (use `unknown` + type guards where needed).
- **Commit discipline:** after each phase passes its verify gate, `git init` (Phase 0) then `git add` + `git commit` using Conventional Commits. **Never `git push`.** One logical change per commit.
- **Responsive gate:** each phase commit must pass the 375px/1280px checkpoints listed in section 4.

---

## 14. Deployment (Vercel / Netlify)

The app is a static SPA. Build output: `dist/flashcard-srs/browser/` (Angular 22 `application` builder output directory).

**Vercel (primary)** — `vercel.json` (written by scaffold):

```json
{
  "buildCommand": "pnpm build",
  "outputDirectory": "dist/flashcard-srs/browser",
  "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }]
}
```

Deploy: `pnpm build` then `vercel --prod` (or connect repo; Vercel auto-detects pnpm via `packageManager` field).

**Netlify (alternative)** — `netlify.toml` (written by scaffold):

```toml
[build]
  command = "pnpm build"
  publish = "dist/flashcard-srs/browser"
[[redirects]]
  from = "/*"
  to = "/index.html"
  status = 200
```

The SPA rewrite is mandatory so deep links like `/decks/:id/study` resolve to `index.html`.

Set `packageManager: pnpm@11.x` in `package.json` (added by `ng new --package-manager=pnpm`) so both platforms use pnpm.

---

## 15. Phased Implementation Plan

Each phase is independently buildable and verifiable. Run the phase's verify command; if green, commit with the exact message. Responsive checkpoints are part of every UI phase's gate.

### Phase 0 — Scaffold & Tooling

**Deliverables:** Run the scaffold script (section 2). Confirm `pnpm install`, `pnpm build`, `pnpm test` (vitest with no specs yet — passes), `pnpm lint` all succeed. Folder tree exists. `styles.css` has Tailwind tokens. `vercel.json` + `netlify.toml` present.
**Verify:** `pnpm install && pnpm build && pnpm lint && pnpm test`
**Responsive checkpoint:** n/a (no UI yet) — confirm `body` background uses token at 375px.
**Commit:** `chore: scaffold angular 22 app with tailwind v4, vitest, eslint`

### Phase 1 — SRS Engine + Unit Tests

**Deliverables:** `core/models/*.model.ts` (all domain types). `core/srs/scheduler.ts` (interface), `sm2.scheduler.ts`, `leitner.scheduler.ts`, `scheduler.factory.ts`, `due-queue.ts`. `core/util/{date,id,clamp}.util.ts`. Full unit tests for SM-2 (ease clamping, interval sequence 1->6->6*EF, Again reset, Hard/Good/Easy modifiers, due date math across day boundaries), Leitner (box progression, interval powers), and `dueQueue` ordering + new-per-day cap.
**Verify:** `pnpm test` (coverage on `core/srs/**` >= 90%).
**Responsive checkpoint:** n/a (pure logic).
**Commit:** `feat(srs): implement SM-2 and Leitner schedulers with due-queue and tests`

### Phase 2 — Storage Layer + Seed + Import/Export Utilities

**Deliverables:** `core/storage/{storage.service,storage.keys,seed.loader}.ts`. `core/export-import/{json,csv}.{exporter,importer}.ts` + `schema.validator.ts`. Wire persistence in stores (stub stores created here, fleshed out in Phase 3). Seed loader reads the 4 JSON files. Validator + importer tests with malformed payloads.
**Verify:** `pnpm test` (storage + validator + csv round-trip tests green); `pnpm build`.
**Responsive checkpoint:** n/a.
**Commit:** `feat(storage): add localStorage service, seed loader, json/csv import-export`

### Phase 3 — Signals Stores + Markdown Service

**Deliverables:** `core/store/{deck,card,session,streak,settings}.store.ts` with full types, computed selectors, and `effect()` persistence. `core/markdown/markdown.service.ts` (marked + DOMPurify). `AppComponent` theme binding effect + `color-scheme`/`theme-color`. Bootstrap factory runs seed on first run. Store unit tests (add/update/remove, cascade delete, dueCount, applyReview end-to-end with a real scheduler).
**Verify:** `pnpm test && pnpm build`.
**Responsive checkpoint:** confirm `.dark` toggles on `<html>` at 375px.
**Commit:** `feat(state): add signals stores, markdown service, theme binding, bootstrap seed`

### Phase 4 — Atoms (UI Primitives) & Tokens

**Deliverables:** All `shared/atoms/*`: `Button`, `IconButton` (icon-only -> `aria-label` required), `Badge`, `Tag`, `Input`, `Textarea`, `ProgressBar`, `Surface` (card shell), `Modal`, `Drawer`, `Tooltip`, `Divider`, `Spinner`, `Icon` (inline SVG map, `aria-hidden` decorative). All use semantic token utilities; `focus-visible:ring-2 ring-accent`; tap targets >=44px; `touch-action: manipulation`; `prefers-reduced-motion` honored on any animated atom (Spinner).
**Verify:** `pnpm build && pnpm lint` (component specs optional but encouraged for Modal/Drawer focus trap).
**Responsive checkpoint:** every atom renders correctly at 375px and 1280px; modals become full-screen sheets at <640px.
**Commit:** `feat(ui): add atomic primitives (button, input, modal, drawer, icon, ...)`

### Phase 5 — Molecules & Organisms

**Deliverables:** `shared/molecules/*`: `DeckCard`, `CardRow`, `RatingControls`, `StatTile`, `EmptyState`, `SearchBar`, `TagInput`, `ConfirmDialog`, `ShortcutHelp`. `shared/organisms/*`: `AppShell`, `SidebarNav` (drawer on mobile), `TopBar`, `StudyFlashcard` (3D flip + a11y per section 11), `StreakCalendar`, `CardList` (table->cards), `DeckGrid`, `CardForm`, `DeckForm`, `SessionSummary`. `templates/default-layout.template.ts`.
**Verify:** `pnpm build && pnpm lint`.
**Responsive checkpoint:** full section 4.3 matrix verified for each organism at 375px and 1280px (sidebar->drawer, table->cards, grids stack, 2x2 rating grid on mobile).
**Commit:** `feat(ui): add molecules and organisms with responsive layouts`

### Phase 6 — Pages & Routing

**Deliverables:** `app.routes.ts` with all routes (section 8). `features/dashboard`, `features/decks/{decks-list,deck-detail}`, `features/cards/card-form`, `features/settings` pages. URL state sync (`?q=`, `?sort=`, `?tag=`, `?tab=`). `NotFoundPage`. Dashboard composes `StatTile`, `StreakCalendar`, due-today deck list. DecksList + DeckDetail compose grid/list with search/filter. CardForm uses markdown editor + live preview. Settings has theme toggle, goals, algo, shortcuts help, import/export buttons (wired in Phase 8).
**Verify:** `pnpm build && pnpm lint && pnpm test`.
**Responsive checkpoint:** every page verified at 375px and 1280px per section 4.3; deep links work after reload (SPA rewrite not needed in dev but confirm router handles `/decks/:id/cards/new`).
**Commit:** `feat(pages): add dashboard, decks, deck-detail, card-form, settings pages`

### Phase 7 — Study Session

**Deliverables:** `features/study/study-session.page.ts` using `sessionStore` + `StudyFlashcard` + `RatingControls` + `ProgressBar` + `SessionSummary`. Full keyboard map (section 12) with input-field guard. Focus management (focus card -> focus Good after flip -> focus summary action). "Again" re-queues in-session. On finish: `sessionStore.finish()` writes `SessionLog` + `streakStore.recordReviewDay()` + `cardStore` persistence. Exit-with-confirm (`Esc`) using `ConfirmDialog`, warning before discarding progress.
**Verify:** `pnpm build && pnpm lint && pnpm test` (sessionStore flow tests).
**Responsive checkpoint:** 3D flip + 2x2 rating at 375px; reduced-motion path swaps content instantly; no layout shift; progress bar pinned.
**Commit:** `feat(study): implement study session with 3d flip, keyboard nav, and summary`

### Phase 8 — Import/Export UI, Theming Polish, A11y Audit

**Deliverables:** Wire Settings import/export buttons to the Phase 2 utilities; file input with inline errors + focus-first-error; merge-strategy prompt (replace/merge/new). Final dark-mode contrast sweep on pastel chips and rating colors. `<meta name="theme-color">` updates. Run the **Web Interface Guidelines** review (see section 16); fix all CRITICAL/HIGH findings, then MEDIUM/LOW. Final `pnpm build` production verification.
**Verify:** `pnpm build && pnpm lint && pnpm test && pnpm format:check` (all green, zero TODOs).
**Responsive checkpoint:** full app pass at 375px + 1280px; both deployment configs validated against `dist/flashcard-srs/browser`.
**Commit:** `feat(polish): wire import-export ui, refine theming, fix a11y audit findings`

---

## 16. AUDIT — Web Interface Guidelines Review

After Phase 8 (and as a running gate during Phases 4–7), the builder must run the `web-design-guidelines` skill against all files under `src/app/shared/**` and `src/app/features/**` (and `src/app/app.component.ts`, `src/index.html`, `src/styles.css`).

**Process:**

1. Invoke the skill with the file pattern (it fetches the latest Vercel Web Interface Guidelines and reports `file:line` findings).
2. Triage findings by severity:
   - **CRITICAL / HIGH (fix first, blocks release):** missing `aria-label` on icon-only buttons; missing `<label>`/`aria-label` on form controls; `<div onClick>` used as button; `outline-none` without `focus-visible` replacement; `transition: all`; tap targets <44px; no `prefers-reduced-motion` handling on the flip/spinner; missing `overscroll-behavior: contain` on modal/drawer; destructive delete without confirm/undo; large card lists without virtualization (deck with >50 cards -> virtualize `CardList`); hardcoded date/number formats (use `Intl.DateTimeFormat` / `Intl.NumberFormat`); images/SVGs without dimensions or `alt`/`aria-hidden`.
   - **MEDIUM:** `...` -> `…`; straight `"` -> curly `“ ”`; `tabular-nums` on stat/streak numbers; `text-wrap: balance` on headings; empty-state coverage; URL state sync for filters; `touch-action: manipulation`; `color-scheme: dark` on `<html>`; `<meta name="theme-color">`; native `<select>` explicit colors.
   - **LOW:** non-breaking spaces around units (`10 MB` -> `10&nbsp;MB`); `scroll-margin-top` on any heading anchors; placeholder style (`…` + example pattern); active voice copy; Title Case headings; specific button labels ("Save Card" not "Continue").
3. Fix CRITICAL + HIGH in one batch -> commit. Fix MEDIUM in a second batch -> commit. Fix LOW in a third batch -> commit.
4. Re-run the skill until zero CRITICAL/HIGH remain. Record residual LOW findings (if any) as a short note in the PR description, not in code.

**Circuit breaker:** if a single guideline fix fails 3 attempts, stop, document the attempted fix + exact error + hypothesis, and wait for guidance (per repo AGENTS.md).

---

_End of PLAN.md_
