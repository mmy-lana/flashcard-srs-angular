# PLAN.md — Feature: Rich starter decks, Reset action, Practice-anytime flow

> Scoped feature plan (Fix-Architect deliverable). Replaces the previous bug-fix
> plan that occupied this file (recover it via `git show 1b79786:PLAN.md` if
> needed). This file documents only the 4-part feature request: (1) replace the
> four seed JSONs with rich 16-card decks, (2) add a "Reset & Load Starter Decks"
> action in Settings, (3) remove artificial daily lockouts from the study flow,
> (4) verify with `pnpm test` + `pnpm build`. **No source code is modified by
> this plan — it is a blueprint for the build/fix phase.**

---

## 1. Root cause / decision summary

This is a feature, not a bug, but three pre-existing design gaps make the
feature non-trivial. They are restated here as the rationale for the chosen
implementation.

### 1.1 Starter decks are placeholder stubs
`src/assets/seed/*.json` contain 3 / 2 / 2 / 1 = **8** trivial cards total
(`hola`→`hello`, etc.). `SeedLoader.load()` statically imports them and maps
each to a `Deck` + `Card[]` with a fresh `sm2` SRS state. The JSON shape is
`{ "deck": { name, description, color }, "cards": [{ front, back, tags }] }`
and `resolveJsonModule: true` is set in `tsconfig.json`. We replace the card
arrays with 16 richly-formatted Markdown cards each (64 total), keeping deck
names and colors identical so the structural specs stay valid.

### 1.2 No "reset to starter" path exists
`LocalStorageService` has `get/set/remove/has/exportAll` but **no `clear()`**.
`BootstrapService.initialize()` is the only place that seeds: it early-returns
when `STORAGE_KEYS.seeded` is present, otherwise loads seeds, hydrates
`DeckStore`/`CardStore`, and sets `seeded=true`. The settings page already
has an `outcome` signal + `reportOutcome(message, isError)` + a `role="status"`
box (no toast component exists anywhere — grep-confirmed), so confirmation UX
is reused from that pattern.

**Chosen reset wiring (least invasive, SOLID):** add a scoped `clear()` to
`LocalStorageService` that removes only the app-managed keys (iterate
`Object.values(STORAGE_KEYS)`, mirroring `exportAll()`), then in the settings
page call `storage.clear()` followed by `bootstrap.initialize()`. Because
`clear()` removes the `seeded` key, `initialize()` no longer early-returns and
re-runs the full seed+hydrate+mark-seeded flow — the `seeded` flag is restored
**for free**, with zero duplication of the seed/hydrate/seeded logic and no
`STORAGE_KEYS` import leaking into the page. This is cleaner than option (b)
(iterating `STORAGE_KEYS` in the page) because it keeps key-knowledge inside the
storage service and reuses `BootstrapService`.

### 1.3 Study flow locks users out when nothing is due
`SessionStore.start(deckId, today)` builds the queue via `buildDueQueue(cards,
today, { newPerDay })`, which filters to due cards and slices `new` cards to
`newPerDay`. When the queue is empty, `start()` sets `status: 'done'`
immediately. `DeckDetailPage` disables the Study button when `dueCount() === 0`,
and `StudySessionPage`'s `studyAgain` re-calls `start(deckId, new Date())` — so
after a practice session (which future-dates every card) `dueCount` becomes 0
and Study Again loops into the empty/done summary. There is no "practice all"
notion.

**Chosen wiring (auto-detection, recommended over query params):** add an
optional third param `forceAllCards = false` to `SessionStore.start`. When true,
build the queue from **all** cards in the deck (or all cards if `deckId` is
null), ignoring due dates and the `newPerDay` cap, ordered by `srs.due`
ascending then `createdAt` ascending (deterministic). In `StudySessionPage.
startSession()`, compute `forceAllCards` automatically:
`deckId !== null && cardStore.getDueCountForDeck(deckId) === 0 &&
cardStore.getCardsByDeck(deckId).length > 0`. This makes Study Again "just work"
(after practice all cards are future-dated → dueCount 0 → practice mode
re-engages) **without any query-param plumbing**, and it makes a direct
bookmark load of `/decks/:id/study` when nothing is due start a practice
session instead of locking the user out. The deck-detail page only needs to
enable + relabel its button; `goStudy()` is unchanged.

**Why auto-detection over `?practice=1`:** the query-param approach requires
(a) the deck-detail page to append the param when `dueCount===0`, (b) the study
page to read and store it, and (c) `studyAgain` to re-read or re-append it —
three coupled touch points. Auto-detection has one source of truth (`dueCount`)
and zero param plumbing, and it solves the Study Again loop for free. Its only
edge case (deck with 0 cards) is guarded by the `length > 0` check and by the
deck-detail button being disabled when `cardCount === 0`.

---

## 2. Exact files to change (with justification)

| # | File | Change | Justification |
| --- | --- | --- | --- |
| 1 | `src/assets/seed/spanish-basics.json` | Replace `cards` array (16 cards), enrich `description`. | Part 1A. Color `pastel-rose` and name `"Spanish Basics"` unchanged. |
| 2 | `src/assets/seed/world-capitals.json` | Replace `cards` array (16 cards), enrich `description`. | Part 1B. Color `pastel-mint`, name `"World Capitals"` unchanged. |
| 3 | `src/assets/seed/js-trivia.json` | Replace `cards` array (16 cards), enrich `description`. | Part 1C. Color `pastel-sky`, name `"JS & TS Trivia"` unchanged. |
| 4 | `src/assets/seed/cli-commands.json` | Replace `cards` array (16 cards), enrich `description`. | Part 1D. Color `pastel-amber`, name `"CLI Commands"` unchanged. |
| 5 | `src/app/core/storage/storage.service.ts` | Add `clear()` to the `StorageService` interface and `LocalStorageService` impl; scopes removal to `Object.values(STORAGE_KEYS)`. | Part 2. Needed so the settings page can wipe app data without importing `STORAGE_KEYS` itself; mirrors existing `exportAll()` iteration. |
| 6 | `src/app/core/storage/storage.service.spec.ts` | Add one test: `clear()` removes every app-managed key. | Part 2/4. Keeps the spec honest about the new method behavior. |
| 7 | `src/app/features/settings/settings.page.ts` | Inject `LocalStorageService` + `BootstrapService`; add a "Starter decks" section with a danger "Reset & Load Starter Decks" button + `resetAndLoadStarterDecks()` handler that calls `storage.clear()` then `bootstrap.initialize()` and reports outcome. | Part 2. The page already injects `DeckStore`/`CardStore` and has `reportOutcome`; reusing `BootstrapService.initialize()` restores the `seeded` flag automatically. |
| 8 | `src/app/features/settings/settings.page.spec.ts` | Add one test: clicking the reset button re-seeds 4 decks / 64 cards, sets `seeded=true`, and reports success. | Part 2/4. Optional per the request but specified here to lock in the contract. |
| 9 | `src/app/core/store/session.store.ts` | Add optional 3rd param `forceAllCards = false` to `start()`; add `byPracticeOrder` comparator; when true, build the queue from all cards (sorted by `due` asc then `createdAt` asc), bypassing `buildDueQueue`. | Part 3. Existing 2-arg call sites (incl. all 14 calls in `session.store.spec.ts` and the one in `study-session.page.ts`) are unaffected because the param defaults to `false`. |
| 10 | `src/app/core/store/session.store.spec.ts` | Add two tests for `forceAllCards`: builds all-card queue ignoring due dates + `newPerDay`, and works with `deckId === null`. | Part 3/4. Locks in the new behavior; existing tests untouched. |
| 11 | `src/app/features/decks/deck-detail.page.ts` | Change Study button: `[disabled]="cardCount() === 0"` and label `Study` when `dueCount > 0`, else `Practice All Cards (X)`. `goStudy()` unchanged. | Part 3. Enables practice entry when nothing is due; auto-detection in the study page handles the rest. `cardCount` computed already exists. |
| 12 | `src/app/features/study/study-session.page.ts` | Inject `CardStore`; in `startSession()` compute `forceAllCards` (auto-detect) and pass it to `sessionStore.start(deckId, new Date(), forceAllCards)`. | Part 3. Fixes the Study-Again lockout loop and makes direct loads practice-ready. The `studyAgain` → `startSession()` binding already exists and needs no change. |

**Explicitly NOT changed (out of scope, with reason):**

- `src/app/shared/organisms/session-summary/session-summary.ts` — `studyAgain`
  output + `(studyAgain)="startSession()"` binding already exist; Study Again is
  fixed purely by the `startSession()` change in the study page.
- `src/app/core/store/bootstrap.service.ts` — reused as-is; `initialize()` already
  does seed+hydrate+mark-seeded.
- `src/app/core/storage/seed.loader.ts` — mapping logic is unchanged; it already
  handles arbitrary-length `cards` arrays.
- `src/app/core/srs/due-queue.ts` — untouched; practice mode bypasses
  `buildDueQueue` entirely (ordering lives in `session.store.ts`).
- `src/app/app.routes.ts` — no new routes; `withComponentInputBinding` already
  binds `:id` to `deckId`.
- `src/app/app.config.ts` — `BootstrapService` initializer unchanged.
- Export/import specs (`csv.*`, `json.*`, `schema.validator.spec.ts`) — their
  `'hola'`/`'hello'` strings are independent local fixtures, not seed content.
