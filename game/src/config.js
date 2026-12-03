// Every tuning number and colour for Kata Rebut in one place. The playfield is a
// fixed 1280x720 logical area; the renderer scales it to the window, so no rule
// below depends on the screen size.
export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Board geometry: 5 columns by 5 rows of letter tiles. */
export const GRID = { cols: 5, rows: 5, tile: 96, gap: 10, x: 64, y: 118 };

/** A word needs at least this many letters to be submitted. */
export const MIN_WORD = 3;

/** A word already played this round cannot be played again — no farming one word. */
export const NO_REPEAT = true;

/** Seconds on the clock for each round. */
export const ROUND_SECONDS = 90;

/** First side to win this many rounds takes the match. */
export const ROUNDS_TO_WIN = 2;

/** Length bonuses: a word of 5+ letters scores double, 7+ scores triple. */
export const BONUS = { long: 5, longMult: 2, epic: 7, epicMult: 3 };

/** Stealing one of the opponent's tiles inside your word is worth this extra point each. */
export const STEAL_POINTS = 1;

/** Milliseconds the AI waits (thinking) before it plays its turn. */
export const AI_THINK_MS = 750;

/** How long the "word accepted / stolen" banner stays up, in seconds. */
export const BANNER_SECONDS = 1.6;

/** Seconds the round-over panel shows before the next round can start. */
export const ROUND_OVER_SECONDS = 2.2;

/** Letter frequencies used when dealing a fresh board (Scrabble-flavoured). */
export const LETTER_BAG =
  'AAAAAAAAABBCCDDDDEEEEEEEEEEEEFFGGGHHIIIII' +
  'IIIIJKLLLLMMNNNNNNOOOOOOOOPPQRRRRRRSSSSTTTTTTUUUUVVWWXYYZ';

/** The two sides. */
export const YOU = 'you';
export const FOE = 'foe';

export const PALETTE = {
  backdrop: '#14101d',
  sky: '#1d1830',
  panel: '#241d3a',
  panelEdge: '#4a3a72',
  text: '#f4efff',
  muted: '#a89cc9',
  gold: '#f2c94c',
  you: '#4fc3f7',
  youDark: '#1d6f9e',
  foe: '#ff7a6b',
  foeDark: '#a83a2e',
  tile: '#2e2650',
  tileEdge: '#574a8a',
  tileHot: '#6b57b8',
  word: '#ffe9a8',
  good: '#7ee787',
  bad: '#ff7b72',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best match result is kept between visits (this browser only). */
export const BEST_KEY = 'kata-rebut.best';
