#!/usr/bin/env bash
# One-shot scaffold for the Flashcard SRS Angular app.
# Adapted from PLAN.md section 2: the app is generated in a temporary
# directory (so `ng new` runs in an empty folder) and then synced into the
# repository root (the app root). Every JSON/YAML file below is written as
# complete, parseable content - never `touch`ed empty.
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
APP=flashcard-srs
TMP_ROOT="$(mktemp -d)"
trap 'rm -rf "$TMP_ROOT"' EXIT

echo "==> Scaffolding into $TMP_ROOT"

# 1) Base Angular app (writes valid package.json, tsconfig*.json, angular.json)
#    --skip-install: dependencies are installed later in the repo root.
#    --zoneless=false: keep zone.js for max compatibility.
cd "$TMP_ROOT"
NG_CLI_ANALYTICS=false pnpm dlx @angular/cli@22.1.6 new "$APP" \
  --package-manager=pnpm --style=css --ssr=false --skip-tests --skip-git \
  --skip-install --defaults --zoneless=false

cd "$TMP_ROOT/$APP"

# 1b) Allow pnpm 11 to run build scripts for native deps (esbuild, tailwind oxide, etc.)
#     pnpm 11 reads this from pnpm-workspace.yaml; the key is `allowBuilds` (map).
cat << 'EOF' > pnpm-workspace.yaml
allowBuilds:
  '@parcel/watcher': true
  esbuild: true
  '@tailwindcss/oxide': true
  lmdb: true
  msgpackr-extract: true
EOF

# 2) Runtime + dev deps (installs the full tree)
pnpm add marked@18.0.11 dompurify@3.4.14 prismjs@1.30.0
pnpm add -D tailwindcss@4.3.3 @tailwindcss/postcss@4.3.3 postcss@8.5.26
pnpm add -D vitest@4.1.11 @analogjs/vitest-angular@2.7.1 @vitest/coverage-v8@4.1.11 jsdom@30.0.1 @testing-library/angular@19.4.2
pnpm add -D @types/prismjs@1.26.6 @types/node@26.4.0 prettier@3.9.6 prettier-plugin-tailwindcss@0.8.1

# 3) ESLint via Angular schematics (non-interactive)
NG_CLI_ANALYTICS=false pnpm dlx @angular/cli@22.1.6 add @angular-eslint/schematics --skip-confirmation

# 4) Package scripts (safe: pnpm pkg set never empties the file)
pnpm pkg set scripts.dev="ng serve"
pnpm pkg set scripts.build="ng build"
pnpm pkg set scripts.test="vitest run"
pnpm pkg set 'scripts["test:watch"]=vitest'
pnpm pkg set scripts.coverage="vitest run --coverage"
pnpm pkg set scripts.lint="ng lint"
pnpm pkg set scripts.format="prettier --write ."
pnpm pkg set 'scripts["format:check"]=prettier --check .'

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

# 9) Prettier (replace the CLI-generated .prettierrc)
rm -f .prettierrc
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
mkdir -p src/app/features/{dashboard,decks,cards,study,settings}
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

# 13) Sync generated app into the repository root (app root)
echo "==> Syncing into $REPO_ROOT"
rsync -a --exclude 'node_modules' --exclude '.angular' --exclude 'dist' "$TMP_ROOT/$APP/" "$REPO_ROOT/"

echo "Scaffold complete. Run: pnpm install && pnpm build"