- `card.store.spec.ts` — its `front: 'hola'` is a local `add()` fixture, not the
  seed JSON. Unaffected.

---

## 3. Risk assessment

| Risk | Severity | Mitigation |
| --- | --- | --- |
| Seed JSON invalid (bad escaping, trailing comma) breaks `resolveJsonModule` + `ng build` | High | §4.1 specifies exact JSON; uses only `\n` escapes and single quotes/backticks for quoting (no `\"` needed); no regex backslash classes; the build step + a `JSON.parse` mental check are the gate. Each file has exactly 16 card objects. |
| `seed.loader.spec.ts` assertions break (count 8, `front === 'hola'`) | High | §4.5 updates the count to `64` and swaps the content spot-check to a substring match on the new ordering card. Deck-name + color + SRS assertions stay valid. |
| `clear()` nukes unrelated localStorage keys | Medium | `clear()` iterates only `Object.values(STORAGE_KEYS)` — not `localStorage.clear()`. The added spec asserts all app keys are removed. |
| `seeded` flag not restored after reset → duplicates on next reload | High | Reusing `bootstrap.initialize()` (which sets `seeded=true` at its end) is the mitigation; the settings spec asserts `localStorage.getItem('flashcard-srs.seeded')` is present after reset. |
| Adding 3rd param to `start()` breaks existing 2-arg callers | Low | Optional param with default `false`; the 14 spec calls and the 1 page call keep using 2 args. New spec cases cover `true`. |
| Auto-detection picks practice mode unexpectedly (e.g. new deck with all cards due today but `dueCount` race) | Low | `getDueCountForDeck` is a synchronous computed over `cardStore`; `startSession()` reads it at call time. Only triggers when dueCount is exactly 0. Normal study (dueCount > 0) is unaffected. |
| Study Again after a real (due) session behaves differently | Low | After a due session, some cards may still be due (e.g. `again` re-queues within the session but final `rate` future-dates them). If any remain due, `dueCount > 0` → Study Again runs a normal due session (correct). If none remain due, practice mode (acceptable — no lockout). |
| Deck with 0 cards shows "Practice All Cards (0)" | Low | Button is `[disabled]="cardCount() === 0"`, so the 0-card label never renders as clickable. |
| Settings reset wipes sessions/streak/settings in memory vs storage mismatch | Low | `clear()` removes the keys; store effects re-persist only when their signals change. On next full reload, stores rehydrate from the now-empty storage (defaults). Acceptable for a destructive "reset" action and matches the literal "clear localStorage" requirement. |
| Markdown not rendering rich content | Low | `MarkdownService.toHtml` uses marked (gfm + breaks) + DOMPurify + Prism; headings, lists, inline code, fenced code blocks all already supported. |
| Responsive / a11y: new reset button on mobile | Low | Reuses existing `app-button` (≥44px tap target); placed in the data tab inside an `app-surface`; `reportOutcome` status box is existing a11y pattern (`role="status"`, `aria-live`). |
| `noUnusedLocals` / lint after edits | Low | Plan lists exact imports to add/remove per file (e.g. `CardStore` + `BootstrapService` + `LocalStorageService` in study/settings pages). |

Overall: **medium risk concentrated in JSON validity + spec updates; logic
changes are additive and backward-compatible.**

---

## 4. Ordered fix checklist

### Part 1 — Seed JSONs (write these four files verbatim)

> JSON rules used throughout: string values in double quotes; newlines as `\n`;
> bullet lines as `\n* `; bold `**...**`, italics `*...*`, headings `### ...`
> and fenced code ```` ```javascript ```` are literal characters (no escaping);
> quoting inside content uses **single quotes** or **backticks** only (never
> unescaped `"`); **no backslash sequences other than `\n`** (so no `\d`-style
> regex classes). Each file has exactly **16** card objects. Deck names and
> colors are unchanged from the originals.

#### 4.1A `src/assets/seed/spanish-basics.json`

```json
{
  "deck": {
    "name": "Spanish Basics",
    "description": "Practical travel and conversational Spanish with pronunciation notes and example sentences.",
    "color": "pastel-rose"
  },
  "cards": [
    {
      "front": "**How do you politely order food or a drink in Spanish?**\n\n*Context: 'I would like a coffee, please.'*",
      "back": "### **Quisiera un cafe, por favor.**\n\n* **Breakdown:** *Quisiera* = I would like (polite conditional of *querer*).\n* **Pronunciation:** kee-see-EH-rah oon kah-FEH, por fah-VOR.\n* **Alternative:** *Me gustaria un cafe, por favor.*\n* **Tip:** *quisiera* is more deferential than *quiero* (I want).",
      "tags": ["ordering", "restaurant", "grammar"]
    },
    {
      "front": "**How do you say 'Good morning' in Spanish?**\n\n*Context: greeting someone before noon.*",
      "back": "### **Buenos dias.**\n\n* **Breakdown:** *buenos* = good, *dias* = days.\n* **Pronunciation:** BWEH-nos DEE-ahs.\n* **Usage:** Use until roughly noon; afterwards switch to *buenas tardes*.\n* **Example:** *Buenos dias, ?como esta usted?* (Good morning, how are you?)",
      "tags": ["greeting", "time", "politeness"]
    },
    {
      "front": "**How do you ask 'How are you?' in Spanish?**\n\n*Context: both formal and informal.*",
      "back": "### **?Como estas? / ?Como esta usted?**\n\n* *?Como estas?* — informal (friends, peers).\n* *?Como esta usted?* — formal (strangers, elders).\n* **Pronunciation:** KOH-mo es-TAHS / KOH-mo es-TAH oos-TED.\n* **Common reply:** *Bien, ?y tu?* (Fine, and you?)",
      "tags": ["greeting", "conversation", "formality"]
    },
    {
      "front": "**How do you say 'thank you' and 'please' in Spanish?**\n\n*Context: basic politeness.*",
      "back": "### **Gracias** and **Por favor.**\n\n* *Gracias* = thank you. Pronunciation: GRAH-see-ahs.\n* *Muchas gracias* = thank you very much.\n* *Por favor* = please. Pronunciation: por fah-VOR.\n* **Example:** *Un agua, por favor. ¡Gracias!* (A water, please. Thank you!)",
      "tags": ["politeness", "basics"]
    },
    {
      "front": "**How do you ask 'Where is the restroom?' in Spanish?**\n\n*Context: asking for directions.*",
      "back": "### **?Donde esta el bano?**\n\n* **Breakdown:** *?donde?* = where, *esta* = is (location), *el bano* = the restroom.\n* **Pronunciation:** DOHN-deh es-TAH el BAH-nyo.\n* **Generalize:** *?Donde esta el hotel?* / *?Donde esta el aeropuerto?*\n* **Reply pattern:** *Esta a la derecha.* (It is on the right.)",
      "tags": ["directions", "travel", "questions"]
    },
    {
      "front": "**How do you call for help in an emergency in Spanish?**\n\n*Context: urgent situations.*",
      "back": "### **¡Ayuda!** / **¡Socorro!**\n\n* *¡Ayuda!* = Help! Pronunciation: ah-YOO-dah.\n* *¡Socorro!* = Help! (stronger, desperate). Pronunciation: soh-KOR-roh.\n* **Call a doctor:** *¡Necesito un medico!* (I need a doctor!)\n* **Call the police:** *¡Llame a la policia!* (Call the police!)",
      "tags": ["emergency", "travel", "safety"]
    },
    {
      "front": "**How do you count from 1 to 10 in Spanish?**\n\n*Context: prices, quantities, exchanging money.*",
      "back": "### **Numbers 1–10**\n\n* 1 *uno* (OO-noh) · 2 *dos* (dohs) · 3 *tres* (trehs)\n* 4 *cuatro* (KWAH-troh) · 5 *cinco* (SEEN-koh)\n* 6 *seis* (says) · 7 *siete* (see-EH-teh) · 8 *ocho* (OH-choh)\n* 9 *nueve* (noo-EH-veh) · 10 *diez* (dee-EHS)\n* **Example:** *Dos cafes, por favor.* (Two coffees, please.)",
      "tags": ["numbers", "basics", "shopping"]
    },
    {
      "front": "**What is the difference between *ser* and *estar* (both mean 'to be')?**\n\n*Context: a core grammar distinction.*",
      "back": "### **Ser** (essence) vs **Estar** (state/location)\n\n* *Ser* — permanent or essential: identity, origin, time.\n  * *Soy de Mexico.* (I am from Mexico.)\n* *Estar* — temporary state or location.\n  * *Estoy cansado.* (I am tired.) · *El hotel esta alli.* (The hotel is there.)\n* **Mnemonic:** *ser* = DOCTOR (Description, Occupation, Characteristic, Time, Origin, Relationship); *estar* = PLACE (Position, Location, Action, Condition, Emotion).",
      "tags": ["grammar", "verbs", "fundamentals"]
    },
    {
      "front": "**How do you ask for the bill at a restaurant in Spanish?**\n\n*Context: finishing a meal.*",
      "back": "### **La cuenta, por favor.**\n\n* **Breakdown:** *la cuenta* = the bill / the check.\n* **Pronunciation:** lah KWEHN-tah, por fah-VOR.\n* **Alternative:** *?Me trae la cuenta?* (Could you bring me the bill?)\n* **Cultural note:** In Spain it is common to ask aloud; tipping is small (round up the total).",
      "tags": ["restaurant", "ordering", "politeness"]
    },
    {
      "front": "**How do you ask 'How much does it cost?' in Spanish?**\n\n*Context: shopping and markets.*",
      "back": "### **?Cuanto cuesta?** / **?Cuanto vale?**\n\n* *?Cuanto cuesta?* = How much does it cost? Pronunciation: KWAHN-toh KWEHS-tah.\n* For plural items: *?Cuanto cuestan?* (How much do they cost?)\n* **Example:** *?Cuanto cuesta este sombrero?* (How much does this hat cost?)\n* **Tip:** pair with the 1–10 numbers card for prices.",
      "tags": ["shopping", "numbers", "questions"]
    },
    {
      "front": "**How do you ask 'What time is it?' in Spanish?**\n\n*Context: schedules and meetings.*",
      "back": "### **?Que hora es?**\n\n* **Breakdown:** *que hora* = what hour / what time.\n* **Pronunciation:** keh OH-rah ehs.\n* **Reply:** *Son las tres.* (It is three o'clock.) · *Es la una.* (It is one.)\n* **Note:** use *es la* only for one o'clock; use *son las* for all other hours.",
      "tags": ["time", "questions", "basics"]
    },
    {
      "front": "**How do you introduce yourself in Spanish?**\n\n*Context: meeting someone new.*",
      "back": "### **Me llamo...** / **Mi nombre es...**\n\n* *Me llamo Ana.* = My name is Ana (literally: I call myself Ana). Pronunciation: meh YAH-moh.\n* *Mi nombre es Ana.* = My name is Ana (more formal).\n* **Follow up:** *Mucho gusto.* (Nice to meet you.)\n* **Ask back:** *?Y tu, como te llamas?* (And you, what is your name?)",
      "tags": ["conversation", "greeting", "basics"]
    },
    {
      "front": "**How do you use the verb *tener* (to have) in Spanish?**\n\n*Context: age, possession, needs.*",
      "back": "### **Tener** — to have\n\n* **Present conjugation:** *tengo* (I have), *tienes* (you have), *tiene* (he/she/you-formal has), *tenemos* (we have).\n* **Age idiom:** *Tengo veinte anos.* = I am twenty years old (literally: I have twenty years).\n* **Obligation:** *Tengo que ir.* = I have to go.\n* **Hunger/thirst:** *Tengo sed.* (I am thirsty.) · *Tengo hambre.* (I am hungry.)",
      "tags": ["verbs", "grammar", "fundamentals"]
    },
    {
      "front": "**How do you say 'sorry' or 'excuse me' in Spanish?**\n\n*Context: apologies and passing by.*",
      "back": "### **Lo siento** / **Perdon** / **Con permiso.**\n\n* *Lo siento* = I am sorry (sympathy or regret). Pronunciation: loh see-EHN-toh.\n* *Perdon* = Excuse me / pardon me (mild apology or to get attention).\n* *Con permiso* = Excuse me (literally 'with permission') — use when passing through or leaving.\n* **Example:** *¡Perdon! ?Donde esta el metro?* (Excuse me! Where is the subway?)",
      "tags": ["politeness", "conversation", "basics"]
    },
    {
      "front": "**How do you tell a taxi driver to go to your hotel in Spanish?**\n\n*Context: arrival and transport.*",
      "back": "### **Al hotel... por favor.**\n\n* *Al hotel Plaza, por favor.* = To the Plaza hotel, please.\n* **Pronunciation:** ahl oh-TEHL PLAH-sah, por fah-VOR.\n* **Agree the fare first:** *?Cuanto cuesta hasta el centro?* (How much to downtown?)\n* **En route:** *Gire a la izquierda.* (Turn left.) · *Siga recto.* (Go straight.)",
      "tags": ["travel", "directions", "transport"]
    },
    {
      "front": "**How do you say 'goodbye' in Spanish?**\n\n*Context: leaving a conversation.*",
      "back": "### **Adios** / **Hasta luego.**\n\n* *Adios* = goodbye (final). Pronunciation: ah-DYOHS.\n* *Hasta luego* = see you later. Pronunciation: AHS-tah LWEH-goh.\n* **Variations:** *Hasta manana* (see you tomorrow) · *Hasta pronto* (see you soon).\n* **Casual:** *Chao* (bye, common in Latin America).",
      "tags": ["greeting", "farewell", "basics"]
    }
  ]
}
```

