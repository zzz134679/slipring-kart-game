# SLIPRING KART 风环卡丁 — Thread the Wind-Ring, Slingshot Past: 3 Tracks, 8 Karts, Drift Boosts and Comeback Items

[![make.fun bounty](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/zzz134679/slipring-kart-game/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/zzz134679/slipring-kart-game/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)

An original kart racer for the make.fun bounty
[Make the best kart racer game](https://make.fun/bounty/best-kart-racer-game-20261222-1600).

## The idea: the slipstream is a ring you thread

Every kart trails a glowing **wind-ring**. Line up behind a rival, thread
your kart through the centre of their ring, and the slipstream
**slingshots** you past them with a burst of speed. Chain rings without
lifting off and the multiplier climbs — ×2, ×3, ×5 — each link boosting
harder and scoring more. The ring turns gold when you are lined up, so
the racing line is something you can see.

You open already on the grid, eighth of eight, countdown running. The
nearest rival dawdles off the line on purpose: your first ring is
threaded inside the opening seconds, prompt on screen.

- **3 tracks, 3 laps each** — Sky Isle GP, Neon Port Night, Snow Peak
  Run; hills, banked-feeling corners, centrifugal push, offroad drag
- **8 karts, distinct by colour**, name plates, gentle rubber-banding so
  the pack — and its rings — stays in reach; live position, lap counter,
  race clock, progress rail with every kart as a dot
- **Drift with intent**: hold Shift into a steer, sparks turn blue then
  gold, release for the boost; hit an oil slick and you spin exactly once
- **Items that create comebacks**: item-box rows roll stronger the
  further back you run — turbo boost, wind shield, ink bomb for the kart
  ahead, invincible star, and a magnet that widens ring catches and
  pulls coins in; rivals near the front may ink you back
- **A golden shortcut strip** outside one long corner per track, signed
  in advance: ride it and the wind itself carries you, fall off and you
  pay in grass
- Coin lines arc through corners, synthesized WebAudio throughout
  (engine, ring chimes that climb with the combo, drift, items,
  countdown, fanfare), confetti finish with a full settlement card and
  S/A/B/C rating
- Keyboard, mouse and touch; **zero network requests**, plays offline
  from static files

## Controls

`←` `→` / `A` `D` steer (or hold the mouse) · `↓` / `S` brake ·
`Shift` / `Space` drift · `E` use item (or click the item slot) ·
`P` pause · `R` restart · `1` `2` `3` choose track · `Enter` next track
after the finish · `M` mute. Touch: on-screen steer, drift and item
buttons.

## Play

Serve `game/` with any static server and open it in a desktop browser:

```sh
python3 -m http.server -d game 8141
# open http://localhost:8141/
```

## Layout

- `game/` — the playable game (`index.html` + `src/style.css` + ES
  modules: `data.js` tracks, racers and items; `road.js` track building
  and projection; `kart-art.js` karts, wind-rings, item boxes and
  scenery; `audio.js` synthesized sound; `game.js` race logic, the
  slipring mechanic, rendering and HUD)
- `screenshots/` — 4 real browser renders: threading a golden ring
  mid-slingshot (cover), the starting grid under the title, gold drift
  sparks on the neon port with the shortcut signed, and crossing the
  finish line first under confetti
- `main.ts` — Node 22 entry program: copies `game/` and `screenshots/`
  to `/output` and writes `dossier.json` via `vendor/makefun-game.ts`
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
- `LICENSE` — MIT
