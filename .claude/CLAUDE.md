# CLAUDE.md

Guide for Claude Code when working in this repository. Player-facing rules live in `README.md`; this file explains how the code works.

**Vocabulary:** use the terms in [`.claude/docs/glossary.md`](docs/glossary.md) (own board, opponent board, active board, action, unfired cell, etc.) in code comments, docs and answers.

@../AGENTS.md

## What this is

**Ship Fighter** is a two-player, one-device naval battle game. It's an Angular 21 standalone app that runs entirely in the browser: no backend, no auth, no network multiplayer. It deploys to GitHub Pages as an installable, offline-capable PWA.

## Commands

| Command | What it does |
|---|---|
| `npm start` | Dev server (`ng serve --host 0.0.0.0`, port 4200). Runs `audio:embed` first. |
| `npm run build` | Production build into `dist/`. Runs `audio:embed` first. |
| `npm test` | Unit tests: `node --experimental-strip-types --test tests/*.test.ts`. No Angular TestBed; the tests import `src/*.ts` directly. |
| `npm run test:ui` | Playwright browser tests (`tests/ui.test.mjs`). They start `npm start` themselves. Playwright isn't a dependency: install it with `npm install --no-save playwright && npx playwright install chromium`. |
| `npm run audio:embed` | Regenerates `src/audio-assets.ts` from `src/audio/*.mp3`. |

Every push to `main` runs validation (`.github/workflows/validate.yml`): unit tests, UI tests and a build. It runs alongside the deploy and doesn't block it. The same push (`pages.yml`) also runs unit tests, builds with `--base-href /<repo>/` and deploys to Pages.

## Source layout

```
src/
  main.ts           App component (inline template) + bootstrap. All UI state and game flow.
  engine.ts         Pure board/ship rules. No DOM.
  cards.ts          Pure tactical-card rules. No DOM.
  hit-sound.ts      Web Audio wrapper (sea loop, hit, splash).
  audio-assets.ts   GENERATED base64 MP3s. Never edit by hand.
  shot-icon.ts      <shot-icon kind="hit|miss"> SVG component.
  player-names.ts   playerLabel(): blank name falls back to "Player N".
  styles.css        All styling (global).
  index.html
public/             Favicon, PWA icons, manifest.webmanifest
ngsw-config.json    Angular service worker config (offline caching)
scripts/embed-audio.mjs
tests/              engine / cards / player-names unit tests + ui.test.mjs
```

### Code style

This code base is deliberately compact. Most files use one-line functions, few line breaks and terse names. When editing, match the style of the surrounding code and don't reformat whole files: large reformat diffs make history hard to read. `tsconfig` has `strict` and `strictTemplates` turned on.

## Core model (`engine.ts`)

- The board is 10×10. A cell is a **number 0–99**: `cell = row*10 + col`. In the UI, columns are letters A–J and rows are 1–10 (`coordinate()` in `main.ts`).
- `Ship = {id, name, size, row, col, vertical, direction?}`. `(row, col)` is the **stern**. `direction` 0/1/2/3 means the ship extends right/down/left/up. `vertical` is kept for older saves; `heading()` falls back to it when `direction` is missing.
- The fleet is always 5 ships, with `id` 0–4 and sizes `[5,4,3,3,2]` (17 cells).
- `Player = {ships, shots}`. `shots` is a `Record<cell, boolean>` of **shots this player fired at the opponent**, where `true` means a hit. So board `p` in the battle UI shows `players[p].shots` aimed at `players[1-p].ships`: board `p` is **player `p`'s opponent board** (it hides player `1-p`'s fleet). During player `p`'s turn, board `p` is the enlarged **active board** (`.playfield.current`), and it's the only board where any targeting happens.
- Key helpers:
  - `positions(ship)` returns every segment, including off-board ones.
  - `cells(ship)` returns on-board cell numbers only.
  - `inBounds` requires the whole ship on the board. `canPlace` requires at least one cell on the board.
  - `valid(ship, ships)` checks that the ship is in bounds and doesn't overlap the others. `fleetValid(ships)` checks the whole fleet.
  - `rotateShip(ship, pivotCell)` rotates 90° around the tapped segment. `moveShip(ship, row, col, segment)` moves the ship so the given segment lands on `(row, col)`.
  - `randomFleet()` places ships by rejection sampling.
  - `shoot()` is the original single-shot API. Battle code now uses `fireCells()` from `cards.ts`.

## Tactical cards (`cards.ts`)

**Read [`.claude/docs/cards.md`](docs/cards.md) before adding or changing a card.** It describes the expected behaviour of each card from the player's side: how the player uses it in the UI, what they see, and what effect it has. Keep that file in step with any change to card behaviour.

- `drawCard(random)` returns `single` 70% of the time. Otherwise it picks one of `block | mine | horizontal | vertical | double | hint`, each equally likely. Every function takes `random` as a parameter so tests can make results deterministic.
- `fireCells(attacker, defender, targets)` removes duplicate targets and skips invalid or already-fired cells. It records hits and misses in `attacker.shots` and returns `{fired, won}`.
- `tripleCells(center, 'row'|'column')` and `blastCells(center)` (3×3) clip their cells to the board.
- `Mine = {cell, remaining, owner}`. `tickMines(players, mines)` counts every mine down by one and blasts those reaching 0 as shots by `owner` against `players[1-owner]`. `validMine` checks saved mines.
- `hintFor(defender, shots, random)` picks a random hidden ship cell and returns only its row **or** its column.
- `cards.ts` has its own private copy of the ship-cell maths (`shipCells`). If you change how ship geometry works, update it in both `engine.ts` and `cards.ts`.