#### 4.1B `src/assets/seed/world-capitals.json`

```json
{
  "deck": {
    "name": "World Capitals",
    "description": "Country-to-capital mapping with continent, currency, and trivia.",
    "color": "pastel-mint"
  },
  "cards": [
    {
      "front": "**What is the capital of Australia?**\n\n*Hint: It is NOT Sydney or Melbourne.*",
      "back": "### **Canberra**\n\n* **Continent:** Oceania\n* **Currency:** Australian Dollar (AUD)\n* **Trivia:** Chosen as a compromise between rival cities Sydney and Melbourne in 1908; a purpose-built capital.\n* **Population:** ~400,000 — far smaller than Sydney or Melbourne.",
      "tags": ["oceania", "capitals", "geography"]
    },
    {
      "front": "**What is the capital of Japan?**\n\n*Hint: It was once called Edo.*",
      "back": "### **Tokyo**\n\n* **Continent:** Asia\n* **Currency:** Japanese Yen (JPY)\n* **Trivia:** The world's largest metropolitan area by population (~37 million).\n* **Name:** Renamed from Edo to Tokyo ('Eastern Capital') in 1868.",
      "tags": ["asia", "capitals", "geography"]
    },
    {
      "front": "**What is the capital of Canada?**\n\n*Hint: It is NOT Toronto.*",
      "back": "### **Ottawa**\n\n* **Continent:** Americas (North)\n* **Currency:** Canadian Dollar (CAD)\n* **Trivia:** Chosen by Queen Victoria in 1857 as a compromise between Toronto and Montreal.\n* **Language:** Officially bilingual (English and French).",
      "tags": ["americas", "capitals", "geography"]
    },
    {
      "front": "**What is the capital of Brazil?**\n\n*Hint: It is NOT Rio de Janeiro or Sao Paulo.*",
      "back": "### **Brasilia**\n\n* **Continent:** South America\n* **Currency:** Brazilian Real (BRL)\n* **Trivia:** A planned city inaugurated in 1960, shaped like an airplane when viewed from above.\n* **Architect:** Designed largely by Oscar Niemeyer.",
      "tags": ["americas", "capitals", "geography"]
    },
    {
      "front": "**What is the capital of the United States?**\n\n*Hint: It is NOT New York City.*",
      "back": "### **Washington, D.C.**\n\n* **Continent:** Americas (North)\n* **Currency:** United States Dollar (USD)\n* **Trivia:** The 'D.C.' stands for the District of Columbia, a federal district — not a state.\n* **Named after:** George Washington and Christopher Columbus.",
      "tags": ["americas", "capitals", "geography"]
    },
    {
      "front": "**What is the capital of Egypt?**\n\n*Hint: It sits on the Nile river.*",
      "back": "### **Cairo**\n\n* **Continent:** Africa\n* **Currency:** Egyptian Pound (EGP)\n* **Trivia:** One of the largest cities in Africa and the Arab world (~21 million metro).\n* **Nickname:** *Masr* in Egyptian Arabic — the same word used for all of Egypt.",
      "tags": ["africa", "capitals", "geography"]
    },
    {
      "front": "**What is the capital of Kenya?**\n\n*Hint: Its name comes from a Maasai phrase for 'cool waters.'*",
      "back": "### **Nairobi**\n\n* **Continent:** Africa\n* **Currency:** Kenyan Shilling (KES)\n* **Trivia:** Founded as a rail depot in 1899; the only capital city bordering a national park (Nairobi National Park).\n* **Name:** From the Maasai *Enkare Nairobi* ('cool waters').",
      "tags": ["africa", "capitals", "geography"]
    },
    {
      "front": "**What is the capital of South Africa?**\n\n*Hint: It actually has THREE capitals.*",
      "back": "### **Pretoria** (executive), **Cape Town** (legislative), **Bloemfontein** (judicial)\n\n* **Continent:** Africa\n* **Currency:** South African Rand (ZAR)\n* **Trivia:** The only country with three capital cities, one per branch of government.\n* **Largest city:** Johannesburg (not a capital).",
      "tags": ["africa", "capitals", "geography"]
    },
    {
      "front": "**What is the capital of India?**\n\n*Hint: It is a territory within a larger metro area.*",
      "back": "### **New Delhi**\n\n* **Continent:** Asia\n* **Currency:** Indian Rupee (INR)\n* **Trivia:** A district within the larger city of Delhi; built by the British and inaugurated in 1931.\n* **Note:** 'Delhi' is the region; 'New Delhi' is the capital district.",
      "tags": ["asia", "capitals", "geography"]
    },
    {
      "front": "**What is the capital of China?**\n\n*Hint: Its name means 'Northern Capital.'*",
      "back": "### **Beijing**\n\n* **Continent:** Asia\n* **Currency:** Chinese Yuan (CNY / RMB)\n* **Trivia:** 'Beijing' means 'Northern Capital'; the southern counterpart was Nanjing ('Southern Capital').\n* **Landmark:** Home to the Forbidden City and the Great Wall's Badaling section.",
      "tags": ["asia", "capitals", "geography"]
    },
    {
      "front": "**What is the capital of Russia?**\n\n*Hint: It is NOT Saint Petersburg.*",
      "back": "### **Moscow**\n\n* **Continent:** Europe (mostly)\n* **Currency:** Russian Ruble (RUB)\n* **Trivia:** The most populous city entirely within Europe (~13 million).\n* **Landmark:** Red Square and the Kremlin sit at its heart.",
      "tags": ["europe", "capitals", "geography"]
    },
    {
      "front": "**What is the capital of France?**\n\n*Hint: The 'City of Light.'*",
      "back": "### **Paris**\n\n* **Continent:** Europe\n* **Currency:** Euro (EUR)\n* **Trivia:** Known as *La Ville Lumiere* ('The City of Light') for its early adoption of street lighting.\n* **Landmark:** The Eiffel Tower was built for the 1889 World's Fair.",
      "tags": ["europe", "capitals", "geography"]
    },
    {
      "front": "**What is the capital of the United Kingdom?**\n\n*Hint: It lies on the River Thames.*",
      "back": "### **London**\n\n* **Continent:** Europe\n* **Currency:** Pound Sterling (GBP)\n* **Trivia:** Founded by the Romans as *Londinium* around 43 CE.\n* **Landmark:** Home to the Houses of Parliament and Big Ben.",
      "tags": ["europe", "capitals", "geography"]
    },
    {
      "front": "**What is the capital of Argentina?**\n\n*Hint: Its residents are called *portenos* ('people of the port').*",
      "back": "### **Buenos Aires**\n\n* **Continent:** South America\n* **Currency:** Argentine Peso (ARS)\n* **Trivia:** 'Buenos Aires' means 'fair winds'; an autonomous city, not part of any province.\n* **Culture:** The birthplace of the tango.",
      "tags": ["americas", "capitals", "geography"]
    },
    {
      "front": "**What is the capital of Norway?**\n\n*Hint: It hosts the annual Nobel Peace Prize ceremony.*",
      "back": "### **Oslo**\n\n* **Continent:** Europe\n* **Currency:** Norwegian Krone (NOK)\n* **Trivia:** Founded around 1040 as a Viking settlement; renamed Christiania (then Kristiania) before reverting to Oslo in 1925.\n* **Landmark:** The Nobel Peace Prize is awarded here each December.",
      "tags": ["europe", "capitals", "geography"]
    },
    {
      "front": "**What is the capital of New Zealand?**\n\n*Hint: It is NOT Auckland.*",
      "back": "### **Wellington**\n\n* **Continent:** Oceania\n* **Currency:** New Zealand Dollar (NZD)\n* **Trivia:** The southernmost capital city of an independent state.\n* **Note:** Auckland is the largest city, but Wellington has been the capital since 1865.",
      "tags": ["oceania", "capitals", "geography"]
    }
  ]
}
```

