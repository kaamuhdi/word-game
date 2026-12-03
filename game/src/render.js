// Drawing only: the match state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the
// backdrop colour. Flat colours, canvas text, rounded tiles. Text that holds a
// number is rebuilt only when the number changes, so a frame allocates nothing.
import { FIELD, FONT, GRID, PALETTE, ROUND_SECONDS, ROUNDS_TO_WIN, YOU, FOE } from './config.js';
import { LETTER_VALUES } from './words.js';
import { pathWord } from './grid.js';
import { wordError, wordScore } from './moves.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_ROUNDOVER = 'roundover';
export const SCREEN_OVER = 'over';

/** Button rectangles, in logical playfield coordinates, per screen. */
export function buttonsFor(screen) {
  if (screen === SCREEN_TITLE) return [{ id: 'start', x: 490, y: 592, w: 300, h: 64 }];
  if (screen === SCREEN_PLAY) {
    return [
      { id: 'submit', x: 640, y: 640, w: 200, h: 56 },
      { id: 'clear', x: 856, y: 640, w: 130, h: 56 },
      { id: 'help', x: 1002, y: 640, w: 80, h: 56 },
      { id: 'sound', x: 1098, y: 640, w: 118, h: 56 },
    ];
  }
  if (screen === SCREEN_ROUNDOVER) return [{ id: 'next', x: 490, y: 540, w: 300, h: 64 }];
  if (screen === SCREEN_OVER) return [{ id: 'again', x: 490, y: 566, w: 300, h: 64 }];
  if (screen === SCREEN_PAUSED) {
    return [
      { id: 'resume', x: 490, y: 400, w: 300, h: 64 },
      { id: 'quit', x: 490, y: 484, w: 300, h: 56 },
    ];
  }
  return [];
}

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreYou = cachedLabel('');
  const scoreFoe = cachedLabel('');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align) {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function boldText(value, x, y, size, color, align) {
    if (!fonts.has('b' + size)) fonts.set('b' + size, `bold ${size}px ${FONT}`);
    context.font = fonts.get('b' + size);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function roundRect(x, y, w, h, r) {
    context.beginPath();
    context.moveTo(x + r, y);
    context.arcTo(x + w, y, x + w, y + h, r);
    context.arcTo(x + w, y + h, x, y + h, r);
    context.arcTo(x, y + h, x, y, r);
    context.arcTo(x, y, x + w, y, r);
    context.closePath();
  }

  function button(id, label, x, y, w, h, accent) {
    roundRect(x, y, w, h, 12);
    context.fillStyle = accent ? PALETTE.gold : PALETTE.panel;
    context.fill();
    context.lineWidth = 2;
    context.strokeStyle = accent ? '#8a6d1f' : PALETTE.panelEdge;
    context.stroke();
    boldText(label, x + w / 2, y + h / 2 + 7, 22, accent ? '#241a00' : PALETTE.text, 'center');
  }

  function drawBackdrop() {
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.save();
    context.translate(view.x, view.y);
    context.scale(view.scale, view.scale);
    context.fillStyle = PALETTE.sky;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = 'rgba(255,255,255,0.03)';
    for (let x = 40; x < FIELD.width; x += 80) {
      for (let y = 40; y < FIELD.height; y += 80) {
        context.fillRect(x, y, 3, 3);
      }
    }
    context.restore();
  }

  function drawTopBar(state) {
    context.save();
    context.translate(view.x, view.y);
    context.scale(view.scale, view.scale);
    boldText('KATA REBUT', 64, 52, 30, PALETTE.gold, 'left');
    text('duel rebut huruf', 272, 52, 18, PALETTE.muted, 'left');
    // Timer: bar + seconds, centre.
    const t = Math.max(0, Math.ceil(state.timeLeft));
    const mm = Math.floor(t / 60);
    const ss = String(t % 60).padStart(2, '0');
    text(`${mm}:${ss}`, 640, 52, 30, t <= 10 ? PALETTE.bad : PALETTE.text, 'center');
    context.fillStyle = PALETTE.panel;
    roundRect(520, 64, 240, 10, 5);
    context.fill();
    context.fillStyle = t <= 10 ? PALETTE.bad : PALETTE.gold;
    roundRect(520, 64, 240 * Math.max(0, state.timeLeft / ROUND_SECONDS), 10, 5);
    context.fill();
    // Round pips.
    let pips = `Round ${state.round}  •  `;
    pips += '●'.repeat(state.roundWins.you) + '○'.repeat(Math.max(0, ROUNDS_TO_WIN - state.roundWins.you));
    pips += '  vs  ';
    pips += '●'.repeat(state.roundWins.foe) + '○'.repeat(Math.max(0, ROUNDS_TO_WIN - state.roundWins.foe));
    text(pips, 1216, 52, 20, PALETTE.muted, 'right');
    context.restore();
  }

  function tileRect(index) {
    const col = index % GRID.cols;
    const row = Math.floor(index / GRID.cols);
    return {
      x: GRID.x + col * (GRID.tile + GRID.gap),
      y: GRID.y + row * (GRID.tile + GRID.gap),
      w: GRID.tile,
      h: GRID.tile,
    };
  }

  function drawBoard(state) {
    context.save();
    context.translate(view.x, view.y);
    context.scale(view.scale, view.scale);
    const selected = new Set(state.selection);
    for (let i = 0; i < state.tiles.length; i += 1) {
      const tile = state.tiles[i];
      const r = tileRect(i);
      const isSel = selected.has(i);
      const isHover = state.hover === i;
      roundRect(r.x, r.y, r.w, r.h, 14);
      if (tile.owner === YOU) context.fillStyle = PALETTE.youDark;
      else if (tile.owner === FOE) context.fillStyle = PALETTE.foeDark;
      else context.fillStyle = isHover ? PALETTE.tileHot : PALETTE.tile;
      context.fill();
      context.lineWidth = isSel ? 4 : 2;
      context.strokeStyle = isSel ? PALETTE.gold : tile.owner === YOU ? PALETTE.you : tile.owner === FOE ? PALETTE.foe : PALETTE.tileEdge;
      context.stroke();
      boldText(tile.letter, r.x + r.w / 2, r.y + r.h / 2 + 20, 52, PALETTE.text, 'center');
      text(String(LETTER_VALUES[tile.letter.toLowerCase()] ?? 1), r.x + r.w - 12, r.y + r.h - 10, 15, PALETTE.muted, 'right');
      if (isSel) {
        const order = state.selection.indexOf(i) + 1;
        context.fillStyle = PALETTE.gold;
        context.beginPath();
        context.arc(r.x + 16, r.y + 16, 13, 0, Math.PI * 2);
        context.fill();
        boldText(String(order), r.x + 16, r.y + 21, 16, '#241a00', 'center');
      }
    }
    context.restore();
  }

  function drawSidePanel(state) {
    context.save();
    context.translate(view.x, view.y);
    context.scale(view.scale, view.scale);
    const px = 640;
    const pw = 576;
    // Score cards.
    roundRect(px, 118, 280, 108, 14);
    context.fillStyle = PALETTE.panel;
    context.fill();
    context.lineWidth = 2;
    context.strokeStyle = PALETTE.you;
    context.stroke();
    text('YOU', px + 18, 148, 18, PALETTE.you, 'left');
    boldText(String(state.roundScore.you), px + 18, 196, 44, PALETTE.text, 'left');
    text(`tiles ${state.tiles.filter((t) => t.owner === YOU).length}`, px + 262, 196, 18, PALETTE.muted, 'right');
    roundRect(px + 296, 118, 280, 108, 14);
    context.fillStyle = PALETTE.panel;
    context.fill();
    context.strokeStyle = PALETTE.foe;
    context.stroke();
    text('RIVAL', px + 314, 148, 18, PALETTE.foe, 'left');
    boldText(String(state.roundScore.foe), px + 314, 196, 44, PALETTE.text, 'left');
    text(`tiles ${state.tiles.filter((t) => t.owner === FOE).length}`, px + 558, 196, 18, PALETTE.muted, 'right');

    // Current word.
    roundRect(px, 242, pw, 92, 14);
    context.fillStyle = PALETTE.panel;
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.stroke();
    const word = state.selection.length > 0 ? pathWord(state.tiles, state.selection) : '';
    if (word) {
      const error = wordError(state.tiles, state.selection, YOU, state.playedWords);
      boldText(word.toUpperCase(), px + 18, 292, 36, error ? PALETTE.bad : PALETTE.word, 'left');
      if (!error) text(`+${wordScore(state.tiles, state.selection, YOU)} points`, px + pw - 18, 292, 22, PALETTE.good, 'right');
      else text(error, px + 18, 322, 16, PALETTE.bad, 'left');
    } else {
      text(state.turn === YOU ? 'Pick touching letters to spell a word…' : 'Rival is thinking…', px + 18, 292, 20, PALETTE.muted, 'left');
    }
    // Message + move log.
    text(state.message, px, 366, 19, PALETTE.text, 'left');
    context.fillStyle = PALETTE.muted;
    state.log.forEach((line, i) => text(line, px, 396 + i * 24, 16, PALETTE.muted, 'left'));
    // Buttons.
    const buttons = buttonsFor(SCREEN_PLAY);
    button('submit', 'PLAY WORD ⏎', buttons[0].x, buttons[0].y, buttons[0].w, buttons[0].h, state.selection.length >= 3);
    button('clear', 'CLEAR', buttons[1].x, buttons[1].y, buttons[1].w, buttons[1].h, false);
    button('help', '?', buttons[2].x, buttons[2].y, buttons[2].w, buttons[2].h, false);
    button('sound', state.sound ? 'SOUND' : 'MUTED', buttons[3].x, buttons[3].y, buttons[3].w, buttons[3].h, false);
    context.restore();
  }

  function drawBanner(state, now) {
    if (!state.banner || now >= state.bannerUntil) return;
    context.save();
    context.translate(view.x, view.y);
    context.scale(view.scale, view.scale);
    const w = Math.min(560, 40 + state.banner.length * 16);
    roundRect(640 - w / 2, 300, w, 64, 32);
    context.fillStyle = 'rgba(20,16,29,0.92)';
    context.fill();
    context.lineWidth = 2;
    context.strokeStyle = PALETTE.gold;
    context.stroke();
    boldText(state.banner, 640, 342, 30, PALETTE.gold, 'center');
    context.restore();
  }

  function drawHelpOverlay() {
    context.save();
    context.translate(view.x, view.y);
    context.scale(view.scale, view.scale);
    context.fillStyle = 'rgba(10,8,18,0.82)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    roundRect(340, 110, 600, 500, 18);
    context.fillStyle = PALETTE.panel;
    context.fill();
    context.lineWidth = 2;
    context.strokeStyle = PALETTE.panelEdge;
    context.stroke();
    boldText('HOW TO PLAY', 640, 164, 34, PALETTE.gold, 'center');
    const lines = [
      'Spell words from touching letters —',
      'up, down, sideways or diagonal.',
      'A word needs 3+ letters and must be',
      'in the wordlist.',
      '',
      'Tiles you use turn YOUR colour.',
      'Steal a rival tile with a word',
      'LONGER than the word that claimed it.',
      '',
      '5+ letters: double points.',
      '7+ letters: triple points.',
      'Stealing a tile: +1 point each.',
      'Each word once per round.',
      '',
      'Most points when the board fills or',
      'the 90-second clock ends wins the',
      'round. First to 2 rounds wins.',
      '',
      'Mouse: click or drag tiles.',
      'Keyboard: type letters, Enter plays,',
      'Backspace undoes, Esc clears (or pauses), P types the letter P.',
    ];
    lines.forEach((line, i) => text(line, 640, 200 + i * 22, 18, line === '' ? PALETTE.text : PALETTE.text, 'center'));
    context.restore();
  }

  function drawTitle(state, best) {
    context.save();
    context.translate(view.x, view.y);
    context.scale(view.scale, view.scale);
    boldText('KATA REBUT', 640, 118, 84, PALETTE.gold, 'center');
    text('DUEL REBUT HURUF  •  a word game of territory', 640, 156, 22, PALETTE.muted, 'center');
    const rules = [
      'Spell words from touching letters (3+). Tiles you use turn YOUR colour.',
      'Steal a rival tile with a word LONGER than the word that claimed it.',
      '5+ letters = double points  •  7+ letters = triple  •  steal = +1 per tile.',
      'Each word can be played only once per round — no farming one word.',
      'Most points when the board fills or the 90s clock ends wins the round.',
      'First to 2 rounds takes the match. You play the blue side; the rival is red.',
    ];
    rules.forEach((line, i) => text(line, 640, 200 + i * 26, 19, PALETTE.text, 'center'));
    text('Mouse: click or drag tiles  •  Keyboard: type letters, Enter to play, Backspace to undo', 640, 362, 18, PALETTE.muted, 'center');
    text('Esc pauses  •  sounds are tiny synth blips, no files', 640, 390, 18, PALETTE.muted, 'center');
    // A decorative strip of letter tiles from the board, behind the start button.
    for (let i = 0; i < 5; i += 1) {
      const x = 430 + i * 106;
      const tile = state.tiles[i];
      context.fillStyle = i % 2 === 0 ? PALETTE.youDark : PALETTE.tile;
      roundRect(x, 440, 96, 96, 14);
      context.fill();
      context.lineWidth = 2;
      context.strokeStyle = i % 2 === 0 ? PALETTE.you : PALETTE.tileEdge;
      context.stroke();
      boldText(tile.letter, x + 48, 440 + 64, 52, PALETTE.text, 'center');
    }
    context.fillStyle = 'rgba(20,16,29,0.55)';
    context.fillRect(0, 560, FIELD.width, 160);
    const b = buttonsFor(SCREEN_TITLE)[0];
    button('start', '▶  START THE DUEL', b.x, b.y, b.w, b.h, true);
    if (best > 0) text(`Best match: ${best}`, 640, 690, 18, PALETTE.muted, 'center');
    context.restore();
  }

  function drawRoundOver(state) {
    drawBoard(state);
    drawSidePanel(state);
    context.save();
    context.translate(view.x, view.y);
    context.scale(view.scale, view.scale);
    context.fillStyle = 'rgba(10,8,18,0.78)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    roundRect(340, 150, 600, 360, 18);
    context.fillStyle = PALETTE.panel;
    context.fill();
    context.lineWidth = 2;
    context.strokeStyle = PALETTE.panelEdge;
    context.stroke();
    const winner = state.roundWinner;
    boldText(
      winner === 'draw' ? 'ROUND DRAW' : winner === YOU ? 'YOU TAKE THE ROUND!' : 'RIVAL TAKES THE ROUND',
      640, 226, 36, winner === FOE ? PALETTE.foe : PALETTE.gold, 'center',
    );
    text(`Round ${state.round}:  You ${state.roundScore.you}  —  ${state.roundScore.foe}  Rival`, 640, 282, 24, PALETTE.text, 'center');
    text(`Rounds won:  You ${state.roundWins.you}  •  Rival ${state.roundWins.foe}  (first to ${ROUNDS_TO_WIN})`, 640, 326, 20, PALETTE.muted, 'center');
    text(state.message, 640, 372, 19, PALETTE.text, 'center');
    const b = buttonsFor(SCREEN_ROUNDOVER)[0];
    button('next', `NEXT ROUND  ▶`, b.x, b.y, b.w, b.h, true);
    context.restore();
  }

  function drawOver(state) {
    drawBoard(state);
    drawSidePanel(state);
    context.save();
    context.translate(view.x, view.y);
    context.scale(view.scale, view.scale);
    context.fillStyle = 'rgba(10,8,18,0.8)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    roundRect(340, 130, 600, 400, 18);
    context.fillStyle = PALETTE.panel;
    context.fill();
    context.lineWidth = 2;
    context.strokeStyle = PALETTE.panelEdge;
    context.stroke();
    const won = state.matchWinner === YOU;
    boldText(won ? '🏆  YOU WIN THE MATCH!' : 'RIVAL WINS THE MATCH', 640, 210, 38, won ? PALETTE.gold : PALETTE.foe, 'center');
    text(`Rounds:  You ${state.roundWins.you}  —  ${state.roundWins.foe}  Rival`, 640, 268, 24, PALETTE.text, 'center');
    text(`Last round:  You ${state.roundScore.you}  —  ${state.roundScore.foe}  Rival`, 640, 312, 20, PALETTE.muted, 'center');
    text(won ? 'The board is yours. Every stolen tile, every long word — it worked.' : 'The rival out-spelled you this time. Rematch and take the tiles back.', 640, 360, 19, PALETTE.text, 'center');
    const b = buttonsFor(SCREEN_OVER)[0];
    button('again', '↻  PLAY AGAIN', b.x, b.y, b.w, b.h, true);
    context.restore();
  }

  function drawPaused(state) {
    drawBoard(state);
    drawSidePanel(state);
    context.save();
    context.translate(view.x, view.y);
    context.scale(view.scale, view.scale);
    context.fillStyle = 'rgba(10,8,18,0.78)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    boldText('PAUSED', 640, 300, 56, PALETTE.text, 'center');
    text('Take a breath. The clock is stopped.', 640, 344, 20, PALETTE.muted, 'center');
    const buttons = buttonsFor(SCREEN_PAUSED);
    button('resume', '▶  RESUME', buttons[0].x, buttons[0].y, buttons[0].w, buttons[0].h, true);
    button('quit', 'QUIT TO TITLE', buttons[1].x, buttons[1].y, buttons[1].w, buttons[1].h, false);
    context.restore();
  }

  return {
    draw(state, best, now) {
      resize();
      drawBackdrop();
      if (state.screen === SCREEN_TITLE) {
        drawTitle(state, best);
      } else if (state.screen === SCREEN_PLAY) {
        drawTopBar(state);
        drawBoard(state);
        drawSidePanel(state);
        drawBanner(state, now);
        if (state.showHelp) drawHelpOverlay();
      } else if (state.screen === SCREEN_ROUNDOVER) {
        drawTopBar(state);
        drawRoundOver(state);
      } else if (state.screen === SCREEN_OVER) {
        drawTopBar(state);
        drawOver(state);
      } else if (state.screen === SCREEN_PAUSED) {
        drawTopBar(state);
        drawPaused(state);
      }
    },
  };
}
