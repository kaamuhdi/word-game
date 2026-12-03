# Kata Rebut — Duel Rebut Huruf

[![make.fun](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/kaamuhdi/word-game/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/kaamuhdi/word-game/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

A word game of territory. On a 5×5 board of letters you spell words from touching
letters — up, down, sideways or diagonal — and every tile you use turns your
colour. The twist: a rival tile can be **stolen**, but only by a word **longer**
than the word that claimed it. So every word you play reshapes the board, and a
comeback is always one long word away.

## How it plays

- **Spell words** from touching letters (3+ letters, in the built-in wordlist).
  Click or drag tiles with the mouse, or type the letters and press Enter.
- **Claim tiles**: tiles you use become yours (blue). The rival plays red.
- **Steal**: use a rival tile inside a word longer than the word that claimed it.
  Stolen tiles are worth +1 point each.
- **Score**: letter values, doubled for 5+ letter words, tripled for 7+.
- **One word, once**: each word can be played only once per round, so no farming
  a single word — the board keeps changing.
- **Win the round**: most points when the board fills or the 90-second clock
  ends. First to 2 rounds takes the match.
- The rival is a greedy word hunter with a little human jitter — it finds the
  best word it can, but not always.

## Run it

Serve `game/` with any static server and open `game/index.html` in desktop
Chrome. No install, no network, no build step. Sounds are tiny WebAudio synth
blips; there are no audio files.

```sh
node serve.ts   # then open http://localhost:8080
```

Deterministic screenshots: `?shot=start|play|steal|win&seed=1` stages a fixed
scene from a fixed seed.

## Files

- `game/index.html` — the page; `game/src/main.js` boots the loop
- `game/src/config.js` — every tuning number and colour
- `game/src/words.js` — the wordlist, letter values and the prefix trie
- `game/src/grid.js` — the board: dealing, neighbours, claims
- `game/src/moves.js` — word validation, claiming, stealing, scoring
- `game/src/ai.js` — the rival: trie search for the best (or weakest) word
- `game/src/match.js` — rounds, turns, scores, win conditions
- `game/src/input.js` — mouse drag, keyboard typing, button taps
- `game/src/audio.js` — WebAudio synth sounds
- `game/src/render.js` — canvas drawing: board, HUD, panels, screens
- `game/src/shots.js` — the deterministic screenshot scenes
- `main.ts` — hands the game in: copies `game/` + `screenshots/` to `/output`
  and writes `/output/dossier.json`

MIT licensed. Built for the make.fun bounty
[Build a Word Game People Want to Play](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01).