#### 4.1C `src/assets/seed/js-trivia.json`

```json
{
  "deck": {
    "name": "JS & TS Trivia",
    "description": "Core JavaScript and TypeScript concepts with Markdown code snippets.",
    "color": "pastel-sky"
  },
  "cards": [
    {
      "front": "**What is the difference between `==` and `===` in JavaScript?**",
      "back": "### **Loose (`==`) vs Strict (`===`) Equality**\n\n* `==` performs **type coercion** before comparison:\n```javascript\n0 == false; // true\n'' == 0;     // true\n```\n* `===` compares both **value and type** without coercion:\n```javascript\n0 === false; // false\n'' === 0;    // false\n```\n* **Rule of thumb:** always prefer `===` (and `!==`) to avoid surprising coercions.",
      "tags": ["operators", "type-coercion", "fundamentals"]
    },
    {
      "front": "**What is a `closure` in JavaScript?**\n\n*Context: functions that remember their lexical scope.*",
      "back": "### **Closure**\n\n* A closure is a function bundled with references to its surrounding lexical scope.\n* The inner function retains access to outer variables even after the outer function returns.\n```javascript\nfunction counter() {\n  let n = 0;\n  return () => ++n;\n}\nconst inc = counter();\ninc(); // 1\ninc(); // 2\n```\n* **Uses:** data privacy, partial application, and currying.",
      "tags": ["functions", "scope", "fundamentals"]
    },
    {
      "front": "**What is the difference between `var`, `let`, and `const`?**\n\n*Context: variable declarations.*",
      "back": "### **`var` vs `let` vs `const`**\n\n* `var` — function-scoped, hoisted, reassignable (avoid in modern code).\n* `let` — block-scoped, not usable before its line (temporal dead zone), reassignable.\n* `const` — block-scoped, must be assigned at declaration, binding cannot be reassigned.\n```javascript\nlet count = 0;\nconst pi = 3.14;\ncount = 1;     // ok\n// pi = 3;     // TypeError\n```\n* **Note:** `const` prevents reassignment, not mutation of object contents.",
      "tags": ["variables", "fundamentals", "es6"]
    },
    {
      "front": "**What is *hoisting* in JavaScript?**\n\n*Context: why can you call a function before its declaration line?*",
      "back": "### **Hoisting**\n\n* Declarations are moved to the top of their scope during compilation.\n* `function` declarations are fully hoisted (callable early).\n* `var` is hoisted and initialized as `undefined`.\n* `let`/`const` are hoisted but stay in the **temporal dead zone** until their declaration line.\n```javascript\ngreet(); // ok — function declaration hoisted\nfunction greet() { console.log('hi'); }\nconsole.log(x); // undefined (var)\nvar x = 1;\n```",
      "tags": ["hoisting", "scope", "fundamentals"]
    },
    {
      "front": "**How does `this` differ between arrow functions and regular functions?**",
      "back": "### **`this` in Arrow vs Regular Functions**\n\n* Regular functions: `this` is set by **how the function is called**.\n* Arrow functions: `this` is inherited from the **lexical scope** (where it was defined).\n```javascript\nconst obj = {\n  name: 'A',\n  reg() { return this.name; },   // 'A'\n  arr: () => this.name,          // undefined (lexical this)\n};\n```\n* **Tip:** use arrow functions for callbacks that need the enclosing `this`.",
      "tags": ["functions", "this", "fundamentals"]
    },
    {
      "front": "**What is the relationship between `async/await` and `Promise`?**",
      "back": "### **`async`/`await` is syntax over Promises**\n\n* An `async` function always returns a `Promise`.\n* `await` pauses until the Promise settles, then yields its value (or throws on rejection).\n```javascript\nasync function load() {\n  try {\n    const res = await fetch('/api');\n    return await res.json();\n  } catch (err) {\n    console.error(err);\n  }\n}\n```\n* **Equivalence:** `await p` replaces `.then(v => ...)`; `try/catch` replaces `.catch`.",
      "tags": ["async", "promises", "es6"]
    },
    {
      "front": "**How do `map`, `filter`, and `reduce` differ?**\n\n*Context: array transformations.*",
      "back": "### **`map` / `filter` / `reduce`**\n\n* `map` — transform each element; returns a new array of the same length.\n* `filter` — keep elements that pass a predicate.\n* `reduce` — accumulate elements into a single value.\n```javascript\nconst nums = [1, 2, 3, 4];\nnums.map(n => n * 2);                 // [2, 4, 6, 8]\nnums.filter(n => n % 2);              // [1, 3]\nnums.reduce((sum, n) => sum + n, 0);  // 10\n```",
      "tags": ["arrays", "functional", "es6"]
    },
    {
      "front": "**How does the JavaScript event loop handle microtasks vs macrotasks?**",
      "back": "### **Event Loop: Microtasks vs Macrotasks**\n\n* The call stack runs to completion, then the loop drains the **microtask queue** entirely before running one **macrotask**.\n* Microtasks: `Promise.then`, `queueMicrotask`, `MutationObserver`.\n* Macrotasks: `setTimeout`, `setInterval`, I/O, rendering.\n```javascript\nconsole.log('1');\nsetTimeout(() => console.log('4'), 0);\nPromise.resolve().then(() => console.log('3'));\nconsole.log('2');\n// logs: 1, 2, 3, 4\n```",
      "tags": ["event-loop", "async", "fundamentals"]
    },
    {
      "front": "**Which values are *falsy* in JavaScript?**",
      "back": "### **Falsy values**\n\n* The six falsy primitives: `false`, `0`, `-0`, `''`, `null`, `undefined`.\n* Plus `NaN` (Not-a-Number).\n* Everything else is truthy — including `'0'`, `[]`, `{}`, and `'false'`.\n```javascript\nBoolean('');     // false\nBoolean('0');    // true\nBoolean([]);     // true\nBoolean(null);   // false\n```\n* **Gotcha:** an empty array `[]` is truthy; check `.length` for emptiness.",
      "tags": ["type-coercion", "fundamentals", "operators"]
    },
    {
      "front": "**What do the spread (`...`) and rest (`...`) operators do?**",
      "back": "### **Spread vs Rest**\n\n* **Spread** expands an iterable into individual elements (in array/object/call literals).\n* **Rest** collects multiple elements into one array (in function params or destructuring).\n```javascript\nconst nums = [1, 2];\nconst copy = [...nums, 3];        // [1, 2, 3]\nconst merged = { ...{ a: 1 }, b: 2 }; // { a: 1, b: 2 }\nfunction sum(...all) { return all.reduce((a, b) => a + b, 0); }\nsum(1, 2, 3); // 6\n```",
      "tags": ["es6", "arrays", "functions"]
    },
    {
      "front": "**How does object and array *destructuring* work?**",
      "back": "### **Destructuring**\n\n* Unpack values from arrays or properties from objects into distinct variables.\n```javascript\nconst [first, ...rest] = [1, 2, 3];   // first=1, rest=[2,3]\nconst { name, age = 0 } = { name: 'A' }; // name='A', age=0\nfunction greet({ name }) { return 'hi ' + name; }\n```\n* **Renames:** `const { name: who } = obj;` binds `who`.\n* **Defaults:** `= value` applies when the source is `undefined`.",
      "tags": ["es6", "arrays", "objects"]
    },
    {
      "front": "**What is the difference between `typeof` and `instanceof`?**",
      "back": "### **`typeof` vs `instanceof`**\n\n* `typeof x` returns a type **string**; safe on undeclared variables (returns `'undefined'`).\n* `x instanceof C` checks the **prototype chain** against a constructor.\n```javascript\ntypeof 1;          // 'number'\ntypeof null;       // 'object' (historic bug)\ntypeof (() => {}); // 'function'\n[] instanceof Array; // true\nnew Date() instanceof Date; // true\n```\n* **Pitfall:** `typeof null` is `'object'`; use `x === null` to test null.",
      "tags": ["operators", "types", "fundamentals"]
    },
    {
      "front": "**What is the difference between `null` and `undefined`?**",
      "back": "### **`null` vs `undefined`**\n\n* `undefined` — a variable has been declared but not assigned a value (the language's default).\n* `null` — an intentional 'no value' assigned by the developer.\n```javascript\nlet a;            // undefined\nlet b = null;     // null\ntypeof a;         // 'undefined'\ntypeof b;         // 'object'\na == b;           // true  (loose)\na === b;          // false (strict)\n```\n* **Convention:** use `null` for 'empty by design'; rely on `undefined` for 'not yet set'.",
      "tags": ["types", "fundamentals", "operators"]
    },
    {
      "front": "**What are template literals and which features do they add?**",
      "back": "### **Template literals**\n\n* Backtick-delimited strings with multi-line text and `${expression}` interpolation.\n* Tagged templates let a function process the literal parts and values.\n```javascript\nconst name = 'A';\nconst msg = `Hi ${name},\n2 + 2 = ${2 + 2}.`;\n// 'Hi A,\n// 2 + 2 = 4.'\n```\n* **Tip:** no need to escape quotes inside backticks (single/double quotes are literal).",
      "tags": ["es6", "strings", "fundamentals"]
    },
    {
      "front": "**What is the difference between a TypeScript `interface` and a `type` alias?**",
      "back": "### **`interface` vs `type`**\n\n* `interface` — describes object shapes only; open for **declaration merging** (re-declaration extends it).\n* `type` — a general alias; can express unions, tuples, primitives, and mapped types.\n```typescript\ninterface User { name: string }\ninterface User { age: number }   // merges -> { name; age }\ntype ID = string | number;\ntype Pair = [string, number];\n```\n* **Convention:** prefer `interface` for extensible object contracts; use `type` for unions and helpers.",
      "tags": ["typescript", "types", "fundamentals"]
    },
    {
      "front": "**What is a TypeScript *generic* and why use one?**",
      "back": "### **Generics**\n\n* A generic is a type parameter that lets a function or class preserve the relationship between input and output types.\n```typescript\nfunction first<T>(arr: T[]): T | undefined {\n  return arr[0];\n}\nconst n = first([1, 2, 3]);   // number\nconst s = first(['a', 'b']);  // string\n```\n* **Constraints:** `function len<T extends { length: number }>(x: T): number { return x.length; }`\n* **Benefit:** type safety without duplication — one implementation, precise types per call.",
      "tags": ["typescript", "generics", "fundamentals"]
    }
  ]
}
```

#### 4.1D `src/assets/seed/cli-commands.json`

```json
{
  "deck": {
    "name": "CLI Commands",
    "description": "Essential Linux and Bash command-line workflows with flag breakdowns.",
    "color": "pastel-amber"
  },
  "cards": [
    {
      "front": "**How do you search for the word `TODO` across all files in the current directory recursively?**",
      "back": "### **`grep -rnw . -e 'TODO'`** or **`ripgrep` (`rg 'TODO'`)**\n\n* **Flags breakdown:**\n  * `-r` / `-R`: recursive search\n  * `-n`: show line numbers\n  * `-w`: match whole words only\n* **Case-insensitive:** add `-i` (e.g. `grep -rniw . -e 'todo'`).\n* **Faster:** `rg 'TODO'` is recursive and respects `.gitignore` by default.",
      "tags": ["search", "grep", "bash"]
    },
    {
      "front": "**How do you find files by name recursively?**",
      "back": "### **`find . -name 'needle.txt'`**\n\n* `.` — start in the current directory (recursively).\n* `-name` — case-sensitive match on the file name; use `-iname` for case-insensitive.\n* **By extension:** `find . -name '*.log'`\n* **Faster alternative:** `fd needle` (ripgret's sibling; ignores `.gitignore` by default).",
      "tags": ["search", "find", "bash"]
    },
    {
      "front": "**What do the most useful `ls` flags do?**",
      "back": "### **`ls -lah`**\n\n* `-l` — long listing (permissions, owner, size, date).\n* `-a` — show hidden files (those starting with `.`).\n* `-h` — human-readable sizes (e.g. `4.0K` instead of `4096`).\n* **Sort by size:** `ls -lhS`; **by time:** `ls -lht`.\n* **One-line tip:** `ls -lah` is the everyday 'show me everything readable' combo.",
      "tags": ["files", "ls", "bash"]
    },
    {
      "front": "**How do you navigate directories and show where you are?**",
      "back": "### **`cd`** and **`pwd`**\n\n* `cd path` — change into `path`; `cd ..` — up one level; `cd ~` (or just `cd`) — home.\n* `cd -` — jump back to the **previous** directory.\n* `pwd` — print the current working directory (absolute path).\n* **Tip:** `pushd dir` / `popd` keep a stack of directories for scripted navigation.",
      "tags": ["navigation", "cd", "bash"]
    },
    {
      "front": "**How do file permission symbols like `rwxr-xr-x` map to `chmod`?**",
      "back": "### **Symbolic permissions with `chmod`**\n\n* Three triplets: **user / group / others**, each `r` (read) `w` (write) `x` (execute).\n* `chmod u+x file` — add execute for the user.\n* `chmod g-w file` — remove write for the group.\n* `chmod o=r file` — set others to read-only.\n* **Full example:** `chmod u=rwx,g=rx,o=rx file` yields `rwxr-xr-x`.",
      "tags": ["permissions", "chmod", "linux"]
    },
    {
      "front": "**How do you set permissions with a numeric mode like `755`?**",
      "back": "### **Numeric `chmod`**\n\n* Each digit = user / group / others; `r=4`, `w=2`, `x=1` (sum them).\n* `7` = 4+2+1 = `rwx`; `5` = 4+1 = `r-x`; `0` = no access.\n* `chmod 755 script.sh` -> `rwxr-xr-x` (owner full, others read+execute).\n* `chmod 644 file` -> `rw-r--r--` (typical for regular files).\n* **Recursively:** `chmod -R 755 dir/`.",
      "tags": ["permissions", "chmod", "linux"]
    },
    {
      "front": "**How do pipes (`|`) and redirects (`>`, `>>`) work?**",
      "back": "### **Pipes and redirection**\n\n* `|` sends one command's **stdout** to the next command's **stdin**.\n* `>` writes stdout to a file (overwriting); `>>` appends.\n* `2>` redirects **stderr**; `&>` redirects both stdout and stderr.\n```bash\nls -l | grep '.md' > md-files.txt\ncmd 2> errors.log &> all.log\n```\n* **Read input:** `cmd < input.txt` feeds a file into stdin.",
      "tags": ["pipes", "redirect", "bash"]
    },
    {
      "front": "**How do you inspect and kill running processes?**",
      "back": "### **`ps`, `kill`, and friends**\n\n* `ps aux` — list all processes (user, pid, cpu, command).\n* `kill <pid>` — send SIGTERM (graceful); `kill -9 <pid>` — SIGKILL (force).\n* `killall node` — kill by **name**.\n* **Live view:** `top` or `htop` for an interactive, updating process table.",
      "tags": ["processes", "kill", "linux"]
    },
    {
      "front": "**How do you check disk and directory space usage?**",
      "back": "### **`du` and `df`**\n\n* `df -h` — free space per mounted filesystem (human-readable).\n* `du -sh dir` — total size of `dir` (summarized, human-readable).\n* `du -sh * | sort -h` — sizes of all items here, smallest to largest.\n* **Tip:** `ncdu` is an interactive `du` that makes finding big files easy.",
      "tags": ["disk", "du", "linux"]
    },
    {
      "front": "**How do you connect to a remote machine over SSH?**",
      "back": "### **`ssh` basics**\n\n* `ssh user@host` — log in to `host` as `user`.\n* `ssh -p 2222 user@host` — use a non-default port.\n* `ssh -i ~/.ssh/id_ed25519 user@host` — use a specific private key.\n* **Copy files:** `scp file.txt user@host:/path/` (or `rsync -avz src/ user@host:dest/`).",
      "tags": ["ssh", "network", "remote"]
    },
    {
      "front": "**How do you create and extract a `tar` archive?**",
      "back": "### **`tar` create / extract**\n\n* **Create gzip:** `tar -czvf archive.tar.gz dir/`\n* **Extract gzip:** `tar -xzvf archive.tar.gz`\n* **Flags:** `c` create, `x` extract, `z` gzip, `v` verbose, `f` file name.\n* **List without extracting:** `tar -tzvf archive.tar.gz`.",
      "tags": ["archive", "tar", "bash"]
    },
    {
      "front": "**How do you make an HTTP request from the command line?**",
      "back": "### **`curl` basics**\n\n* `curl https://api.example.com` — GET and print the body.\n* `curl -X POST -d 'a=1&b=2' URL` — POST form data.\n* `curl -H 'Content-Type: application/json' -d '{\"x\":1}' URL` — POST JSON.\n* **Inspect headers only:** `curl -I URL`. **Follow redirects:** `curl -L URL`.",
      "tags": ["curl", "http", "network"]
    },
    {
      "front": "**How do you replace text in a file with `sed`?**",
      "back": "### **`sed` substitution**\n\n* `sed 's/foo/bar/g' file.txt` — print with every `foo` replaced by `bar`.\n* `sed -i 's/foo/bar/g' file.txt` — edit the file **in place**.\n* The trailing `g` replaces **all** matches per line; without it only the first.\n* **Delimiters:** use a different char to avoid escaping slashes: `sed 's#/usr/bin#/opt/bin#g' file`.",
      "tags": ["sed", "text", "bash"]
    },
    {
      "front": "**How do you print a specific column from a file with `awk`?**",
      "back": "### **`awk` column printing**\n\n* `awk '{print $2}' file.txt` — print the 2nd whitespace-delimited field of each line.\n* `awk -F',' '{print $1}' file.csv` — use `,` as the field separator.\n* `awk '{sum += $1} END {print sum}' nums.txt` — sum the first column.\n* **Tip:** `$0` is the whole line; `NR` is the line number; `NF` is the field count.",
      "tags": ["awk", "text", "bash"]
    },
    {
      "front": "**How do you set and export an environment variable in Bash?**",
      "back": "### **`export` and env vars**\n\n* `export VAR=value` — set `VAR` in the current shell **and** child processes.\n* `VAR=value cmd` — set `VAR` for **one** command only.\n* `printenv VAR` / `echo $VAR` — read it back; `env` lists all.\n* **Persist:** add `export VAR=value` to `~/.bashrc` or `~/.zshrc`.",
      "tags": ["environment", "export", "bash"]
    },
    {
      "front": "**How do you reuse recent commands with Bash history?**",
      "back": "### **History and bang expansions**\n\n* `history` — list recent commands by number.\n* `!!` — re-run the previous command (e.g. `sudo !!`).\n* `!n` — re-run command number `n`; `!git` — re-run the last command starting with `git`.\n* **Search:** `Ctrl+R` then type to fuzzy-search history backward.\n* **Tip:** `history -c` clears the current session's history list.",
      "tags": ["history", "bash", "productivity"]
    }
  ]
}
```

> **Count check:** spanish 16 + capitals 16 + js 16 + cli 16 = **64** cards. Every
> `front`/`back` uses only `\n` escapes; quoted phrases use single quotes or
> backticks; code fences use ```` ```javascript ```` (no backslash classes). Each
> `tags` array has 2–3 lowercase entries.

