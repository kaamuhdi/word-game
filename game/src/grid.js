// The board: 25 letter tiles, each one owned by nobody, you, or the foe, plus the
// word that first claimed it (a steal needs a longer word than that claim).
import { GRID, LETTER_BAG, YOU, FOE } from './config.js';
import { randomInt } from './random.js';

/** All 8 neighbours (up/down/left/right/diagonal) of a cell, as [row, col] pairs. */
export function neighbours(index) {
  const row = Math.floor(index / GRID.cols);
  const col = index % GRID.cols;
  const out = [];
  for (let dr = -1; dr <= 1; dr += 1) {
    for (let dc = -1; dc <= 1; dc += 1) {
      if (dr === 0 && dc === 0) continue;
      const r = row + dr;
      const c = col + dc;
      if (r >= 0 && r < GRID.rows && c >= 0 && c < GRID.cols) out.push(r * GRID.cols + c);
    }
  }
  return out;
}

/** Two cells touch when they are neighbours on the board. */
export function adjacent(a, b) {
  return neighbours(a).includes(b);
}

/** Deals a fresh board from the seeded stream: 25 letters from the letter bag. */
export function dealBoard(random) {
  const tiles = [];
  for (let i = 0; i < GRID.cols * GRID.rows; i += 1) {
    tiles.push({
      letter: LETTER_BAG[randomInt(random, LETTER_BAG.length)],
      owner: null,
      claimLen: 0,
      claimWord: '',
    });
  }
  return tiles;
}

/** The word spelled by a path of tile indexes. */
export function pathWord(tiles, path) {
  let word = '';
  for (const index of path) word += tiles[index].letter.toLowerCase();
  return word;
}

/** How many of the path's tiles already belong to `side`'s opponent. */
export function stolenCount(tiles, path, side) {
  const enemy = side === YOU ? FOE : YOU;
  let count = 0;
  for (const index of path) if (tiles[index].owner === enemy) count += 1;
  return count;
}

/** True when every tile on the board has an owner. */
export function boardFull(tiles) {
  for (const tile of tiles) if (tile.owner === null) return false;
  return true;
}

/** Counts tiles owned by each side: { you, foe, free }. */
export function countTiles(tiles) {
  const counts = { you: 0, foe: 0, free: 0 };
  for (const tile of tiles) {
    if (tile.owner === YOU) counts.you += 1;
    else if (tile.owner === FOE) counts.foe += 1;
    else counts.free += 1;
  }
  return counts;
}
