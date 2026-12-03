// Input: pointer drag over tiles, keyboard word typing, and button clicks.
// It reports raw events; main.js decides what they mean on each screen.
import { FIELD, GRID } from './config.js';

/** The canvas's letterbox: logical 1280x720 scaled to fit, centred. */
export function canvasView(canvas) {
  const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
  return {
    scale,
    x: (canvas.width - FIELD.width * scale) / 2,
    y: (canvas.height - FIELD.height * scale) / 2,
  };
}

/** Converts a pointer event's client position to logical playfield coordinates. */
export function toLogical(canvas, clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const px = ((clientX - rect.left) / rect.width) * canvas.width;
  const py = ((clientY - rect.top) / rect.height) * canvas.height;
  const view = canvasView(canvas);
  return { x: (px - view.x) / view.scale, y: (py - view.y) / view.scale };
}

/** The tile index under a logical point, or -1 when the point is off the board. */
export function tileAt(point) {
  const col = Math.floor((point.x - GRID.x) / (GRID.tile + GRID.gap));
  const row = Math.floor((point.y - GRID.y) / (GRID.tile + GRID.gap));
  if (col < 0 || col >= GRID.cols || row < 0 || row >= GRID.rows) return -1;
  const withinX = point.x - GRID.x - col * (GRID.tile + GRID.gap);
  const withinY = point.y - GRID.y - row * (GRID.tile + GRID.gap);
  if (withinX > GRID.tile || withinY > GRID.tile) return -1;
  return row * GRID.cols + col;
}

/**
 * Wires the canvas and the keyboard. `emit` receives events:
 * { type: 'tile-down'|'tile-enter', index }, { type: 'pointer-up' },
 * { type: 'letter', letter }, { type: 'backspace'|'enter'|'escape'|'space'|'pause' }.
 */
export function createInput(canvas, emit) {
  let dragging = false;

  function pointFrom(event) {
    return toLogical(canvas, event.clientX, event.clientY);
  }

  canvas.addEventListener('pointerdown', (event) => {
    const index = tileAt(pointFrom(event));
    if (index >= 0) {
      dragging = true;
      canvas.setPointerCapture(event.pointerId);
      emit({ type: 'tile-down', index });
    } else {
      emit({ type: 'tap', x: pointFrom(event).x, y: pointFrom(event).y });
    }
  });

  canvas.addEventListener('pointermove', (event) => {
    if (!dragging) return;
    const index = tileAt(pointFrom(event));
    if (index >= 0) emit({ type: 'tile-enter', index });
  });

  canvas.addEventListener('pointerup', () => {
    if (dragging) {
      dragging = false;
      emit({ type: 'pointer-up' });
    }
  });

  window.addEventListener('keydown', (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const key = event.key;
    if (/^[a-zA-Z]$/.test(key)) emit({ type: 'letter', letter: key.toLowerCase() });
    else if (key === 'Backspace') emit({ type: 'backspace' });
    else if (key === 'Enter') emit({ type: 'enter' });
    else if (key === 'Escape') emit({ type: 'escape' });
    else if (key === ' ') emit({ type: 'space' });
    else if (key === 'p' || key === 'P') emit({ type: 'pause' });
    else return;
    event.preventDefault();
  });
}