---

### Part 2 — "Reset & Load Starter Decks" in Settings

#### 4.2A `src/app/core/storage/storage.service.ts` — add `clear()`

Add `clear(): void;` to the `StorageService` interface (after `exportAll`):

```ts
export interface StorageService {
  get<T>(key: string, fallback: T): T;
  set<T>(key: string, value: T): void;
  remove(key: string): void;
  has(key: string): boolean;
  exportAll(): Record<string, unknown>;
  clear(): void; // remove every app-managed key (scoped, not localStorage.clear())
}
```

Implement in `LocalStorageService` (mirrors `exportAll`'s iteration):

```ts
  clear(): void {
    if (!this.storage) {
      return;
    }
    for (const key of Object.values(STORAGE_KEYS)) {
      this.storage.removeItem(key);
    }
  }
```

(`STORAGE_KEYS` is already imported at the top of the file — no new import.)

#### 4.2B `src/app/features/settings/settings.page.ts` — reset button + handler

**Imports to add** (top of file, with the other `core/store` imports):

```ts
import { BootstrapService } from '../../core/store/bootstrap.service';
import { LocalStorageService } from '../../core/storage/storage.service';
```

**Injections to add** in the class body (next to the existing `deckStore`/`cardStore`):

```ts
  private readonly storage = inject(LocalStorageService);
  private readonly bootstrap = inject(BootstrapService);
```

**Template — add a "Starter decks" section inside the `@case ('data')` block.**
Insert this immediately **after** the existing Export buttons `<div>` (the one
containing "Export JSON" / "Export CSV") and **before** the `<app-divider
class="my-4" />` that precedes the import section, so the data tab reads:
exports → divider → starter decks → divider → import. Concretely, add a new
divider + section right after the closing `</div>` of the export `<div>`:

```html
            <app-divider class="my-4" />

            <div>
              <span class="text-fg mb-1.5 block text-sm font-medium">Starter decks</span>
              <p class="text-fg-muted mb-3 text-sm">
                Clear all your decks, cards, sessions, and settings, then reload the four
                built-in starter decks. This cannot be undone.
              </p>
              <app-button
                variant="danger"
                leadingIcon="trash"
                (clicked)="resetAndLoadStarterDecks()"
              >
                Reset &amp; Load Starter Decks
              </app-button>
            </div>
```

(`trash` is an existing `IconName`; `&amp;` renders `&` in the button label. The
`role="status"` outcome box already lives below in the same `@case`, so the
confirmation message reuses it — no new markup for feedback.)

**Handler — add this method** alongside `exportJson()`/`exportCsv()`:

```ts
  protected resetAndLoadStarterDecks(): void {
    this.storage.clear();
    this.bootstrap.initialize();
    this.reportOutcome(
      `Reset complete. Loaded ${this.deckStore.decks().length} starter deck(s) and ${this.cardStore.cards().length} card(s).`,
      false,
    );
  }
```

**Why this restores `seeded`:** `storage.clear()` removes every app key
including `flashcard-srs.seeded`; `bootstrap.initialize()` sees `has(seeded)`
is false, so it runs the full seed → hydrate `DeckStore`/`CardStore` →
`storage.set(STORAGE_KEYS.seeded, true)` flow. The deck/card stores' persist
effects then re-write the hydrated data. No `STORAGE_KEYS` import is needed in
the page; no duplicated seed logic.

#### 4.2C `src/app/core/storage/storage.service.spec.ts` — add `clear()` test

Append inside the `describe('LocalStorageService', ...)` block:

```ts
  it('clears all app-managed keys but leaves unrelated keys untouched', () => {
    service.set(STORAGE_KEYS.decks, [{ id: 'd1' }]);
    service.set(STORAGE_KEYS.cards, [{ id: 'c1' }]);
    service.set(STORAGE_KEYS.seeded, true);
    window.localStorage.setItem('someone-else-key', 'keep-me');

    service.clear();

    for (const key of Object.values(STORAGE_KEYS)) {
      expect(service.has(key)).toBe(false);
    }
    expect(window.localStorage.getItem('someone-else-key')).toBe('keep-me');
  });
```

(`STORAGE_KEYS` is already imported in the spec; `Object` is a global.)

#### 4.2D `src/app/features/settings/settings.page.spec.ts` — add reset test

Append inside the existing `describe('SettingsPage data tools', ...)` block:

```ts
  it('resets storage and reloads the four starter decks with seeded flag set', async () => {
    const user = userEvent.setup();
    await render(SettingsPage);

    const deckStore = TestBed.inject(DeckStore);
    const cardStore = TestBed.inject(CardStore);
    // Pre-populate with user data to prove it is wiped.
    deckStore.add({ name: 'My Deck', description: '', color: 'pastel-lavender', tags: [] });
    cardStore.add({ deckId: deckStore.decks()[0].id, front: 'q', back: 'a', tags: [] });
    await TestBed.flushEffects();

    await user.click(screen.getByRole('tab', { name: 'Data & tools' }));
    await user.click(screen.getByRole('button', { name: /Reset & Load Starter Decks/ }));

    expect(deckStore.decks()).toHaveLength(4);
    expect(cardStore.cards()).toHaveLength(64);
    expect(window.localStorage.getItem('flashcard-srs.seeded')).not.toBeNull();
    expect(screen.getByRole('status').textContent).toContain('Reset complete');
  });
```

> The button label contains `&` rendered as `&`; a regex `/Reset & Load Starter
> Decks/` matches it via testing-library's accessible-name matcher.

---

### Part 3 — Practice / Study flow polish

#### 4.3A `src/app/core/store/session.store.ts` — `forceAllCards` param

**Add a comparator function** at module scope (next to the existing private
helpers, e.g. just above the `@Injectable` line or just below the imports):

```ts
/** Deterministic ordering for practice mode: due date ascending, then createdAt ascending. */
function byPracticeOrder(a: Card, b: Card): number {
  const dueCompare = a.srs.due.localeCompare(b.srs.due);
  if (dueCompare !== 0) {
    return dueCompare;
  }
  return a.createdAt.localeCompare(b.createdAt);
}
```

(`Card` is already imported as a type at the top of the file.)

**Change the `start` signature and body** from:

```ts
  start(deckId: string | null, today: Date): void {
    this._history.set([]);
    const cards = deckId === null ? this.cardStore.cards() : this.cardStore.getCardsByDeck(deckId);
    const queue = buildDueQueue(cards, today, {
      newPerDay: this.settingsStore.settings().newPerDay,
    });
    const ids = queue.map((c) => c.id);
```

to:

```ts
  start(deckId: string | null, today: Date, forceAllCards = false): void {
    this._history.set([]);
    const cards = deckId === null ? this.cardStore.cards() : this.cardStore.getCardsByDeck(deckId);
    const queue = forceAllCards
      ? [...cards].sort(byPracticeOrder)
      : buildDueQueue(cards, today, {
          newPerDay: this.settingsStore.settings().newPerDay,
        });
    const ids = queue.map((c) => c.id);
```

The rest of `start()` (the `this._state.set({ ... })` with `cardsDue: ids.length`
and `status: ids.length === 0 ? 'done' : 'active'`) is **unchanged** — so
`cardsDue` automatically equals the full queue length in practice mode, and
`progress` works without modification.

**Behavior contract:**
- `forceAllCards === false` (default): identical to today. All 14 existing spec
  calls and the study page call keep working with 2 args.
- `forceAllCards === true`: queue = all cards in scope (deck's cards, or every
  card when `deckId === null`), ignoring due dates and `newPerDay`; ordered by
  `srs.due` ascending then `createdAt` ascending; `cardsDue` = full count.

#### 4.3B `src/app/core/store/session.store.spec.ts` — add `forceAllCards` tests

Append inside `describe('SessionStore', ...)`:

```ts
  it('forceAllCards builds the queue from every card, ignoring due dates and newPerDay', () => {
    const store = TestBed.inject(SessionStore);
    // Make newPerDay tiny so a due-only queue would be capped to 1.
    TestBed.inject(SettingsStore).update({ newPerDay: 1 });
    cardStore.hydrate([
      makeCard('future-a', { due: toIsoDate(new Date(2026, 8, 5)) }),
      makeCard('future-b', { due: toIsoDate(new Date(2026, 8, 6)) }),
      makeCard('due-now', { due: toIsoDate(TODAY) }),
    ]);
    store.start('deck-1', TODAY, true);
    expect(store.state().status).toBe('active');
    expect(store.state().cardsDue).toBe(3);
    // due ascending: 'due-now' (today) before the two future cards.
    expect(store.current()?.id).toBe('due-now');
  });

  it('forceAllCards with deckId null includes every card across all decks', () => {
    const store = TestBed.inject(SessionStore);
    cardStore.hydrate([
      makeCard('a', { deckId: 'deck-1', due: toIsoDate(new Date(2026, 9, 1)) }),
      makeCard('b', { deckId: 'deck-2', due: toIsoDate(new Date(2026, 9, 2)) }),
    ]);
    store.start(null, TODAY, true);
    expect(store.state().cardsDue).toBe(2);
  });
```

**Imports to add** at the top of the spec:

```ts
import { SettingsStore } from './settings.store';
```

(`makeCard` already accepts a `Partial<SrsState>`; to override `deckId` we pass
it in the partial via the second arg — but `makeCard`'s signature is
`makeCard(id, state: Partial<SrsState>)`. To set `deckId` in the second test,
either extend `makeCard` to accept a card-level override, or build the card
inline. Simplest: extend `makeCard` to `makeCard(id, overrides: Partial<Card> = {})`
merging into the card (not just `srs`). **Specified change:** update `makeCard`
to spread `overrides` over the whole card and over `srs`:)

Replace the existing `makeCard` with:

```ts
function makeCard(id: string, overrides: Partial<Card> = {}): Card {
  return {
    id,
    deckId: 'deck-1',
    front: `front-${id}`,
    back: `back-${id}`,
    tags: [],
    createdAt: '2026-08-29T00:00:00.000Z',
    updatedAt: '2026-08-29T00:00:00.000Z',
    srs: {
      algo: 'sm2',
      state: 'new',
      ease: 2.5,
      intervalDays: 0,
      reps: 0,
      lapses: 0,
      box: 1,
      due: toIsoDate(TODAY),
      lastReviewed: null,
    },
    ...overrides,
    srs: { ...{ due: toIsoDate(TODAY), state: 'new' }, ...overrides.srs },
  };
}
```

> This keeps all existing call sites valid: `makeCard('c1')`,
> `makeCard('c1', { due: ... })` (the `due` now lives under `srs` via the
> `...overrides.srs` merge — but the existing call sites pass `{ due: ... }` at
> the **top level**, not under `srs`). **Important:** the current spec calls
> `makeCard('c1', { due: toIsoDate(new Date(2026, 8, 5)) })` and
> `makeCard('review-1', { state: 'review', due: ... })` — i.e. they pass
> `Partial<SrsState>` (srs fields) directly. To preserve those calls **without
> editing every call site**, keep `makeCard`'s second parameter as
> `Partial<SrsState>` and add a **separate** optional third param for card-level
> overrides:
>
> ```ts
> function makeCard(id: string, srsOverrides: Partial<SrsState> = {}, cardOverrides: Partial<Card> = {}): Card {
>   return {
>     id,
>     deckId: 'deck-1',
>     front: `front-${id}`,
>     back: `back-${id}`,
>     tags: [],
>     createdAt: '2026-08-29T00:00:00.000Z',
>     updatedAt: '2026-08-29T00:00:00.000Z',
>     srs: {
>       algo: 'sm2',
>       state: 'new',
>       ease: 2.5,
>       intervalDays: 0,
>       reps: 0,
>       lapses: 0,
>       box: 1,
>       due: toIsoDate(TODAY),
>       lastReviewed: null,
>       ...srsOverrides,
>     },
>     ...cardOverrides,
>   };
> }
> ```
>
> Then the second new test uses `makeCard('a', { due: ... }, { deckId: 'deck-2' })`.
> **Adopt this version** (it is the one that keeps all 14 existing 2-arg calls
> and all `makeCard('x', { srs fields })` calls unchanged). Update the second new
> test accordingly:
>
> ```ts
>   it('forceAllCards with deckId null includes every card across all decks', () => {
>     const store = TestBed.inject(SessionStore);
>     cardStore.hydrate([
>       makeCard('a', { due: toIsoDate(new Date(2026, 9, 1)) }),
>       makeCard('b', { due: toIsoDate(new Date(2026, 9, 2)) }, { deckId: 'deck-2' }),
>     ]);
>     store.start(null, TODAY, true);
>     expect(store.state().cardsDue).toBe(2);
>   });
> ```

(`Card` and `SrsState` are already imported as types in this spec.)

#### 4.3C `src/app/features/decks/deck-detail.page.ts` — button label + enabled

Replace the Study button block (currently):

```html
              <app-button leadingIcon="play" [disabled]="dueCount() === 0" (clicked)="goStudy()">
                Study
              </app-button>
```

with:

```html
              <app-button
                leadingIcon="play"
                [disabled]="cardCount() === 0"
                (clicked)="goStudy()"
              >
                {{ dueCount() === 0 ? 'Practice All Cards (' + cardCount() + ')' : 'Study' }}
              </app-button>
```

**No other change** to `deck-detail.page.ts`. `cardCount` and `dueCount`
computeds already exist; `goStudy()` already navigates to `/decks/:id/study`.
The `dueLabel()` badge ("X due") is unchanged. When `dueCount > 0` the label is
`Study` and the button is enabled (cardCount > 0 since dueCount > 0 implies
cards exist). When `dueCount === 0 && cardCount > 0` the label is
`Practice All Cards (X)` and enabled. When `cardCount === 0` the button is
disabled (nothing to study/practice).

#### 4.3D `src/app/features/study/study-session.page.ts` — auto-detect practice

**Import + inject `CardStore`.** Add to the imports at the top:

```ts
import { CardStore } from '../../core/store/card.store';
```

Add to the class injections (next to `sessionStore`/`settingsStore`):

```ts
  private readonly cardStore = inject(CardStore);
```

**Rewrite `startSession()`** from:

```ts
  protected startSession(): void {
    if (this.sessionStore.state().status === 'done') this.sessionStore.finish();
    this.sessionStore.start(this.deckId(), new Date());
    if (this.sessionStore.state().status === 'active') {
      // Focus the flashcard when the session begins.
      requestAnimationFrame(() => {
        (document.querySelector('app-study-flashcard .flip-card') as HTMLElement | null)?.focus();
      });
    }
  }
```

to:

```ts
  protected startSession(): void {
    if (this.sessionStore.state().status === 'done') this.sessionStore.finish();
    const deckId = this.deckId();
    // Practice mode: when a specific deck has nothing due but does have cards,
    // study ALL of its cards (ignoring due dates / newPerDay). This also makes
    // "Study Again" re-run the full deck after a practice session future-dates
    // every card, instead of locking the user out.
    const forceAllCards =
      deckId !== null &&
      this.cardStore.getDueCountForDeck(deckId) === 0 &&
      this.cardStore.getCardsByDeck(deckId).length > 0;
    this.sessionStore.start(deckId, new Date(), forceAllCards);
    if (this.sessionStore.state().status === 'active') {
      // Focus the flashcard when the session begins.
      requestAnimationFrame(() => {
        (document.querySelector('app-study-flashcard .flip-card') as HTMLElement | null)?.focus();
      });
    }
  }
```

**No template change.** The `(studyAgain)="startSession()"` binding on
`<app-session-summary>` is already correct and now restarts in practice mode
when nothing is due. The `@switch` on `sessionStore.state().status` ('done' →
summary, 'active' → study, else → empty state) is unchanged.

**Flow verification (why each entry point now works):**
- Deck-detail **Study** (dueCount > 0): `goStudy()` → study route →
  `startSession()` sees `getDueCountForDeck > 0` → `forceAllCards = false` →
  normal due session.
- Deck-detail **Practice All Cards (X)** (dueCount === 0, cards > 0):
  `goStudy()` → study route → `forceAllCards = true` → all cards, ordered by
  due/createdAt.
- **Study Again** after a practice session: every card was future-dated by the
  scheduler during the practice run → `getDueCountForDeck === 0` →
  `forceAllCards = true` → restarts the full deck. **Lockout loop eliminated.**
- **Study Again** after a due session where some cards remain due:
  `getDueCountForDeck > 0` → `forceAllCards = false` → normal due session
  (correct).
- **Global `/study`** (deckId null): `deckId !== null` is false →
  `forceAllCards = false` → normal due-only behavior (unchanged).
- **Direct load** of `/decks/:id/study` with nothing due: auto-practice (no
  lockout).

---

## 5. Tests to update / add (exact assertions)

### 5.1 `src/app/core/storage/seed.loader.spec.ts` (UPDATE — required)

| Test | Current | New |
| --- | --- | --- |
| `loads the four starter decks` | asserts deck names `['Spanish Basics','JS & TS Trivia','World Capitals','CLI Commands']` | **Unchanged** — names preserved. |
| `generates unique deck and card ids` | unique ids | **Unchanged.** |
| `links every card to its deck` | `expect(cards).toHaveLength(8)` | **Change to** `expect(cards).toHaveLength(64)` // 16 + 16 + 16 + 16. |
| `assigns valid deck colors and default SRS state...` | colors in list; srs defaults | **Unchanged** — colors and `createNewSrsState` are identical. |
| `preserves seed card content and tags` | `cards.filter(c => c.front === 'hola')[0]` → back `'hello'`, tags `['greeting']` | **Replace** with a spot-check on the new ordering card: |

New body for the content test:

```ts
  it('preserves seed card content and tags', () => {
    const { cards } = new SeedLoader().load();
    const ordering = cards.find((c) => c.front.includes('politely order food'));
    expect(ordering).toBeTruthy();
    expect(ordering!.back).toContain('Quisiera');
    expect(ordering!.tags).toContain('ordering');
    // Sanity: a JS card carries a fenced code block in its back.
    const equality = cards.find((c) => c.front.includes('`==` and `===`'));
    expect(equality?.back).toContain('```javascript');
  });
