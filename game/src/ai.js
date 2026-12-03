// The foe: a greedy word hunter that walks every connected path on the board with
// the wordlist trie, pruning any prefix no word starts with, and picks the best
// scoring word it can find. A little seeded jitter keeps it human.
import { MIN_WORD } from './config.js';
import { TRIE } from './words.js';
import { neighbours, pathWord } from './grid.js';
import { wordError, wordScore } from './moves.js';
import { randomInt } from './random.js';

/** All legal words the side could play right now, each { path, word, points }. */
export function findMoves(tiles, side, playedWords) {
  const found = [];
  const seen = new Set();
  const path = [];
  const used = new Set();

  function walk(index, node) {
    const tile = tiles[index];
    const child = node.next.get(tile.letter.toLowerCase());
    if (!child) return;
    path.push(index);
    used.add(index);
    if (child.word && path.length >= MIN_WORD) {
      const word = pathWord(tiles, path);
      if (!seen.has(word + '|' + path.join(','))) {
        seen.add(word + '|' + path.join(','));
        if (wordError(tiles, path, side, playedWords) === null) {
          found.push({ path: [...path], word, points: wordScore(tiles, path, side) });
        }
      }
    }
    if (path.length < 10) {
      for (const next of neighbours(index)) {
        if (!used.has(next)) walk(next, child);
      }
    }
    path.pop();
    used.delete(index);
  }

  for (let i = 0; i < tiles.length; i += 1) walk(i, TRIE);
  return found;
}

/** The best move by points (ties broken by the seeded stream). */
export function bestMove(tiles, side, random, playedWords) {
  const moves = findMoves(tiles, side, playedWords);
  if (moves.length === 0) return null;
  let best = moves[0];
  for (const move of moves) {
    if (move.points > best.points || (move.points === best.points && random() < 0.3)) best = move;
  }
  return best;
}

/** The weakest legal move — the shot stager's pushover opponent. */
export function worstMove(tiles, side, random, playedWords) {
  const moves = findMoves(tiles, side, playedWords);
  if (moves.length === 0) return null;
  let worst = moves[0];
  for (const move of moves) {
    if (move.points < worst.points || (move.points === worst.points && random() < 0.3)) worst = move;
  }
  return worst;
}

/** A random legal move, from the top half by points — the human-feeling foe. */
export function casualMove(tiles, side, random, playedWords) {
  const moves = findMoves(tiles, side, playedWords);
  if (moves.length === 0) return null;
  moves.sort((a, b) => b.points - a.points);
  const top = moves.slice(0, Math.max(1, Math.ceil(moves.length / 2)));
  return top[randomInt(random, top.length)];
}
