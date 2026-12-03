// The screenshot scenes behind ?shot=start|play|steal|win. Each one plays the real
// rules forward from a fresh board for a fixed number of turns, steered by the same
// AI the live game uses, so the frame is what a short game really looks like and
// the same seed always gives the same frame.
import { FOE, YOU } from './config.js';
import { createRandom } from './random.js';
import { bestMove } from './ai.js';
import { createMatch, foeMove, nextRound, roundDone, settleRound, startMatch, submitPath, yourBestMove } from './match.js';

/** One half-turn for `side` with the given AI kind; false when the side must pass. */
function takeTurn(state, side, kind) {
  if (side === YOU) {
    const played = kind === 'best' ? yourBestMove(state) : null;
    return played !== null;
  }
  const played = foeMove(state, kind);
  return played !== null;
}

/** Plays a whole round, alternating sides, until the board fills or nobody can move. */
function playRound(state, yourKind, foeKind) {
  let passes = 0;
  for (let i = 0; i < 200 && !roundDone(state); i += 1) {
    const side = state.turn;
    const moved = takeTurn(state, side, side === YOU ? yourKind : foeKind);
    if (!moved) {
      passes += 1;
      state.turn = side === YOU ? FOE : YOU;
      if (passes >= 2) break;
    } else {
      passes = 0;
    }
    if (roundDone(state)) break;
  }
  state.timeLeft = 0;
  settleRound(state);
}

/**
 * Sets `state` to the named scene (start, play, steal or win; any other name is
 * start) and returns the best score to show. Everything is seeded: the same seed
 * always stages the same frame.
 */
export function stageShot(name, seed) {
  const random = createRandom(seed);
  const state = createMatch(random);
  if (name !== 'play' && name !== 'steal' && name !== 'win') {
    state.screen = 'title';
    state.banner = '';
    return { state, best: 0 };
  }

  if (name === 'win') {
    startMatch(state);
    while (!state.matchWinner) {
      playRound(state, 'best', 'worst');
      if (!state.matchWinner) nextRound(state);
      if (state.round > 3) break;
    }
    state.banner = '';
    state.screen = 'over';
    return { state, best: state.roundScore.you };
  }

  if (name === 'steal') {
    // Hunt a seed where you steal a rival tile within a few turns, so the frame
    // shows a real steal, not a staged one.
    for (let trySeed = 1; trySeed <= 500; trySeed += 1) {
      const attempt = createMatch(createRandom(trySeed));
      startMatch(attempt);
      let stolen = null;
      for (let i = 0; i < 14; i += 1) {
        const side = attempt.turn;
        const before = attempt.tiles.map((t) => t.owner);
        const played = side === YOU ? yourBestMove(attempt) : foeMove(attempt, 'casual');
        if (!played) {
          attempt.turn = side === YOU ? FOE : YOU;
          continue;
        }
        if (side === YOU && played.stolen > 0) {
          stolen = { attempt, played, before };
          break;
        }
        if (roundDone(attempt)) break;
      }
      if (stolen) {
        const staged = stolen.attempt;
        staged.banner = `STOLEN! ${stolen.played.stolen} tile${stolen.played.stolen > 1 ? 's' : ''} taken`;
        staged.bannerUntil = Infinity;
        staged.timeLeft = 47;
        staged.screen = 'play';
        return { state: staged, best: 0 };
      }
    }
    // Fallback (never reached in practice): a plain mid-game frame.
    startMatch(state);
    for (let i = 0; i < 6; i += 1) takeTurn(state, state.turn, state.turn === YOU ? 'best' : 'casual');
    state.timeLeft = 47;
    state.screen = 'play';
    return { state, best: 0 };
  }

  // play: six real turns in, with your next best word glowing on the board.
  startMatch(state);
  for (let i = 0; i < 6; i += 1) {
    if (roundDone(state)) break;
    if (!takeTurn(state, state.turn, state.turn === YOU ? 'best' : 'casual')) {
      state.turn = state.turn === YOU ? FOE : YOU;
    }
  }
  const next = bestMove(state.tiles, YOU, random, state.playedWords);
  if (next) {
    state.selection = [...next.path];
    state.message = `Your move — ${next.word.toUpperCase()} is glowing on the board`;
  }
  state.timeLeft = 61;
  state.banner = '';
  state.screen = 'play';
  return { state, best: 0 };
}
