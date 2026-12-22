# BIG KART, TINY SHORTCUT

Grow huge to crush rivals, shrink tiny to slip the shortcut.

A complete original kart racer in vanilla Canvas 2D — no libraries, no network,
plays offline from static files in a desktop browser.

## The hook

Every item box asks one question: **big or tiny?**

- **GROW** — you become a giant. Rivals you touch spin out exactly once.
  You are slower to turn and cannot fit the shortcut.
- **SHRINK** — you become tiny. Wild acceleration, and the only size that
  fits the **TINY ONLY** shortcut gate on every track. One hard bump spins you.

## Content

- 8 racers (you + 7 AI personalities: aggressive, drifter, item hunter, blocker…)
- 3 tracks, cup or single race: MELON HARBOR, PAPERCLIP PEAKS, CLOCKWORK CLOVER
  — each with a tiny-only shortcut and boost pads
- 6 comeback-weighted items: GROW, SHRINK, TURBO, SHIELD, MELON SLICK, SPRING
- 3 laps, drift boost in two tiers (blue, then gold), hits spin exactly once
  with brief invulnerability, standings and cup points

## Controls

WASD / arrows drive · Shift or Space drift · E use item · M mute · P pause · R restart

## Run

Open `game/index.html` in a desktop browser, or `node serve.ts` and visit
http://localhost:8080. `?demo=1` runs an autopilot race.

## Structure

One clear job per file under `game/js/`: `track-data.js`, `kart-physics.js`,
`ai-racers.js`, `items.js`, `size-shift.js`, `render-track.js`,
`render-karts.js`, `hud.js`, `audio.js`, `race-state.js`, `main.js`.

MIT licensed. All names, art and sounds are original.