## App flow (`main.ts`)

The whole UI is one `App` component. Its template is a single inline string using `@if`/`@for` control flow. It uses manual `ChangeDetectorRef.markForCheck()` calls after async callbacks (timers, audio, service-worker events).

**Phases:** `phase` is `'setup' | 'battle' | 'finished'`, and `active` is 0 or 1.

1. **Setup.** `handoff` shows the ready modal with a name input (`reveal()`). The active player places ships:
   - Pointer drag uses `begin`, `move` and `endDrag`. It moves a `ghost` preview and commits with `place()`.
   - Tapping rotates the ship.
   - `shuffle()` calls `randomFleet()`.
   - `ready()` confirms the fleet. After Player 1 confirms, it hands over to Player 2. After Player 2, it enters `battle` and draws `cards`.
2. **Battle.** `card` (a getter over `cards[active]` and `cardsOn`) is the active player's current card. `selected` (and `selected2` for a double shot) hold the chosen targets. `fire()` handles each card type:
   - `block`: no targeting (all cells disabled); **Pass** calls `advanceTurn()` immediately.
   - `mine`: plants on an unfired, mine-free cell of the active board. After the action, it pushes `{cell, remaining: MINE_FUSE (5), owner: active}` onto the flat `mines` list, which can hold any number of mines. The mine is drawn on board `owner` (`mineAt(p, cell)`).
   - After every action (shot, Pass or plant) that doesn't already win, `tickMines` counts **all** existing mines down by one. The mine just planted isn't counted. A mine at 0 blasts as its owner and can win the game for its owner.
   - `horizontal` / `vertical` / `double` / `single`: fires each target with `fireCells`, stopping on a win.
   - `hint`: sets `hints[player]` (shown via `hintActivated`).

   `advanceTurn()` swaps `active`, gives the next player their pre-drawn card and draws a new card for the player who just moved.
3. **Finished.** The winner modal appears (`winnerOpen`). **View results** reveals both fleets on the targeting grids (`displayShips` / `revealedShip`). `newGame()` resets everything; the `restart` modal asks for confirmation first.

**Saving:** `save()` writes to `localStorage['ship-fighter-v1']` with `version: 6` (players, active, phase, playerNames, cards, mines, hints, hintActivated). The constructor loads the save only if `validSave()` passes and `version` is between 1 and 6. It adds `direction` to ships from older saves and keeps only valid mines (`validMine`) from `mines`, which also converts the old two-slot `[mine|null, mine|null]` shape. **If you change the saved shape, bump the save `version`, keep loading older versions, and update `validSave()`.** The UI tests rely on this: they put a `version: 6` state into localStorage to start in a known battle position.

**Cards on/off:** `cardsOn` is saved separately in `localStorage['ship-fighter-cards']` (`on`/`off`, default on). `card`, `hint` and `mineAt()` are views that show a single shot, no hint and no mines while it is off; `cards`, `hints` and `mines` keep their real values, and `tickMines` is skipped. The `.card-slot` isn't rendered, and `main.battle.no-cards` centres the inactive board.

**Battle layout** (end of `styles.css`, CSS grid areas on `main.battle`): the card (`.card-slot`) is a sibling of the two `.playfield`s and `.controls`, not inside a board.
- Portrait: board 0 on top, controls, board 1 below (positions never change). The active board's row is 1.65fr and the board is centred. The inactive board's row is shared with the card (`"b1 card"`, or `"b0 card"` under `.red`), and the inactive board is left-aligned.
- Wide (`min-aspect-ratio: 5/4`): `b0 | card above controls | b1`, with the active board's column wider (`.red` flips the columns).

**Other app concerns:**
- **Version label:** read from `package.json` (`import {version} from '../package.json'`).
- **Install prompt:** handled through `beforeinstallprompt`.
- **Updates:** `SwUpdate` shows a ↻ button when a new version is ready. The service worker is only enabled in production builds.
- **Viewport height:** `--app-height` is synced from `visualViewport` so the layout works on mobile.

## Audio (`hit-sound.ts`)

`HitSound` creates one `AudioContext` that is unlocked on the first pointer or gesture (`sound.unlock()`). It decodes the embedded base64 clips `hit`, `splash` and `sea`, loops the sea sound, and pauses everything when the tab is hidden. The on/off setting is saved in `localStorage['ship-fighter-audio']`. To change a sound, replace the MP3 in `src/audio/`, update `THIRD_PARTY_NOTICES.md` and run `npm run audio:embed`.

## Testing notes

- Keep game rules in `engine.ts` / `cards.ts` so they can be unit-tested without Angular. Add tests in `tests/*.test.ts` (Node's built-in `node:test` with `node:assert/strict`).
- UI tests find cells with `.cell[aria-label="A1"]` inside `.playfield.current .board` (the active board) or the passive board. Keep the `aria-label`s and these class names stable, or update the tests too.

## Checklist for changes

1. Make the change, keeping the existing compact style.
2. Add or adjust unit tests. Update `ui.test.mjs` for interaction changes.
3. Run `npm test` (and `npm run test:ui` if the UI changed) and `npm run build`.
4. For anything users can see, bump the version in `package.json` and `package-lock.json` (see AGENTS.md) and mention the new version in the completion message.
5. If gameplay rules changed, update the player-facing `README.md`.