```

### 5.2 `src/app/core/store/session.store.spec.ts` (UPDATE + ADD)

- **UPDATE** `makeCard` to the 3-arg form `(id, srsOverrides, cardOverrides)`
  shown in §4.3B (keeps all existing 2-arg / srs-field calls valid).
- **ADD** the `SettingsStore` import.
- **ADD** the two `forceAllCards` tests shown in §4.3B.
- All 14 existing `store.start(...)` two-arg calls remain valid (3rd param
  defaults to `false`).

### 5.3 `src/app/core/storage/storage.service.spec.ts` (ADD)

- **ADD** the `clear()` test shown in §4.2C. Existing 6 tests untouched.

### 5.4 `src/app/features/settings/settings.page.spec.ts` (ADD)

- **ADD** the reset-button test shown in §4.2D. Existing 2 tests untouched (the
  reset button is not clicked by them).

### 5.5 No other specs change

Confirmed by grep: the only spec that reads seed JSON **content** is
`seed.loader.spec.ts`. The `'hola'`/`'hello'` strings in `card.store.spec.ts`,
`csv.*`, `json.*`, `schema.validator.spec.ts` are local fixtures unrelated to
the seed files. No `deck-detail.page.spec.ts` or `study-session.page.spec.ts`
exists. `due-queue.spec.ts` is untouched (practice mode bypasses
`buildDueQueue`).

---

## 6. Verification steps

### 6.1 Automated gates (must all pass)

```bash
# from repo root
pnpm install            # no lockfile change expected
pnpm test               # vitest run — all specs green
pnpm build              # ng build — exit 0, no type errors
pnpm lint               # ng lint — zero errors
pnpm format:check       # zero diffs (run pnpm format if it fails)
```

**Success criteria:**
- `pnpm test`: every spec file passes. In particular:
  - `seed.loader.spec.ts`: 64 cards, 4 decks, content spot-check passes.
  - `session.store.spec.ts`: all 14 pre-existing tests + 2 new `forceAllCards`
    tests pass.
  - `storage.service.spec.ts`: 6 + 1 (`clear`) tests pass.
  - `settings.page.spec.ts`: 2 + 1 (reset) tests pass.
- `pnpm build`: `dist/flashcard-srs/browser` produced; AOT reports no errors.
  In particular: no JSON parse errors from the four seed files (proves
  `resolveJsonModule` validity), no "Cannot find name 'byPracticeOrder'", no
  unused-import errors (`CardStore`/`BootstrapService`/`LocalStorageService`
  all used), no `noUnusedLocals`/`noUnusedParameters` failures.
- `pnpm lint`: zero errors.
- `pnpm format:check`: zero diffs.

### 6.2 Manual runtime verification

```bash
pnpm start              # ng serve, then exercise the flows below
```

1. **Fresh seed load:** clear localStorage in DevTools, reload. Dashboard shows
   4 decks; deck counts are 16 each (64 cards total). Open a deck — cards
   render rich Markdown (headings, bullets, code blocks, inline code).
2. **Reset action:** add a custom deck + card. Go to Settings → Data & tools →
   click "Reset & Load Starter Decks". The status box shows "Reset complete.
   Loaded 4 starter deck(s) and 64 card(s)." Dashboard now shows only the 4
   starter decks (custom deck gone). Reload the page — still exactly 4 decks /
   64 cards (no duplicate decks; `seeded` flag held). Check
   `localStorage.getItem('flashcard-srs.seeded')` is `"true"` in DevTools.
3. **Practice button:** pick a deck whose cards are all due (fresh seed). Study
   it fully so every card is future-dated. Return to deck detail — the button
   now reads "Practice All Cards (16)" and is enabled; the "X due" badge reads
   0. Click it → a session starts with all 16 cards (progress bar advances
   across 16). Complete it.
4. **Study Again loop fixed:** from the summary of that practice session, click
   "Study Again" — the full 16-card practice session restarts (no "Nothing due
   right now" lockout). Repeat to confirm no loop.
5. **Normal Study preserved:** in a deck with dueCount > 0, the button reads
   "Study" and starts a due-only session (respecting `newPerDay`).
6. **Empty deck guard:** delete all cards in a deck. Its button is disabled
   (cardCount === 0); no "Practice All Cards (0)" clickable state.
7. **Keyboard flow** still works end-to-end (Space reveal → 1–4 rate → N skip →
   Esc exit → B back) — unchanged by these edits.
8. **Undo** still works in both due and practice sessions (unchanged `undo()`
   path).

### 6.3 Responsive & a11y spot-check (per project rules)

- At **375px**: the new "Starter decks" section stacks vertically; the danger
  reset button is full-width-friendly (≥44px tap target via `app-button`); the
  `role="status"` confirmation is announced by screen readers
  (`aria-live="polite"`). The deck-detail "Practice All Cards (16)" label wraps
  without overflow; the button stays ≥44px tall.
- At **1280px+**: the data tab sections sit comfortably in the surface; the
  reset button sits on its own row; the study session layout is unchanged.
- Keyboard-only: Tab to "Reset & Load Starter Decks", Enter, hear the status
  announcement; Tab to "Practice All Cards (16)", Enter, study the deck.

### 6.4 Commit discipline (per AGENTS.md)

After §6.1 gates are green, stage the changed files and commit in batches with
Conventional Commits, e.g.:

```
feat(seed): replace starter decks with 16 rich markdown cards each
feat(settings): add reset-and-load starter decks action
feat(study): add practice-all-cards mode to remove daily lockouts
test: update seed/session/storage/settings specs for new feature
```

Do **not** commit `PLAN.md` unless the team wants it tracked. Do **not**
`git push`.

---

## 7. Out of scope (explicitly not done)

- No change to `session-summary.ts`, `bootstrap.service.ts`, `seed.loader.ts`,
  `due-queue.ts`, `app.routes.ts`, `app.config.ts`, or any export/import spec.
- No new route or query param; no toast/snackbar component.
- No change to scheduler algorithms, SRS models, or the markdown renderer.
- No change to the `BootstrapService.initialize()` early-return contract.
- `PLAN.md` itself is an analysis artifact; not committed unless requested.
