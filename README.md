# ⚔️ EMBERBLADE — Slay the Ashen Dragon

[![make.fun · best-roguelike-deckbuilder-game-20261212-1600](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/alpha-hit/emberblade-dragon-deckbuilder/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/alpha-hit/emberblade-dragon-deckbuilder/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)

**A bright, fast roguelike deckbuilder. The first screen is the fight** — you, a huge enemy with a red intent pill, and a glowing hand of cards. Climb 12 castle floors, draft cards, collect relics, beat elites, and slay **THE ASHEN DRAGON** on the top floor.

## ▶️ Play it

Open `index.html` in any browser. No build step, no dependencies, no network, no external assets — everything (art, sound, rules) is in three files. Or run the entrypoint, which assembles one self-contained playable file:

```sh
node main.ts            # writes out/index.html (or $MAKEFUN_OUTPUT_DIR/index.html)
```

- **Click a glowing card** to play it (keys `1`–`5` work too, `E` ends your turn).
- The **red pill** above each enemy shows exactly what it will do next — Block it, weaken it, or kill it first. The banner at the top does the maths for you: *“Incoming 14 · Block 5 · you would lose 9 HP.”*
- **🔥 Kindle:** every card you play adds 1 Kindle. At 6/6 your next attack deals **double damage** and Burns every enemy. Build your deck around timing the blast.
- After each victory, **draft 1 of 3 cards** (or skip to stay lean), then **choose your path**: battle, ⭐ elite (relic!), campfire, merchant, mystery event, or treasure.
- Add `?seed=YOURSEED` to the URL for a repeatable climb — same seed, same castle.

## What's inside

- **32 original cards** — attacks, skills and powers across common / uncommon / rare, with upgrades (`Strike+`), exhaust, multi-hit, AoE, Strength, Weak, Vulnerable, Burn and Poison.
- **11 original enemies** with hand-drawn SVG art and telegraphed intents, including 3 elites and a 148-HP dragon boss.
- **10 relics** (Ember Heart, Phoenix Feather, Dragon Scale, Whetstone…), a gold economy, a shop with card removal, rest sites, and 4 story events.
- **Full run loop:** 12 floors → win/lose summary with score, kills, elites, deck size and seed.
- Synthesized WebAudio sound effects, damage floaters, screen shake, card hover-lift, LETHAL tags, and a one-line tutorial hint — readable at a glance, playable start to finish.
- Deterministic seeded RNG; the pure rules engine (`engine.js`) also runs in Node, where a greedy bot playtested 300 full runs (24% wins, 0 stuck runs) to tune the difficulty.

## Files

| File | What it is |
|---|---|
| `index.html` | Page shell — combat is the first screen, no menu wall |
| `style.css` | Bright, high-contrast sunset-castle styling, big typography |
| `engine.js` | Pure game logic (cards, enemies, relics, combat, map, shop) — no DOM |
| `game.js` | UI: SVG fighter art, rendering, input, sound, floaters |

## License

MIT — see `LICENSE`. All code, card names, enemy names and art are original.
