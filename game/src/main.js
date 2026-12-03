// Boot and the one loop: input is read every frame, the match advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer paints
// what is there. The game moves between five screens: title, play, paused, round
// over and match over.
//
// ?seed=N fixes the dealt board. ?shot=start|play|steal|win (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { AI_THINK_MS, BANNER_SECONDS, BEST_KEY, FOE, STEP, YOU } from './config.js';
import { createRandom } from './random.js';
import { dealBoard } from './grid.js';
import { findMoves } from './ai.js';
import { wordError } from './moves.js';
import {
  createMatch,
  foeMove,
  nextRound,
  roundDone,
  settleRound,
  startMatch,
  submitPath,
} from './match.js';
import { createInput, tileAt, toLogical } from './input.js';
import {
  createRenderer,
  SCREEN_OVER,
  SCREEN_PAUSED,
  SCREEN_PLAY,
  SCREEN_ROUNDOVER,
  SCREEN_TITLE,
  buttonsFor,
} from './render.js';
import { stageShot } from './shots.js';
import {
  isMuted,
  setMuted,
  soundClick,
  soundInvalid,
  soundSelect,
  soundSteal,
  soundValid,
  soundWin,
} from './audio.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const staged = stageShot(name, seed);
  const state = staged.state;
  state.sound = !isMuted();
  let painted = 0;
  function paint() {
    renderer.draw(state, staged.best, performance.now());
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let state = createMatch(createRandom(seed));
  state.sound = true;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let aiAt = 0;

  // Screen readers (and anyone watching the page's text) hear the screen changes.
  function announce(message) {
    status.textContent = message;
  }

  /** Adds a tile to the selection when it touches the path and is not on it yet. */
  function selectTile(index) {
    if (state.screen !== SCREEN_PLAY || state.turn !== YOU || state.aiPending) return;
    const lastIndex = state.selection[state.selection.length - 1];
    if (state.selection.includes(index)) {
      // Tapping the last tile again takes it back off.
      if (index === lastIndex) state.selection.pop();
      return;
    }
    if (state.selection.length === 0) {
      state.selection.push(index);
      soundSelect();
      return;
    }
    const neighbours = [];
    const row = Math.floor(lastIndex / 5);
    const col = lastIndex % 5;
    for (let dr = -1; dr <= 1; dr += 1) {
      for (let dc = -1; dc <= 1; dc += 1) {
        const r = row + dr;
        const c = col + dc;
        if (r >= 0 && r < 5 && c >= 0 && c < 5) neighbours.push(r * 5 + c);
      }
    }
    if (neighbours.includes(index)) {
      state.selection.push(index);
      soundSelect();
    }
  }

  function submitSelection() {
    if (state.screen !== SCREEN_PLAY || state.turn !== YOU || state.selection.length === 0) return;
    const error = wordError(state.tiles, state.selection, YOU, state.playedWords);
    if (error) {
      state.message = error;
      state.selection = [];
      soundInvalid();
      announce(error);
      return;
    }
    const played = submitPath(state, YOU, [...state.selection]);
    state.bannerUntil = performance.now() + BANNER_SECONDS * 1000;
    if (played.stolen > 0) soundSteal();
    else soundValid();
    announce(`${played.word} scores ${played.points} points.`);
    if (roundDone(state)) {
      settleRound(state);
      if (state.screen === SCREEN_OVER) {
        if (state.roundScore.you > best) {
          best = state.roundScore.you;
          saveBest(best);
        }
        soundWin();
      }
    } else {
      state.aiPending = true;
      aiAt = performance.now() + AI_THINK_MS;
    }
  }

  function foeTakeTurn() {
    state.aiPending = false;
    const played = foeMove(state, 'casual');
    if (!played) {
      state.message = 'Rival has no word — your move!';
      state.turn = YOU;
      return;
    }
    state.bannerUntil = performance.now() + BANNER_SECONDS * 1000;
    if (played.stolen > 0) soundSteal();
    else soundValid();
    announce(`Rival plays ${played.word} for ${played.points} points.`);
    if (roundDone(state)) {
      settleRound(state);
      if (state.screen === SCREEN_OVER) {
        if (state.roundScore.you > best) {
          best = state.roundScore.you;
          saveBest(best);
        }
        if (state.matchWinner === YOU) soundWin();
      }
    }
  }

  function startButton() {
    soundClick();
    startMatch(state);
    announce(`Round 1. Your move. ${state.timeLeft} seconds on the clock.`);
  }

  function hitButton(x, y) {
    for (const b of buttonsFor(state.screen)) {
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b.id;
    }
    return null;
  }

  function handleTap(x, y) {
    const id = hitButton(x, y);
    if (!id) return;
    if (id === 'start') startButton();
    else if (id === 'submit') submitSelection();
    else if (id === 'clear') {
      state.selection = [];
      soundClick();
    } else if (id === 'help') {
      state.showHelp = !state.showHelp;
      soundClick();
    } else if (id === 'sound') {
      setMuted(!isMuted());
      state.sound = !isMuted();
      soundClick();
    } else if (id === 'next') {
      soundClick();
      nextRound(state);
      announce(`Round ${state.round}. Your move.`);
    } else if (id === 'again') {
      soundClick();
      startMatch(state);
      announce(`Round 1. Your move.`);
    } else if (id === 'resume') {
      soundClick();
      state.screen = SCREEN_PLAY;
      announce('Playing.');
    } else if (id === 'quit') {
      soundClick();
      state = createMatch(createRandom(Math.floor(Math.random() * 4294967296)));
      state.sound = !isMuted();
      state.screen = SCREEN_TITLE;
      announce('Kata Rebut. Press Space or click to start.');
    }
  }

  function handleEvent(event) {
    if (event.type === 'tile-down' || event.type === 'tile-enter') {
      selectTile(event.index);
      return;
    }
    if (event.type === 'tap') {
      handleTap(event.x, event.y);
      return;
    }
    if (event.type === 'letter' && state.screen === SCREEN_PLAY && state.turn === YOU && !state.showHelp) {
      // Type a word: the next touching tile with that letter joins the path.
      const lastIndex = state.selection[state.selection.length - 1];
      const candidates = [];
      for (let i = 0; i < state.tiles.length; i += 1) {
        if (state.tiles[i].letter.toLowerCase() !== event.letter) continue;
        if (state.selection.includes(i)) continue;
        if (state.selection.length === 0) candidates.push(i);
        else {
          const row = Math.floor(lastIndex / 5);
          const col = lastIndex % 5;
          const r = Math.floor(i / 5);
          const c = i % 5;
          if (Math.abs(r - row) <= 1 && Math.abs(c - col) <= 1) candidates.push(i);
        }
      }
      if (candidates.length > 0) {
        state.selection.push(candidates[0]);
        soundSelect();
      }
      return;
    }
    if (event.type === 'backspace' && state.screen === SCREEN_PLAY) {
      state.selection.pop();
      return;
    }
    if (event.type === 'enter') {
      if (state.screen === SCREEN_PLAY && !state.showHelp) submitSelection();
      else if (state.screen === SCREEN_TITLE) startButton();
      else if (state.screen === SCREEN_ROUNDOVER) {
        nextRound(state);
        announce(`Round ${state.round}. Your move.`);
      } else if (state.screen === SCREEN_OVER) {
        startMatch(state);
        announce('Round 1. Your move.');
      }
      return;
    }
    if (event.type === 'escape') {
      if (state.showHelp) state.showHelp = false;
      else if (state.screen === SCREEN_PLAY && state.selection.length > 0) state.selection = [];
      else if (state.screen === SCREEN_PLAY) {
        state.screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (state.screen === SCREEN_PAUSED) {
        state.screen = SCREEN_PLAY;
        announce('Playing.');
      }
      return;
    }
    if (event.type === 'space') {
      if (state.screen === SCREEN_TITLE) startButton();
      else if (state.screen === SCREEN_PLAY && state.selection.length > 0 && !state.showHelp) submitSelection();
      else if (state.screen === SCREEN_ROUNDOVER) {
        nextRound(state);
        announce(`Round ${state.round}. Your move.`);
      } else if (state.screen === SCREEN_OVER) {
        startMatch(state);
        announce('Round 1. Your move.');
      }
      return;
    }
    if (event.type === 'pause') {
      if (state.screen === SCREEN_PLAY) {
        state.screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (state.screen === SCREEN_PAUSED) {
        state.screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
    // Note: 'p' also types the letter P in a word; the pause key is Esc (with an
    // empty selection), so typing words never pauses the game by accident.
  }

  createInput(canvas, handleEvent);

  // Hover highlight, without dragging.
  canvas.addEventListener('pointermove', (event) => {
    const point = toLogical(canvas, event.clientX, event.clientY);
    state.hover = state.screen === SCREEN_PLAY ? tileAt(point) : -1;
  });

  function step(now) {
    if (state.screen !== SCREEN_PLAY) return;
    state.timeLeft -= STEP;
    if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      settleRound(state);
      if (state.screen === SCREEN_OVER) {
        if (state.roundScore.you > best) {
          best = state.roundScore.you;
          saveBest(best);
        }
        if (state.matchWinner === YOU) soundWin();
      }
      announce(state.message);
      return;
    }
    // Pass the turn when a side has no word at all.
    if (state.turn === YOU && findMoves(state.tiles, YOU, state.playedWords).length === 0) {
      state.message = 'No word left for you — rival plays.';
      state.turn = FOE;
      state.aiPending = true;
      aiAt = now + AI_THINK_MS;
      return;
    }
    if (state.turn === FOE && state.aiPending && now >= aiAt) foeTakeTurn();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    while (accumulator >= STEP && state.screen === SCREEN_PLAY) {
      step(now);
      accumulator -= STEP;
    }
    if (state.screen !== SCREEN_PLAY) accumulator = 0;
    renderer.draw(state, best, now);
  }

  // Leaving the tab pauses a running game rather than letting the clock run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state.screen === SCREEN_PLAY) {
      state.screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Kata Rebut. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
