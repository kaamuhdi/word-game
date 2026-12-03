// The match: rounds, turns, scores and win conditions. Pure game logic — no DOM,
// no clock — so the shot stager can drive it forward deterministically.
import { FOE, ROUND_SECONDS, ROUNDS_TO_WIN, YOU } from './config.js';
import { boardFull, countTiles, dealBoard } from './grid.js';
import { playWord, wordError } from './moves.js';
import { bestMove, casualMove, worstMove } from './ai.js';

/** A fresh match state, before any round starts. */
export function createMatch(random) {
  return {
    random,
    screen: 'title',
    tiles: dealBoard(random),
    round: 1,
    roundWins: { you: 0, foe: 0 },
    roundScore: { you: 0, foe: 0 },
    turn: YOU,
    selection: [],
    hover: -1,
    timeLeft: ROUND_SECONDS,
    message: '',
    banner: '',
    bannerUntil: 0,
    lastMove: null,
    log: [],
    playedWords: new Set(),
    roundWinner: null,
    matchWinner: null,
    aiPending: false,
    aiAt: 0,
  };
}

/** Deals a fresh board and resets the round's scores and clock. */
export function startRound(state) {
  state.tiles = dealBoard(state.random);
  state.roundScore = { you: 0, foe: 0 };
  state.turn = YOU;
  state.selection = [];
  state.timeLeft = ROUND_SECONDS;
  state.message = `Round ${state.round} — your move!`;
  state.banner = '';
  state.lastMove = null;
  state.log = [];
  state.playedWords = new Set();
  state.roundWinner = null;
  state.aiPending = false;
  state.screen = 'play';
}

/** Starts the whole match over from round 1. */
export function startMatch(state) {
  state.round = 1;
  state.roundWins = { you: 0, foe: 0 };
  state.matchWinner = null;
  startRound(state);
}

/**
 * Tries to play `path` for `side`. Returns { ok: true, ... } and updates the board
 * and scores, or { ok: false, error } and changes nothing.
 */
export function submitPath(state, side, path) {
  const error = wordError(state.tiles, path, side, state.playedWords);
  if (error) return { ok: false, error };
  const played = playWord(state.tiles, path, side);
  state.playedWords.add(played.word);
  state.roundScore[side] += played.points;
  state.lastMove = { ...played, side };
  state.log.unshift(`${side === YOU ? 'You' : 'Rival'}: ${played.word.toUpperCase()} +${played.points}${played.stolen ? ` (stole ${played.stolen})` : ''}`);
  state.log = state.log.slice(0, 5);
  state.selection = [];
  if (played.stolen > 0) {
    state.banner = `STOLEN! ${played.stolen} tile${played.stolen > 1 ? 's' : ''} taken`;
    state.message = `${played.word.toUpperCase()} stole ${played.stolen} tile${played.stolen > 1 ? 's' : ''} — +${played.points} points`;
  } else {
    state.banner = `+${played.points}  ${played.word.toUpperCase()}`;
    state.message = `${played.word.toUpperCase()} scores ${played.points} points`;
  }
  state.turn = side === YOU ? FOE : YOU;
  return { ok: true, ...played };
}

/** True when the round is over: board full or clock at zero. */
export function roundDone(state) {
  return boardFull(state.tiles) || state.timeLeft <= 0;
}

/** Settles the round: who won it, whether the match is over. */
export function settleRound(state) {
  const you = state.roundScore.you;
  const foe = state.roundScore.foe;
  state.roundWinner = you === foe ? 'draw' : you > foe ? YOU : FOE;
  if (state.roundWinner === YOU) state.roundWins.you += 1;
  else if (state.roundWinner === FOE) state.roundWins.foe += 1;
  state.matchWinner =
    state.roundWins.you >= ROUNDS_TO_WIN ? YOU : state.roundWins.foe >= ROUNDS_TO_WIN ? FOE : null;
  state.screen = state.matchWinner ? 'over' : 'roundover';
  state.message =
    state.roundWinner === 'draw'
      ? `Round ${state.round} is a draw — ${you} to ${foe}`
      : `${state.roundWinner === YOU ? 'You take' : 'Rival takes'} round ${state.round} — ${you} to ${foe}`;
  return state.roundWinner;
}

/** Advances to the next round (only after settleRound left the match open). */
export function nextRound(state) {
  state.round += 1;
  startRound(state);
}

/** The foe plays one move: best, casual or worst, by `kind`. Null when it has none. */
export function foeMove(state, kind) {
  const pick = kind === 'worst' ? worstMove : kind === 'best' ? bestMove : casualMove;
  const move = pick(state.tiles, FOE, state.random, state.playedWords);
  if (!move) return null;
  return submitPath(state, FOE, move.path);
}

/** Your side plays its best move (used by the shot stager, never in live play). */
export function yourBestMove(state) {
  const move = bestMove(state.tiles, YOU, state.random, state.playedWords);
  if (!move) return null;
  return submitPath(state, YOU, move.path);
}

/** Tile counts for the HUD. */
export function tileCounts(state) {
  return countTiles(state.tiles);
}
