// Moves: checking a word, claiming its tiles, stealing the foe's tiles, and scoring.
// A tile the foe claimed can only be stolen by a word LONGER than the word that
// claimed it; a tile you already own can always be reused in your own words.
import { BONUS, MIN_WORD, NO_REPEAT, STEAL_POINTS, YOU, FOE } from './config.js';
import { LETTER_VALUES, WORD_SET } from './words.js';
import { adjacent, pathWord, stolenCount } from './grid.js';

/** Why a word was rejected, or null when it is legal to play. */
export function wordError(tiles, path, side, playedWords) {
  if (path.length < MIN_WORD) return `too short — needs ${MIN_WORD}+ letters`;
  for (let i = 1; i < path.length; i += 1) {
    if (!adjacent(path[i - 1], path[i])) return 'letters must touch';
  }
  if (new Set(path).size !== path.length) return 'one tile per word';
  const word = pathWord(tiles, path);
  if (!WORD_SET.has(word)) return `"${word.toUpperCase()}" is not in the wordlist`;
  if (NO_REPEAT && playedWords && playedWords.has(word)) return `"${word.toUpperCase()}" was already played this round`;
  const enemy = side === YOU ? FOE : YOU;
  for (const index of path) {
    const tile = tiles[index];
    if (tile.owner === enemy && word.length <= tile.claimLen) {
      return `to steal ${tile.letter} beat "${tile.claimWord.toUpperCase()}" (${tile.claimLen}) with a longer word`;
    }
  }
  return null;
}

/** Points a legal word earns: letter values, length bonus, plus a point per steal. */
export function wordScore(tiles, path, side) {
  const word = pathWord(tiles, path);
  let points = 0;
  for (const index of path) points += LETTER_VALUES[tiles[index].letter.toLowerCase()] ?? 1;
  if (word.length >= BONUS.epic) points *= BONUS.epicMult;
  else if (word.length >= BONUS.long) points *= BONUS.longMult;
  points += stolenCount(tiles, path, side) * STEAL_POINTS;
  return points;
}

/**
 * Plays a legal word: claims every tile on the path for `side`, records the word
 * as the claim, and returns { word, points, stolen }.
 */
export function playWord(tiles, path, side) {
  const word = pathWord(tiles, path);
  const points = wordScore(tiles, path, side);
  const stolen = stolenCount(tiles, path, side);
  for (const index of path) {
    tiles[index].owner = side;
    tiles[index].claimLen = word.length;
    tiles[index].claimWord = word;
  }
  return { word, points, stolen };
}
